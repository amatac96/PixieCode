/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// The tools Pixie's agent can use. They work on the open folder; reading is free,
// while writing, editing and running commands go through `approve` first (unless
// the user turned on auto approval in the settings). Files outside the open
// folder can be read and changed too, but only with the user's approval each time
// (the pixie.ai.outsideFolder setting: ask, allow reading, or never).

const vscode = require('vscode');
const path = require('path');
const cp = require('child_process');
const os = require('os');
const { t } = require('./i18n');
const { attachmentFromBytes, isVisual, sizeLabel } = require('./files');

const EXCLUDE = '**/{node_modules,.git,dist,out,build,.next,.venv,__pycache__}/**';
const MAX_READ_CHARS = 120000;
const MAX_OUTPUT_CHARS = 30000;

/** Tool definitions in Anthropic format (converted for OpenAI in providers/openai.js). */
const TOOL_DEFINITIONS = [
	{
		name: 'read_file',
		description: 'Read a file. Text files come back with line numbers (use start_line/end_line for large files); images (png, jpg, gif, webp) and PDFs come back so you can see them. The path is relative to the open folder, or absolute anywhere on the computer (like ~/Desktop/report.pdf): outside the open folder the user is asked first.',
		input_schema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'Path relative to the open folder, or an absolute path (~ is the home folder).' },
				start_line: { type: 'integer', description: 'First line to read (1-based). Optional.' },
				end_line: { type: 'integer', description: 'Last line to read (1-based, inclusive). Optional.' }
			},
			required: ['path']
		}
	},
	{
		name: 'list_files',
		description: 'List files. Give `glob` (like "src/**/*.ts") to find files in the open folder, or `path` to list one directory, also outside the open folder (like ~/Desktop; the user is asked first). Common build and dependency folders are skipped.',
		input_schema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'Directory relative to the open folder, or an absolute path (~ is the home folder). Optional, defaults to the folder root.' },
				glob: { type: 'string', description: 'Glob pattern relative to the open folder. Optional.' }
			},
			required: []
		}
	},
	{
		name: 'search_text',
		description: 'Search the text of the files in the open folder. Returns matching lines as path:line: text.',
		input_schema: {
			type: 'object',
			properties: {
				query: { type: 'string', description: 'Text or regular expression to find.' },
				is_regex: { type: 'boolean', description: 'Treat query as a regular expression. Default false.' },
				glob: { type: 'string', description: 'Only search files matching this glob. Optional.' }
			},
			required: ['query']
		}
	},
	{
		name: 'write_file',
		description: 'Create a new file or replace a whole file. The user reviews the change before it is applied. Prefer edit_file for small changes to existing files.',
		input_schema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'Path relative to the open folder.' },
				content: { type: 'string', description: 'The full new content of the file.' }
			},
			required: ['path', 'content']
		}
	},
	{
		name: 'edit_file',
		description: 'Replace one exact piece of text in an existing file. old_text must appear exactly once in the file; include enough surrounding lines to make it unique. The user reviews the change before it is applied.',
		input_schema: {
			type: 'object',
			properties: {
				path: { type: 'string', description: 'Path relative to the open folder.' },
				old_text: { type: 'string', description: 'The exact text to replace, including whitespace.' },
				new_text: { type: 'string', description: 'The text to put in its place.' }
			},
			required: ['path', 'old_text', 'new_text']
		}
	},
	{
		name: 'run_command',
		description: 'Run a shell command in the open folder (for example tests, a build or git status) and return its output. The user approves every command first. Commands time out after 2 minutes; do not start servers or watchers.',
		input_schema: {
			type: 'object',
			properties: {
				command: { type: 'string', description: 'The command line to run.' }
			},
			required: ['command']
		}
	}
];

/** Proposed file contents shown in the "View changes" diff. */
class ProposedContentProvider {
	constructor() {
		/** @type {Map<string, string>} */
		this.contents = new Map();
		this._onDidChange = new vscode.EventEmitter();
		this.onDidChange = this._onDidChange.event;
	}

	/** @param {vscode.Uri} uri */
	provideTextDocumentContent(uri) {
		return this.contents.get(uri.toString()) ?? '';
	}

	/** @param {string} filePath @param {string} content */
	set(filePath, content) {
		const uri = vscode.Uri.from({ scheme: 'pixie-proposed', path: '/' + filePath.replace(/\\/g, '/'), query: String(Date.now()) });
		this.contents.set(uri.toString(), content);
		return uri;
	}
}

const proposedContent = new ProposedContentProvider();

function workspaceRoot() {
	const folder = vscode.workspace.workspaceFolders?.[0];
	if (!folder) {
		throw new Error(t('error.noWorkspace'));
	}
	return folder.uri;
}

/**
 * Resolves a path from the model. `outside` is true for paths outside the open
 * folder (or any absolute path when no folder is open); `label` is what the chat shows.
 * @param {string} filePath
 */
function resolvePath(filePath) {
	let value = String(filePath || '.').trim();
	if (value === '~' || value.startsWith('~/') || value.startsWith('~\\')) {
		value = path.join(os.homedir(), value.slice(1));
	}
	const folder = vscode.workspace.workspaceFolders?.[0];
	if (!folder) {
		if (!path.isAbsolute(value)) {
			throw new Error(t('error.noWorkspace'));
		}
		const absolute = path.normalize(value);
		return { uri: vscode.Uri.file(absolute), relative: absolute, outside: true };
	}
	const root = folder.uri.fsPath;
	const absolute = path.isAbsolute(value) ? path.normalize(value) : path.join(root, value);
	const relative = path.relative(root, absolute);
	if (relative.startsWith('..') || path.isAbsolute(relative)) {
		return { uri: vscode.Uri.file(absolute), relative: absolute, outside: true };
	}
	return { uri: vscode.Uri.file(absolute), relative: relative.replace(/\\/g, '/') || '.', outside: false };
}

/**
 * Checks a path outside the open folder against the pixie.ai.outsideFolder setting.
 * Reading asks once per folder per chat (or not at all with "allow"); changes always ask.
 * @param {{ uri: vscode.Uri, relative: string }} target
 * @param {'read' | 'write'} access
 * @param {ToolContext} context
 */
async function allowOutside(target, access, context) {
	const mode = String(vscode.workspace.getConfiguration('pixie.ai').get('outsideFolder') || 'ask');
	if (mode === 'never') {
		throw new Error(t('error.outsideWorkspace'));
	}
	if (access === 'write') {
		return; // write_file / edit_file always show the change for approval
	}
	// an approval covers that one folder (not its subfolders), and never the whole home folder or a drive
	const folder = path.dirname(target.uri.fsPath).toLowerCase();
	if (mode === 'allow' || context.allowedOutside.has(folder)) {
		return;
	}
	const approved = await context.approve({ kind: 'read', title: t('tool.readOutside'), detail: target.uri.fsPath });
	if (!approved) {
		throw new Error('The user did not allow reading this path. Ask them before trying again.');
	}
	const broad = folder === os.homedir().toLowerCase() || path.parse(folder).root.toLowerCase() === folder;
	if (!broad) {
		context.allowedOutside.add(folder);
	}
}

/** Current text of a file, including unsaved changes in an open editor. Undefined if it does not exist. */
/** @param {vscode.Uri} uri */
async function currentText(uri) {
	const open = vscode.workspace.textDocuments.find(doc => doc.uri.toString() === uri.toString());
	if (open) {
		return open.getText();
	}
	try {
		return new TextDecoder().decode(await vscode.workspace.fs.readFile(uri));
	} catch {
		return undefined;
	}
}

/** @param {vscode.Uri} uri @param {string} text */
async function writeText(uri, text) {
	let document;
	try {
		document = await vscode.workspace.openTextDocument(uri);
	} catch {
		document = undefined;
	}

	if (document) {
		const edit = new vscode.WorkspaceEdit();
		edit.replace(uri, new vscode.Range(document.positionAt(0), document.positionAt(document.getText().length)), text);
		await vscode.workspace.applyEdit(edit);
		await document.save();
	} else {
		await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(uri, '..'));
		await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));
	}
	await vscode.window.showTextDocument(uri, { preview: true, preserveFocus: true });
}

/** @param {string} text */
function truncate(text, max = MAX_OUTPUT_CHARS) {
	return text.length > max ? text.slice(0, max) + `\n... (${text.length - max} more characters)` : text;
}

/**
 * @typedef {{ kind: 'edit' | 'command' | 'read', title: string, detail: string, diff?: { original: vscode.Uri, proposed: vscode.Uri, title: string } }} ApprovalRequest
 * @typedef {(request: ApprovalRequest) => Promise<boolean>} Approve
 * @typedef {{ approve: Approve, signal?: AbortSignal, allowedOutside: Set<string> }} ToolContext
 * @typedef {string | { text: string, attachment: import('./files').Attachment }} ToolOutput
 *   a text result, or a text plus an image / PDF for the model to look at
 */

/**
 * Runs one tool call. Returns the result for the model; throws on failure.
 * @param {string} name
 * @param {any} input
 * @param {ToolContext} context
 * @returns {Promise<ToolOutput>}
 */
async function runTool(name, input, context) {
	const { approve, signal } = context;
	input = input && typeof input === 'object' ? input : {};
	const config = vscode.workspace.getConfiguration('pixie.ai');

	switch (name) {
		case 'read_file': {
			const target = resolvePath(String(input.path ?? ''));
			const { uri, relative } = target;
			if (target.outside) {
				await allowOutside(target, 'read', context);
			}
			if (isVisual(uri.fsPath)) {
				const bytes = await vscode.workspace.fs.readFile(uri);
				const attachment = attachmentFromBytes(path.basename(uri.fsPath), bytes, undefined, uri.fsPath);
				return { text: `${relative} (${attachment.kind === 'pdf' ? 'PDF' : 'image'}, ${sizeLabel(attachment.size)})`, attachment };
			}
			const text = await currentText(uri);
			if (text === undefined) {
				throw new Error(`File not found: ${relative}`);
			}
			const lines = text.split(/\r?\n/);
			const start = Math.max(1, Number(input.start_line) || 1);
			const end = Math.min(lines.length, Number(input.end_line) || lines.length);
			const numbered = lines.slice(start - 1, end).map((line, i) => `${start + i}\t${line}`).join('\n');
			return truncate(`${relative} (lines ${start}-${end} of ${lines.length})\n${numbered}`, MAX_READ_CHARS);
		}

		case 'list_files': {
			const root = workspaceRoot();
			if (input.glob) {
				const files = await vscode.workspace.findFiles(new vscode.RelativePattern(root, String(input.glob)), EXCLUDE, 500);
				const list = files.map(f => path.relative(root.fsPath, f.fsPath).replace(/\\/g, '/')).sort();
				return list.length ? list.join('\n') + (list.length === 500 ? '\n... (first 500 files)' : '') : 'No files match.';
			}
			const target = resolvePath(String(input.path ?? '.'));
			const { uri, relative } = target;
			if (target.outside) {
				// listing asks for the folder itself, not its parent
				await allowOutside({ uri: vscode.Uri.joinPath(uri, '_'), relative }, 'read', context);
			}
			const entries = await vscode.workspace.fs.readDirectory(uri);
			const list = entries
				.sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))
				.map(([entryName, type]) => type === vscode.FileType.Directory ? `${entryName}/` : entryName);
			return `${relative}/\n${list.join('\n')}`;
		}

		case 'search_text': {
			const root = workspaceRoot();
			const query = String(input.query ?? '');
			if (!query) {
				throw new Error('query is empty');
			}
			const pattern = input.is_regex ? new RegExp(query, 'i') : undefined;
			const needle = query.toLowerCase();
			const files = await vscode.workspace.findFiles(new vscode.RelativePattern(root, String(input.glob || '**/*')), EXCLUDE, 5000);
			const results = [];
			for (const file of files) {
				if (signal?.aborted || results.length >= 200) {
					break;
				}
				let bytes;
				try {
					const stat = await vscode.workspace.fs.stat(file);
					if (stat.size > 1024 * 1024) {
						continue;
					}
					bytes = await vscode.workspace.fs.readFile(file);
				} catch {
					continue;
				}
				if (bytes.includes(0)) {
					continue; // binary
				}
				const lines = new TextDecoder().decode(bytes).split(/\r?\n/);
				const relative = path.relative(root.fsPath, file.fsPath).replace(/\\/g, '/');
				for (let i = 0; i < lines.length && results.length < 200; i++) {
					const line = lines[i];
					if (pattern ? pattern.test(line) : line.toLowerCase().includes(needle)) {
						results.push(`${relative}:${i + 1}: ${line.trim().slice(0, 300)}`);
					}
				}
			}
			return results.length ? results.join('\n') + (results.length >= 200 ? '\n... (first 200 matches)' : '') : 'No matches.';
		}

		case 'write_file':
		case 'edit_file': {
			if (!vscode.workspace.isTrusted) {
				throw new Error(t('error.untrusted'));
			}
			const target = resolvePath(String(input.path ?? ''));
			const { uri, relative } = target;
			if (target.outside) {
				await allowOutside(target, 'write', context);
			}
			const original = await currentText(uri);
			let updated;

			if (name === 'write_file') {
				updated = String(input.content ?? '');
			} else {
				if (original === undefined) {
					throw new Error(`File not found: ${relative}. Use write_file to create it.`);
				}
				const oldText = String(input.old_text ?? '');
				const newText = String(input.new_text ?? '');
				// models sometimes send \n where the file has \r\n
				const eol = original.includes('\r\n') ? '\r\n' : '\n';
				const oldNormalized = eol === '\r\n' ? oldText.replace(/\r?\n/g, '\r\n') : oldText;
				const newNormalized = eol === '\r\n' ? newText.replace(/\r?\n/g, '\r\n') : newText;
				const count = oldNormalized ? original.split(oldNormalized).length - 1 : 0;
				if (count === 0) {
					throw new Error(`old_text was not found in ${relative}. Read the file again and copy the text exactly.`);
				}
				if (count > 1) {
					throw new Error(`old_text appears ${count} times in ${relative}. Include more surrounding lines so it is unique.`);
				}
				updated = original.replace(oldNormalized, () => newNormalized);
			}

			const originalUri = proposedContent.set(`${relative} (original)`, original ?? '');
			const proposedUri = proposedContent.set(relative, updated);
			// outside the open folder, a change is always shown for approval
			const approved = (config.get('autoApproveEdits') === true && !target.outside) || await approve({
				kind: 'edit',
				title: t(name === 'write_file' ? 'tool.write_file' : 'tool.edit_file', relative),
				detail: name === 'edit_file' ? diffSummary(String(input.old_text ?? ''), String(input.new_text ?? '')) : truncate(updated, 4000),
				diff: { original: originalUri, proposed: proposedUri, title: `${relative} ↔ Pixie` }
			});
			if (!approved) {
				return 'The user rejected this change. Ask them what they would like instead.';
			}

			await writeText(uri, updated);
			return `${original === undefined ? 'Created' : 'Updated'} ${relative}.`;
		}

		case 'run_command': {
			if (!vscode.workspace.isTrusted) {
				throw new Error(t('error.untrusted'));
			}
			const root = workspaceRoot();
			const command = String(input.command ?? '').trim();
			if (!command) {
				throw new Error('command is empty');
			}
			const approved = config.get('autoApproveCommands') === true || await approve({
				kind: 'command',
				title: t('tool.run_command'),
				detail: command
			});
			if (!approved) {
				return 'The user rejected this command. Ask them what they would like instead.';
			}
			return await new Promise(resolve => {
				const child = cp.exec(command, { cwd: root.fsPath, timeout: 120000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout, stderr) => {
					const code = error ? (typeof error.code === 'number' ? error.code : 1) : 0;
					const output = [stdout && `stdout:\n${stdout}`, stderr && `stderr:\n${stderr}`].filter(Boolean).join('\n');
					resolve(truncate(`exit code ${code}${error?.killed ? ' (timed out or stopped)' : ''}\n${output || '(no output)'}`));
				});
				signal?.addEventListener('abort', () => child.kill());
			});
		}

		default:
			throw new Error(`Unknown tool: ${name}`);
	}
}

/** @param {string} oldText @param {string} newText */
function diffSummary(oldText, newText) {
	const minus = oldText.split(/\r?\n/).map(line => `- ${line}`).join('\n');
	const plus = newText.split(/\r?\n/).map(line => `+ ${line}`).join('\n');
	return truncate(`${minus}\n${plus}`, 4000);
}

/** A short label for a tool call, shown in the chat. */
/** @param {string} name @param {any} input */
function describeTool(name, input) {
	input = input || {};
	switch (name) {
		case 'read_file': return t('tool.read_file', String(input.path ?? ''));
		case 'list_files': return t('tool.list_files', String(input.glob ?? input.path ?? ''));
		case 'search_text': return t('tool.search_text', String(input.query ?? ''));
		case 'write_file': return t('tool.write_file', String(input.path ?? ''));
		case 'edit_file': return t('tool.edit_file', String(input.path ?? ''));
		case 'run_command': return `${t('tool.run_command')}: ${String(input.command ?? '')}`;
		default: return name;
	}
}

module.exports = { TOOL_DEFINITIONS, runTool, describeTool, proposedContent };
