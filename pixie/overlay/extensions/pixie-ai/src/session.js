/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// One Pixie AI conversation: keeps the history, runs the agent loop for the chosen
// provider, and reports progress to the chat view through `post`.

const vscode = require('vscode');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { t } = require('./i18n');
const { PIXIE_INTRO, PIXIE_PERSONA } = require('./persona');
const { TOOL_DEFINITIONS, runTool, describeTool } = require('./tools');
const { anthropicTurn } = require('./providers/anthropic');
const { openaiTurn } = require('./providers/openai');
const { claudeCodeTurn, findClaudeCode } = require('./providers/claudeCode');
const { toAnthropicBlocks, toOpenAIParts } = require('./files');

const MAX_STEPS = 60;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

const PROVIDER_LABELS = {
	anthropic: 'Claude',
	claudeCode: 'Claude Code',
	openai: 'OpenAI',
	gemini: 'Gemini'
};

function systemPrompt() {
	const folder = vscode.workspace.workspaceFolders?.[0];
	return [
		PIXIE_INTRO,
		PIXIE_PERSONA,
		'',
		'You help the user with their code: explain it, find and fix bugs, write new code and tests, refactor, and answer questions.',
		'You work on the folder the user has open through your tools:',
		'- read_file, list_files and search_text to look around. Read a file before you change it.',
		'- edit_file for focused changes to existing files, write_file for new files or full rewrites.',
		'- run_command to run tests, builds, linters or git. Do not start long-running servers or watchers.',
		'The user reviews and approves every file change and command. If they reject one, ask what they would like instead.',
		'read_file and list_files also take absolute paths anywhere on the computer (like ~/Desktop or ~/Documents): outside the open folder the user is asked first, so only go there when the task needs it. read_file shows you images and PDFs too.',
		'Files the user attaches (images, PDFs, text files) come with their message.',
		'',
		'Keep changes focused on what the user asked. When you are done, say briefly what you changed.',
		'Use Markdown, with a language tag on code blocks.',
		'',
		`Open folder: ${folder ? folder.uri.fsPath : '(none: file tools are unavailable until the user opens a folder)'}`,
		`Home folder: ${os.homedir()}`,
		`Operating system: ${os.platform()} ${os.release()}`
	].join('\n');
}

/**
 * @typedef {{ type: string, [key: string]: any }} ViewMessage
 * @typedef {{ kind: 'edit' | 'command' | 'read', title: string, detail: string, diff?: { original: vscode.Uri, proposed: vscode.Uri, title: string } }} ApprovalRequest
 * @typedef {import('./files').Attachment} Attachment
 */

class ChatSession {
	/**
	 * @param {vscode.ExtensionContext} context
	 * @param {(message: ViewMessage) => void} post
	 */
	constructor(context, post) {
		this.context = context;
		this.post = post;
		/** @type {any[]} */
		this.anthropicHistory = [];
		/** @type {any[]} */
		this.openaiHistory = [];
		/** @type {string | undefined} */
		this.claudeCodeSession = undefined;
		/** @type {AbortController | undefined} */
		this.abort = undefined;
		/** @type {Map<string, { resolve: (approved: boolean) => void, request: ApprovalRequest }>} */
		this.approvals = new Map();
		/** Folders outside the open folder the user let Pixie read in this chat. */
		/** @type {Set<string>} */
		this.allowedOutside = new Set();
		this.nextId = 1;
	}

	get busy() {
		return !!this.abort;
	}

	reset() {
		this.stop();
		this.anthropicHistory = [];
		this.openaiHistory = [];
		this.claudeCodeSession = undefined;
		this.allowedOutside.clear();
	}

	stop() {
		this.abort?.abort();
		for (const [, pending] of this.approvals) {
			pending.resolve(false);
		}
		this.approvals.clear();
	}

	/** @param {string} approvalId @param {boolean} approved */
	resolveApproval(approvalId, approved) {
		const pending = this.approvals.get(approvalId);
		if (pending) {
			this.approvals.delete(approvalId);
			pending.resolve(approved);
			this.post({ type: 'approvalResolved', approvalId, approved });
		}
	}

	/** @param {string} approvalId */
	async viewDiff(approvalId) {
		const diff = this.approvals.get(approvalId)?.request.diff;
		if (diff) {
			await vscode.commands.executeCommand('vscode.diff', diff.original, diff.proposed, diff.title, { preview: true });
		}
	}

	/** @param {ApprovalRequest} request */
	approve(request) {
		const approvalId = `approval-${this.nextId++}`;
		return new Promise(resolve => {
			this.approvals.set(approvalId, { resolve, request });
			this.post({ type: 'approval', approvalId, kind: request.kind, title: request.title, detail: request.detail, hasDiff: !!request.diff });
		});
	}

	/**
	 * @param {string} text what the user typed
	 * @param {{ label: string, prompt: string } | undefined} editorContext the active file and selection
	 * @param {Attachment[]} [attachments] files the user attached
	 * @returns {Promise<boolean>} whether the message went to the model (attachments used)
	 */
	async send(text, editorContext, attachments = []) {
		if (this.busy) {
			return false;
		}

		const provider = String(vscode.workspace.getConfiguration('pixie.ai').get('provider') || '');

		// Pixie's own / commands (Claude Code's interactive ones don't exist in its print mode)
		if (await this.slashCommand(text.trim(), provider)) {
			return false;
		}

		if (!provider) {
			this.post({ type: 'needsSetup' });
			return false;
		}

		const turnId = `turn-${this.nextId++}`;
		const abort = this.abort = new AbortController();
		const typed = text || t('attach.only');
		const prompt = editorContext ? `${typed}\n\n${editorContext.prompt}` : typed;

		this.post({
			type: 'userMessage', text, context: editorContext?.label,
			attachments: attachments.map(a => ({
				name: a.name, kind: a.kind,
				preview: a.kind === 'image' && a.data && a.data.length < 2_000_000 ? `data:${a.mime};base64,${a.data}` : undefined
			}))
		});
		this.post({ type: 'assistantStart', id: turnId, provider: PROVIDER_LABELS[/** @type {keyof typeof PROVIDER_LABELS} */(provider)] ?? provider });
		this.post({ type: 'busy', busy: true });

		try {
			if (provider === 'anthropic') {
				await this.runAnthropic(turnId, prompt, abort.signal, attachments);
			} else if (provider === 'openai' || provider === 'gemini') {
				await this.runOpenAI(turnId, prompt, abort.signal, provider, attachments);
			} else if (provider === 'claudeCode') {
				await this.runClaudeCode(turnId, prompt, abort.signal, attachments);
			}
		} catch (error) {
			if (abort.signal.aborted) {
				this.post({ type: 'note', id: turnId, text: t('chat.stopped') });
			} else {
				this.post({ type: 'error', id: turnId, text: t('chat.error', error instanceof Error ? error.message : String(error)) });
			}
		} finally {
			this.abort = undefined;
			this.approvals.clear();
			this.post({ type: 'assistantEnd', id: turnId });
			this.post({ type: 'busy', busy: false });
		}
		return true;
	}

	// {{{ / commands

	/**
	 * Handles Pixie AI's own / commands. Returns false for anything else, which then
	 * goes to the model as usual (Claude Code runs its custom commands itself).
	 * @param {string} text @param {string} provider
	 */
	async slashCommand(text, provider) {
		const match = /^\/([a-z-]+)\s*$/i.exec(text);
		if (!match) {
			return false;
		}

		const command = match[1].toLowerCase();
		/** @param {string} markdown */
		const reply = markdown => {
			const turnId = `turn-${this.nextId++}`;
			this.post({ type: 'userMessage', text });
			this.post({ type: 'assistantStart', id: turnId, provider: 'Pixie AI' });
			this.post({ type: 'text', id: turnId, text: markdown });
			this.post({ type: 'assistantEnd', id: turnId });
		};

		switch (command) {
			case 'help':
				reply(t('slash.help'));
				return true;
			case 'new':
			case 'clear':
				await vscode.commands.executeCommand('pixie.ai.newChat');
				return true;
			case 'connect':
			case 'provider':
			case 'login':
				await vscode.commands.executeCommand('pixie.ai.connect');
				return true;
			case 'permissions':
				await vscode.commands.executeCommand('pixie.ai.permissions');
				return true;
			case 'settings':
				await vscode.commands.executeCommand('workbench.action.openSettings', 'pixie.ai');
				return true;
			case 'model': {
				const setting = { anthropic: 'anthropic.model', openai: 'openai.model', gemini: 'gemini.model', claudeCode: 'claudeCode.model' }[provider];
				await vscode.commands.executeCommand('workbench.action.openSettings', setting ? `pixie.ai.${setting}` : 'pixie.ai');
				return true;
			}
			case 'status':
				reply(await this.status(provider));
				return true;
			default:
				return false;
		}
	}

	/** @param {string} provider */
	async status(provider) {
		if (!provider) {
			return t('slash.noProvider');
		}
		const config = vscode.workspace.getConfiguration('pixie.ai');
		const folder = vscode.workspace.workspaceFolders?.[0];
		const label = PROVIDER_LABELS[/** @type {keyof typeof PROVIDER_LABELS} */(provider)] ?? provider;
		const lines = [t('slash.statusTitle'), '', `- **${t('slash.provider')}:** ${label}`];

		if (provider === 'claudeCode') {
			const model = String(config.get('claudeCode.model') || '').trim();
			lines.push(`- **${t('slash.model')}:** ${model || t('slash.modelDefault', 'Claude Code')}`);
			lines.push(`- **${t('slash.permissionMode')}:** ${String(config.get('claudeCode.permissionMode') || 'acceptEdits')}`);
			const executable = findClaudeCode();
			lines.push(`- **${t('slash.claudeCodePath')}:** ${executable ? '`' + executable + '`' : t('slash.claudeCodeMissing')}`);
			lines.push(`- **${t('slash.folder')}:** ${folder ? '`' + folder.uri.fsPath + '`' : t('slash.noFolder')}`);
			lines.push('', t('slash.claudeCodeAccount'));
		} else {
			const modelSetting = { anthropic: 'anthropic.model', openai: 'openai.model', gemini: 'gemini.model' }[provider];
			const model = modelSetting ? String(config.get(modelSetting) || '') : '';
			lines.push(`- **${t('slash.model')}:** ${model || (provider === 'anthropic' ? t('slash.modelDefault', 'claude-opus-5-5') : '-')}`);
			const secret = { anthropic: 'pixie.ai.anthropicKey', openai: 'pixie.ai.openaiKey', gemini: 'pixie.ai.geminiKey' }[provider];
			const hasKey = secret ? !!(await this.context.secrets.get(secret)) : false;
			lines.push(`- **${t('slash.key')}:** ${hasKey ? t('slash.keySaved') : t('slash.keyMissing')}`);
			lines.push(`- **${t('slash.folder')}:** ${folder ? '`' + folder.uri.fsPath + '`' : t('slash.noFolder')}`);
		}
		return lines.join('\n');
	}

	// }}}

	// {{{ Claude, API key

	/** @param {string} turnId @param {string} prompt @param {AbortSignal} signal @param {Attachment[]} attachments */
	async runAnthropic(turnId, prompt, signal, attachments) {
		const apiKey = await this.context.secrets.get('pixie.ai.anthropicKey');
		if (!apiKey) {
			this.post({ type: 'needsSetup', provider: 'anthropic' });
			throw new Error(t('setup.keyMissing'));
		}
		const config = vscode.workspace.getConfiguration('pixie.ai');
		const model = String(config.get('anthropic.model') || 'claude-opus-5-5');
		const effort = String(config.get('anthropic.effort') || 'high');
		const history = this.anthropicHistory;

		// documents and images go before the question
		history.push({ role: 'user', content: [...toAnthropicBlocks(attachments), { type: 'text', text: prompt }] });

		try {
			for (let step = 0; step < MAX_STEPS; step++) {
				const { content, stopReason } = await anthropicTurn({
					apiKey, model, effort, signal,
					system: systemPrompt(),
					messages: history,
					tools: TOOL_DEFINITIONS,
					onText: text => this.post({ type: 'text', id: turnId, text }),
					onThinking: text => this.post({ type: 'thinking', id: turnId, text })
				});

				// Keep every block unchanged (thinking blocks must go back as they came),
				// minus the local marker for tool input that did not parse.
				const invalid = new Set(content.filter(block => block._invalidInput).map(block => block.id));
				for (const block of content) {
					delete block._invalidInput;
				}
				history.push({ role: 'assistant', content });

				if (stopReason === 'refusal') {
					this.post({ type: 'error', id: turnId, text: t('error.refusal') });
					return;
				}
				if (stopReason === 'pause_turn') {
					continue;
				}

				const toolUses = content.filter(block => block.type === 'tool_use');
				if (stopReason !== 'tool_use' || !toolUses.length) {
					if (stopReason === 'max_tokens') {
						this.post({ type: 'note', id: turnId, text: t('error.maxTokens') });
					}
					return;
				}

				// Run the tools one by one (approvals are shown in order), send all results back together
				const results = [];
				for (const toolUse of toolUses) {
					if (invalid.has(toolUse.id)) {
						results.push({ type: 'tool_result', tool_use_id: toolUse.id, is_error: true, content: 'INVALID_JSON: the tool input was not valid JSON. Send the call again.' });
						continue;
					}
					results.push(await this.callTool(turnId, toolUse.id, toolUse.name, toolUse.input, signal, (output, isError) =>
						typeof output === 'string'
							? { type: 'tool_result', tool_use_id: toolUse.id, content: output, ...(isError ? { is_error: true } : {}) }
							// an image or a PDF the tool read: the model sees it in the result
							: { type: 'tool_result', tool_use_id: toolUse.id, content: [{ type: 'text', text: output.text }, ...toAnthropicBlocks([output.attachment])] }));
				}
				history.push({ role: 'user', content: results });
			}
		} finally {
			// After a stop, answer any tool call left open so the conversation stays valid
			const last = history[history.length - 1];
			if (last?.role === 'assistant') {
				const open = (last.content || []).filter(/** @param {any} b */ b => b.type === 'tool_use');
				if (open.length) {
					history.push({ role: 'user', content: open.map(/** @param {any} b */ b => ({ type: 'tool_result', tool_use_id: b.id, is_error: true, content: 'Stopped by the user.' })) });
				}
			}
		}
	}

	// }}}

	// {{{ OpenAI and compatible

	/** @param {string} turnId @param {string} prompt @param {AbortSignal} signal @param {string} provider @param {Attachment[]} attachments */
	async runOpenAI(turnId, prompt, signal, provider = 'openai', attachments = []) {
		const config = vscode.workspace.getConfiguration('pixie.ai');
		const gemini = provider === 'gemini';
		// Gemini through Google's OpenAI-compatible endpoint
		const baseUrl = gemini ? GEMINI_BASE_URL : String(config.get('openai.baseUrl') || 'https://api.openai.com/v1');
		const model = String(config.get(gemini ? 'gemini.model' : 'openai.model') || '');
		const apiKey = (await this.context.secrets.get(gemini ? 'pixie.ai.geminiKey' : 'pixie.ai.openaiKey')) ?? '';
		if (!model || (gemini && !apiKey)) {
			this.post({ type: 'needsSetup', provider });
			throw new Error(t('setup.openaiModel'));
		}
		const history = this.openaiHistory;

		history.push({ role: 'user', content: attachments.length ? [{ type: 'text', text: prompt }, ...toOpenAIParts(attachments, gemini)] : prompt });

		try {
			for (let step = 0; step < MAX_STEPS; step++) {
				const { message, toolCalls } = await openaiTurn({
					baseUrl, apiKey, model, signal,
					system: systemPrompt(),
					messages: history,
					tools: TOOL_DEFINITIONS,
					onText: text => this.post({ type: 'text', id: turnId, text })
				});
				history.push(message);

				if (!toolCalls.length) {
					return;
				}
				// Tool messages only take text: images and PDFs the tools read follow in one user message
				/** @type {Attachment[]} */
				const seen = [];
				for (const call of toolCalls) {
					if (call.invalid) {
						history.push({ role: 'tool', tool_call_id: call.id, content: 'INVALID_JSON: the arguments were not valid JSON. Send the call again.' });
						continue;
					}
					history.push(await this.callTool(turnId, call.id, call.name, call.input, signal, (output, isError) => {
						if (typeof output !== 'string') {
							seen.push(output.attachment);
							return { role: 'tool', tool_call_id: call.id, content: `${output.text} (attached in the next message)` };
						}
						return { role: 'tool', tool_call_id: call.id, content: isError ? `Error: ${output}` : output };
					}));
				}
				if (seen.length) {
					history.push({ role: 'user', content: [{ type: 'text', text: 'Files read by the tool calls above:' }, ...toOpenAIParts(seen, gemini)] });
				}
			}
		} finally {
			const last = history[history.length - 1];
			if (last?.role === 'assistant' && last.tool_calls?.length) {
				for (const call of last.tool_calls) {
					history.push({ role: 'tool', tool_call_id: call.id, content: 'Stopped by the user.' });
				}
			}
		}
	}

	// }}}

	// {{{ Claude Code

	/** @param {string} turnId @param {string} prompt @param {AbortSignal} signal @param {Attachment[]} attachments */
	async runClaudeCode(turnId, prompt, signal, attachments) {
		const folder = vscode.workspace.workspaceFolders?.[0];

		// Claude Code reads attachments itself: save them where it is allowed to look
		const addDirs = [];
		if (attachments.length) {
			const dir = path.join(os.tmpdir(), 'pixie-ai-attachments', `${Date.now()}`);
			fs.mkdirSync(dir, { recursive: true });
			const paths = attachments.map((attachment, index) => {
				const file = path.join(dir, `${index + 1}-${attachment.name.replace(/[\\/:*?"<>|]/g, '_')}`);
				fs.writeFileSync(file, attachment.data !== undefined ? Buffer.from(attachment.data, 'base64') : (attachment.text ?? ''));
				return file;
			});
			addDirs.push(dir);
			prompt = `${prompt}\n\nAttached files (read them with the Read tool):\n${paths.map(file => `- ${file}`).join('\n')}`;
		}

		let turn;
		try {
			turn = await claudeCodeTurn({
				prompt,
				addDirs,
				sessionId: this.claudeCodeSession,
				cwd: folder ? folder.uri.fsPath : os.homedir(),
				signal,
				onText: text => this.post({ type: 'text', id: turnId, text }),
				onTool: (name, input) => this.post({ type: 'tool', id: turnId, toolId: `cc-${this.nextId++}`, label: t('tool.claudeCode', describeClaudeCodeTool(name, input)), status: 'done' })
			});
		} finally {
			// the copies were only for this turn (screenshots, PDFs): don't leave them in temp
			for (const dir of addDirs) {
				fs.rmSync(dir, { recursive: true, force: true });
			}
		}
		const { sessionId, isError, result } = turn;
		this.claudeCodeSession = sessionId;
		if (isError) {
			this.post({ type: 'error', id: turnId, text: t('chat.error', result || 'Claude Code') });
		}
	}

	// }}}

	/**
	 * Runs a tool and shows it in the chat.
	 * @template T
	 * @param {string} turnId @param {string} toolId @param {string} name @param {any} input @param {AbortSignal} signal
	 * @param {(output: import('./tools').ToolOutput, isError: boolean) => T} toResult
	 * @returns {Promise<T>}
	 */
	async callTool(turnId, toolId, name, input, signal, toResult) {
		const label = describeTool(name, input);
		this.post({ type: 'tool', id: turnId, toolId, label, status: 'running' });
		try {
			if (signal.aborted) {
				throw new Error('Stopped by the user.');
			}
			const output = await runTool(name, input, { approve: request => this.approve(request), signal, allowedOutside: this.allowedOutside });
			this.post({ type: 'tool', id: turnId, toolId, label, status: 'done' });
			return toResult(output, false);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			this.post({ type: 'tool', id: turnId, toolId, label, status: 'failed', detail: message });
			return toResult(message, true);
		}
	}
}

/** @param {string} name @param {any} input */
function describeClaudeCodeTool(name, input) {
	input = input || {};
	const target = input.file_path || input.path || input.pattern || input.command || input.url || input.description || '';
	return target ? `${name} ${String(target).slice(0, 80)}` : name;
}

module.exports = { ChatSession, PROVIDER_LABELS, GEMINI_BASE_URL };
