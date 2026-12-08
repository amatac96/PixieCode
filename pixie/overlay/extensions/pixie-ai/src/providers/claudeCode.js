/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Claude Code as Pixie's brain: runs the Claude Code installed on this computer
// (`claude -p --output-format stream-json`) with the user's own account. Claude Code
// brings its own tools (read, edit, bash...) and permission modes. Each Pixie chat
// keeps one Claude Code session and continues it with `--resume`.
//
// This is a separate process: it does not touch the official Claude Code extension,
// and both can be used side by side.

const vscode = require('vscode');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { t } = require('../i18n');
const { PIXIE_INTRO, PIXIE_PERSONA } = require('../persona');

const isWindows = process.platform === 'win32';

// What Pixie should know about running on Claude Code
const CLAUDE_CODE_NOTE = 'You run through Claude Code with the user\'s own Claude Code login on this computer: Pixie Code has no API key or account of its own. Interactive Claude Code commands such as /status or /login do not work in this chat: Pixie AI has its own /status, /model, /new and /help, and for account details the user can run `claude` in a terminal and type /status.';

/** Finds the Claude Code executable: the setting, the PATH, or the copy inside the Claude Code extension. */
function findClaudeCode() {
	const configured = String(vscode.workspace.getConfiguration('pixie.ai').get('claudeCode.path') || '').trim();
	if (configured) {
		return configured;
	}

	const exe = isWindows ? 'claude.exe' : 'claude';
	const home = os.homedir();

	// On the PATH
	for (const dir of (process.env.PATH || '').split(path.delimiter)) {
		for (const name of isWindows ? ['claude.exe', 'claude.cmd'] : ['claude']) {
			const candidate = path.join(dir, name);
			if (dir && fs.existsSync(candidate)) {
				return candidate;
			}
		}
	}

	// Native installer
	const local = path.join(home, '.local', 'bin', exe);
	if (fs.existsSync(local)) {
		return local;
	}

	// Bundled with the Claude Code extension (VS Code or Pixie Code), newest first
	for (const extensionsDir of [path.join(home, '.pixiecode', 'extensions'), path.join(home, '.vscode', 'extensions'), path.join(home, '.vscode-oss', 'extensions')]) {
		let entries = [];
		try {
			entries = fs.readdirSync(extensionsDir).filter(name => name.toLowerCase().startsWith('anthropic.claude-code-')).sort().reverse();
		} catch {
			continue;
		}
		for (const entry of entries) {
			const candidate = path.join(extensionsDir, entry, 'resources', 'native-binary', exe);
			if (fs.existsSync(candidate)) {
				return candidate;
			}
		}
	}

	return undefined;
}

/**
 * Sends one message to Claude Code and streams what it does.
 * @param {{
 *   prompt: string, sessionId: string | undefined, cwd: string, signal: AbortSignal, addDirs?: string[],
 *   onText: (text: string) => void,
 *   onTool: (name: string, input: any) => void
 * }} options
 * @returns {Promise<{ sessionId: string | undefined, isError: boolean, result: string }>}
 */
function claudeCodeTurn(options) {
	if (!vscode.workspace.isTrusted) {
		return Promise.reject(new Error(t('error.untrusted')));
	}
	const executable = findClaudeCode();
	if (!executable) {
		return Promise.reject(new Error(t('setup.claudeCodeMissing')));
	}

	// An npm install on Windows is a .cmd script, which only runs through cmd.exe:
	// there every argument needs quotes, and the system prompt must stay on one line
	// without double quotes or accents (cmd's code page would garble them).
	const useShell = isWindows && /\.cmd$/i.test(executable);
	let systemPrompt = `${PIXIE_INTRO}\n${PIXIE_PERSONA}\n${CLAUDE_CODE_NOTE}`;
	if (useShell) {
		systemPrompt = systemPrompt.replace(/\s*\n\s*/g, ' ').replace(/"/g, '\'').replace(/¡/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '');
	}

	const config = vscode.workspace.getConfiguration('pixie.ai');
	const args = ['-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
		'--permission-mode', String(config.get('claudeCode.permissionMode') || 'acceptEdits'),
		'--append-system-prompt', systemPrompt];
	const model = String(config.get('claudeCode.model') || '').trim();
	if (model) {
		args.push('--model', model);
	}
	if (options.sessionId) {
		args.push('--resume', options.sessionId);
	}
	// folders it may use besides the open one (the chat's attachments)
	for (const dir of options.addDirs ?? []) {
		args.push('--add-dir', dir);
	}
	// Reading (never changing) files in the user's home folder, like ~/Desktop. Claude Code
	// can't ask for permission in this chat, so the pixie.ai.outsideFolder setting decides.
	if (String(config.get('outsideFolder') || 'ask') !== 'never') {
		args.push('--allowedTools', 'Read(~/**)');
	}

	return new Promise((resolve, reject) => {
		const child = useShell
			? cp.spawn(`"${executable}"`, args.map(arg => /^[\w.:\\/-]+$/.test(arg) ? arg : `"${arg}"`), { cwd: options.cwd, windowsHide: true, shell: true })
			: cp.spawn(executable, args, { cwd: options.cwd, windowsHide: true });

		let sessionId = options.sessionId;
		let result = '';
		let isError = false;
		let buffer = '';
		let stderr = '';
		let streamedText = false;

		/** @param {any} event */
		const handle = event => {
			if (event.session_id) {
				sessionId = event.session_id;
			}
			switch (event.type) {
				case 'stream_event': {
					const inner = event.event;
					if (inner?.type === 'content_block_delta' && inner.delta?.type === 'text_delta') {
						streamedText = true;
						options.onText(inner.delta.text);
					} else if (inner?.type === 'message_start' && streamedText) {
						options.onText('\n\n');
					}
					break;
				}
				case 'assistant':
					for (const block of event.message?.content ?? []) {
						if (block.type === 'tool_use') {
							options.onTool(block.name, block.input);
						} else if (block.type === 'text' && !streamedText) {
							options.onText(block.text);
						}
					}
					break;
				case 'result':
					result = typeof event.result === 'string' ? event.result : '';
					isError = event.is_error === true || (event.subtype && event.subtype !== 'success');
					break;
			}
		};

		child.stdout.on('data', data => {
			buffer += data.toString();
			let newline;
			while ((newline = buffer.indexOf('\n')) >= 0) {
				const line = buffer.slice(0, newline).trim();
				buffer = buffer.slice(newline + 1);
				if (line) {
					try {
						handle(JSON.parse(line));
					} catch { /* not JSON */ }
				}
			}
		});
		child.stderr.on('data', data => { stderr += data.toString(); });

		child.on('error', error => reject(error));
		child.on('close', code => {
			if (options.signal.aborted) {
				resolve({ sessionId, isError: false, result: '' });
			} else if (code !== 0 && !result) {
				reject(new Error(stderr.trim() || `Claude Code exited with code ${code}`));
			} else {
				resolve({ sessionId, isError, result });
			}
		});

		options.signal.addEventListener('abort', () => child.kill(), { once: true });

		child.stdin.write(options.prompt);
		child.stdin.end();
	});
}

module.exports = { claudeCodeTurn, findClaudeCode };
