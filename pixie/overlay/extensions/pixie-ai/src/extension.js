/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Pixie AI: the chat view in the "Pixie AI" side bar, the right click actions on
// code, and connecting to an AI (Claude API key, Claude Code, OpenAI-compatible).

const vscode = require('vscode');
const crypto = require('crypto');
const { t, webviewStrings, isSpanish } = require('./i18n');
const { ChatSession, PROVIDER_LABELS, GEMINI_BASE_URL } = require('./session');
const { proposedContent } = require('./tools');
const { findClaudeCode } = require('./providers/claudeCode');
const { attachmentFromBytes, attachmentFromUri } = require('./files');

const VIEW_ID = 'pixie.ai.chat';
const PANEL_ID = 'pixie.ai.chatPanel';

/** Messages that make up the conversation, replayed to a chat that opens later (tab or side bar). */
const TRANSCRIPT_TYPES = new Set(['userMessage', 'assistantStart', 'text', 'thinking', 'tool', 'approval', 'approvalResolved', 'note', 'error', 'assistantEnd']);

const CLAUDE_MODELS = [
	{ id: 'claude-opus-5-5', label: 'Claude Opus 5.5', en: 'Recommended: the best balance for coding', es: 'Recomendado: el mejor equilibrio para programar' },
	{ id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', en: 'Fast and capable, lower cost', es: 'Rápido y capaz, más económico' },
	{ id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', en: 'Fastest and cheapest', es: 'El más rápido y económico' },
	{ id: 'claude-fable-5-2', label: 'Claude Fable 5.2', en: 'Most capable, highest cost', es: 'El más capaz, el más caro' }
];

class ChatViewProvider {
	/** @param {vscode.ExtensionContext} context */
	constructor(context) {
		this.context = context;
		/** The chat in the side bar, and the chat in an editor tab (Pixie AI can be in both) */
		/** @type {vscode.WebviewView | undefined} */
		this.view = undefined;
		/** @type {vscode.WebviewPanel | undefined} */
		this.panel = undefined;
		/** Chats that finished loading and get every message */
		/** @type {Set<vscode.Webview>} */
		this.webviews = new Set();
		/** The conversation so far, for a chat that opens later */
		/** @type {{ type: string, [key: string]: any }[]} */
		this.transcript = [];
		this.busy = false;
		/** The last "connect an AI" prompt, for a chat that opens after it was posted */
		/** @type {{ type: string, [key: string]: any } | undefined} */
		this.needsSetup = undefined;
		this.session = new ChatSession(context, message => this.post(message));
		/** Files attached to the message being written, by id. */
		/** @type {Map<string, import('./files').Attachment>} */
		this.attachments = new Map();
		this.nextAttachmentId = 1;
	}

	/** Stores an attachment and shows it in the composer. @param {import('./files').Attachment} attachment */
	addAttachment(attachment) {
		const id = `attachment-${this.nextAttachmentId++}`;
		this.attachments.set(id, attachment);
		this.post({
			type: 'attachmentAdded', id, name: attachment.name, kind: attachment.kind,
			preview: attachment.kind === 'image' && attachment.data && attachment.data.length < 2_000_000 ? `data:${attachment.mime};base64,${attachment.data}` : undefined
		});
	}

	/** @param {vscode.Uri[]} uris */
	async attachUris(uris) {
		for (const uri of uris) {
			try {
				this.addAttachment(await attachmentFromUri(uri));
			} catch (error) {
				vscode.window.showWarningMessage(error instanceof Error ? error.message : String(error));
			}
		}
	}

	/** @param {{ type: string, [key: string]: any }} message */
	post(message) {
		if (message.type === 'needsSetup') {
			this.needsSetup = message;
		} else if (message.type === 'userMessage' || message.type === 'state') {
			this.needsSetup = undefined;
		}
		if (message.type === 'clear') {
			this.transcript = [];
		} else if (message.type === 'busy') {
			this.busy = message.busy === true;
		} else if (TRANSCRIPT_TYPES.has(message.type)) {
			this.transcript.push(message);
		}
		for (const webview of this.webviews) {
			webview.postMessage(message);
		}
	}

	/** @param {vscode.WebviewView} view */
	resolveWebviewView(view) {
		this.view = view;
		this.attach(view.webview);
		view.onDidDispose(() => {
			this.webviews.delete(view.webview);
			this.view = undefined;
		});
	}

	/** Pixie AI as an editor tab, next to the code, like Claude Code's "Open in New Tab". */
	openTab() {
		if (this.panel) {
			this.panel.reveal(undefined, false);
			return;
		}
		const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
		const panel = this.panel = vscode.window.createWebviewPanel(PANEL_ID, 'Pixie AI',
			{ viewColumn: vscode.window.activeTextEditor ? vscode.ViewColumn.Beside : vscode.ViewColumn.Active, preserveFocus: false },
			{ enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
		panel.iconPath = vscode.Uri.joinPath(media, 'pixie-button.svg');
		this.attach(panel.webview);
		panel.onDidDispose(() => {
			this.webviews.delete(panel.webview);
			this.panel = undefined;
		});
	}

	/** Shows the chat: the tab if it is open, otherwise the side bar if it is open, otherwise a new tab. */
	async show() {
		if (this.panel) {
			this.panel.reveal(undefined, false);
		} else if (this.view?.visible) {
			await vscode.commands.executeCommand(`${VIEW_ID}.focus`);
		} else {
			this.openTab();
		}
	}

	/** @param {vscode.Webview} webview */
	attach(webview) {
		const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
		webview.options = { enableScripts: true, localResourceRoots: [media] };
		webview.html = this.html(webview, media);

		webview.onDidReceiveMessage(async message => {
			switch (message.type) {
				case 'ready':
					// a chat that just opened catches up with the conversation
					this.webviews.add(webview);
					webview.postMessage({ type: 'state', ...this.state() });
					for (const earlier of this.transcript) {
						webview.postMessage(earlier);
					}
					webview.postMessage({ type: 'busy', busy: this.busy });
					if (this.needsSetup) {
						webview.postMessage(this.needsSetup);
					}
					break;
				case 'send': {
					const ids = Array.isArray(message.attachments) ? message.attachments.map(String).filter((/** @type {string} */ id) => this.attachments.has(id)) : [];
					const attachments = ids.map(id => this.attachments.get(id)).filter(a => a !== undefined);
					// the chips go away in every open chat (tab and side bar)
					this.post({ type: 'attachmentsCleared', ids });
					const sent = await this.session.send(String(message.text || ''), currentEditorContext(), /** @type {import('./files').Attachment[]} */ (attachments));
					for (const id of ids) {
						const attachment = this.attachments.get(id);
						this.attachments.delete(id);
						if (!sent && attachment) {
							this.addAttachment(attachment); // not sent: give them back
						}
					}
					break;
				}
				case 'attach': {
					const picked = await vscode.window.showOpenDialog({ canSelectMany: true, openLabel: t('attach.pick'), defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri });
					if (picked?.length) {
						await this.attachUris(picked);
					}
					break;
				}
				case 'attachData':
					// pasted or dropped from outside the editor: a data URL
					try {
						const match = /^data:([^;,]*)(;base64)?,(.*)$/s.exec(String(message.dataUrl || ''));
						if (!match) {
							throw new Error(t('attach.unsupported', String(message.name || 'file')));
						}
						const bytes = match[2] ? Buffer.from(match[3], 'base64') : Buffer.from(decodeURIComponent(match[3]));
						this.addAttachment(attachmentFromBytes(String(message.name || 'pasted-image.png'), bytes, match[1] || undefined));
					} catch (error) {
						vscode.window.showWarningMessage(error instanceof Error ? error.message : String(error));
					}
					break;
				case 'attachUris':
					// dropped from the Explorer (hold Shift while dropping into the chat)
					await this.attachUris((Array.isArray(message.uris) ? message.uris : []).map(/** @param {string} value */ value => vscode.Uri.parse(String(value))));
					break;
				case 'removeAttachment':
					this.attachments.delete(String(message.id));
					this.post({ type: 'attachmentsCleared', ids: [String(message.id)] });
					break;
				case 'stop':
					this.session.stop();
					break;
				case 'approve':
					this.session.resolveApproval(message.approvalId, message.approved === true);
					break;
				case 'viewDiff':
					await this.session.viewDiff(message.approvalId);
					break;
				case 'connect':
					await vscode.commands.executeCommand('pixie.ai.connect', message.provider);
					break;
				case 'newChat':
					this.newChat();
					break;
				case 'settings':
					await vscode.commands.executeCommand('workbench.action.openSettings', 'pixie.ai');
					break;
				case 'copy':
					await vscode.env.clipboard.writeText(String(message.text || ''));
					break;
				case 'insert': {
					const editor = vscode.window.activeTextEditor ?? vscode.window.visibleTextEditors[0];
					if (editor) {
						await editor.edit(edit => editor.selections.forEach(selection => edit.replace(selection, String(message.text || ''))));
					} else {
						vscode.window.showInformationMessage(t('action.noEditor'));
					}
					break;
				}
			}
		});
	}

	state() {
		const provider = String(vscode.workspace.getConfiguration('pixie.ai').get('provider') || '');
		return { provider, providerLabel: PROVIDER_LABELS[/** @type {keyof typeof PROVIDER_LABELS} */(provider)] ?? '' };
	}

	newChat() {
		this.session.reset();
		this.attachments.clear();
		this.post({ type: 'clear' });
		this.post({ type: 'state', ...this.state() });
	}

	/** @param {string} text */
	async ask(text) {
		await this.show();
		await this.session.send(text, currentEditorContext());
	}

	/** @param {vscode.Webview} webview @param {vscode.Uri} media */
	html(webview, media) {
		const nonce = crypto.randomBytes(16).toString('base64');
		const script = webview.asWebviewUri(vscode.Uri.joinPath(media, 'chat.js'));
		const style = webview.asWebviewUri(vscode.Uri.joinPath(media, 'chat.css'));
		const avatar = webview.asWebviewUri(vscode.Uri.joinPath(media, 'pixie-avatar.svg'));
		const strings = JSON.stringify(webviewStrings()).replace(/</g, '\\u003c');
		return `<!DOCTYPE html>
<html lang="${isSpanish ? 'es' : 'en'}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} data:; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
<title>Pixie AI</title>
</head>
<body>
<div id="messages" role="log" aria-live="polite"></div>
<div id="drop-overlay" hidden></div>
<form id="composer">
	<div id="context-chip" hidden></div>
	<div id="attachments" hidden></div>
	<textarea id="input" rows="1"></textarea>
	<div class="composer-actions">
		<button type="button" id="attach" class="icon-button"></button>
		<span id="provider-label"></span>
		<button type="button" id="stop" class="secondary" hidden></button>
		<button type="submit" id="send"></button>
	</div>
</form>
<script nonce="${nonce}">window.PIXIE = { strings: ${strings}, avatar: ${JSON.stringify(avatar.toString())} };</script>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
	}
}

/** The active file and selection, as a label for the chat and a prompt for the model. */
function currentEditorContext() {
	const editor = vscode.window.activeTextEditor;
	if (!editor || editor.document.uri.scheme === 'pixie-proposed') {
		return undefined;
	}
	const document = editor.document;
	const name = vscode.workspace.asRelativePath(document.uri);
	const selection = editor.selection;

	if (selection.isEmpty) {
		return {
			label: name,
			prompt: `<editor_context>\nThe user has ${name} open (${document.languageId}, ${document.lineCount} lines). Read it if it is relevant.\n</editor_context>`
		};
	}

	const text = document.getText(selection).slice(0, 20000);
	const start = selection.start.line + 1;
	const end = selection.end.line + 1;
	return {
		label: t('chat.contextSelection', name, start, end),
		prompt: `<editor_context>\nSelected in ${name}, lines ${start}-${end}:\n\`\`\`${document.languageId}\n${text}\n\`\`\`\n</editor_context>`
	};
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {string | undefined} provider
 */
async function connect(context, provider) {
	const config = vscode.workspace.getConfiguration('pixie.ai');

	if (!provider) {
		const picked = await vscode.window.showQuickPick([
			{ id: 'anthropic', label: t('chat.connect.anthropic'), detail: t('chat.connect.anthropicDetail') },
			{ id: 'claudeCode', label: t('chat.connect.claudeCode'), detail: t('chat.connect.claudeCodeDetail') },
			{ id: 'gemini', label: t('chat.connect.gemini'), detail: t('chat.connect.geminiDetail') },
			{ id: 'openai', label: t('chat.connect.openai'), detail: t('chat.connect.openaiDetail') }
		], { placeHolder: t('setup.pickProvider') });
		if (!picked) {
			return false;
		}
		provider = picked.id;
	}

	if (provider === 'anthropic') {
		const key = await vscode.window.showInputBox({ prompt: t('setup.anthropicKey'), password: true, ignoreFocusOut: true, placeHolder: 'sk-ant-...' });
		if (!key?.trim()) {
			return false;
		}
		await context.secrets.store('pixie.ai.anthropicKey', key.trim());
		const model = await vscode.window.showQuickPick(CLAUDE_MODELS.map(m => ({ id: m.id, label: m.label, description: m.id, detail: isSpanish ? m.es : m.en })), { placeHolder: t('setup.pickModel') });
		if (model) {
			await config.update('anthropic.model', model.id, vscode.ConfigurationTarget.Global);
		}
	} else if (provider === 'claudeCode') {
		if (!findClaudeCode()) {
			const install = 'claude.com/claude-code';
			const choice = await vscode.window.showErrorMessage(t('setup.claudeCodeMissing'), install);
			if (choice === install) {
				await vscode.env.openExternal(vscode.Uri.parse('https://claude.com/claude-code'));
			}
			return false;
		}
	} else if (provider === 'gemini') {
		const key = await vscode.window.showInputBox({ prompt: t('setup.geminiKey'), password: true, ignoreFocusOut: true, placeHolder: 'AIza...' });
		if (!key?.trim()) {
			return false;
		}
		await context.secrets.store('pixie.ai.geminiKey', key.trim());

		// Offer the Gemini models this key can use; fall back to typing a name
		/** @type {string[]} */
		let models = [];
		try {
			const response = await fetch(`${GEMINI_BASE_URL}/models`, { headers: { authorization: `Bearer ${key.trim()}` } });
			if (response.ok) {
				const data = await response.json();
				models = (data.data ?? []).map((/** @type {any} */ m) => String(m.id).replace(/^models\//, '')).filter((/** @type {string} */ id) => /gemini/i.test(id) && !/embedding|image|tts|audio|live/i.test(id)).sort().reverse();
			}
		} catch { /* offline or blocked: ask for the name */ }

		const current = String(config.get('gemini.model') || '');
		let model;
		if (models.length) {
			const picked = await vscode.window.showQuickPick(models.map(id => ({ label: id, picked: id === current })), { placeHolder: t('setup.pickGeminiModel') });
			model = picked?.label;
		} else {
			model = await vscode.window.showInputBox({ prompt: t('setup.pickGeminiModel'), value: current, ignoreFocusOut: true });
		}
		if (!model?.trim()) {
			return false;
		}
		await config.update('gemini.model', model.trim(), vscode.ConfigurationTarget.Global);
	} else if (provider === 'openai') {
		const baseUrl = await vscode.window.showInputBox({ prompt: t('setup.openaiBaseUrl'), value: String(config.get('openai.baseUrl') || 'https://api.openai.com/v1'), ignoreFocusOut: true });
		if (baseUrl === undefined) {
			return false;
		}
		const key = await vscode.window.showInputBox({ prompt: t('setup.openaiKey'), password: true, ignoreFocusOut: true });
		if (key === undefined) {
			return false;
		}
		const model = await vscode.window.showInputBox({ prompt: t('setup.openaiModel'), value: String(config.get('openai.model') || ''), ignoreFocusOut: true });
		if (!model?.trim()) {
			return false;
		}
		await config.update('openai.baseUrl', baseUrl.trim(), vscode.ConfigurationTarget.Global);
		await config.update('openai.model', model.trim(), vscode.ConfigurationTarget.Global);
		if (key.trim()) {
			await context.secrets.store('pixie.ai.openaiKey', key.trim());
		} else {
			await context.secrets.delete('pixie.ai.openaiKey');
		}
	} else {
		return false;
	}

	await config.update('provider', provider, vscode.ConfigurationTarget.Global);
	vscode.window.showInformationMessage(t('setup.saved', PROVIDER_LABELS[/** @type {keyof typeof PROVIDER_LABELS} */(provider)]));
	return true;
}

/** @param {vscode.ExtensionContext} context */
function activate(context) {
	const provider = new ChatViewProvider(context);

	context.subscriptions.push(
		vscode.window.registerWebviewViewProvider(VIEW_ID, provider, { webviewOptions: { retainContextWhenHidden: true } }),
		vscode.workspace.registerTextDocumentContentProvider('pixie-proposed', proposedContent),

		vscode.commands.registerCommand('pixie.ai.openChat', () => provider.show()),
		vscode.commands.registerCommand('pixie.ai.titleButton', () => provider.openTab()),
		vscode.commands.registerCommand('pixie.ai.openInTab', () => provider.openTab()),
		vscode.commands.registerCommand('pixie.ai.openInSideBar', () => vscode.commands.executeCommand(`${VIEW_ID}.focus`)),
		vscode.commands.registerCommand('pixie.ai.newChat', () => provider.newChat()),
		vscode.commands.registerCommand('pixie.ai.connect', async (/** @type {string | undefined} */ id) => {
			if (await connect(context, typeof id === 'string' ? id : undefined)) {
				provider.post({ type: 'state', ...provider.state() });
			}
		}),
		vscode.commands.registerCommand('pixie.ai.permissions', () => choosePermissions()),
		vscode.commands.registerCommand('pixie.ai.settings', () => vscode.commands.executeCommand('workbench.action.openSettings', 'pixie.ai')),
		vscode.commands.registerCommand('pixie.ai.removeKeys', async () => {
			await context.secrets.delete('pixie.ai.anthropicKey');
			await context.secrets.delete('pixie.ai.openaiKey');
			await context.secrets.delete('pixie.ai.geminiKey');
			vscode.window.showInformationMessage(t('setup.removeKeys'));
		}),
		vscode.commands.registerCommand('pixie.ai.explain', () => provider.ask(t('action.explain'))),
		vscode.commands.registerCommand('pixie.ai.improve', () => provider.ask(t('action.improve'))),
		vscode.commands.registerCommand('pixie.ai.findBugs', () => provider.ask(t('action.findBugs'))),
		vscode.commands.registerCommand('pixie.ai.writeTests', () => provider.ask(t('action.writeTests'))),

		vscode.workspace.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration('pixie.ai.provider')) {
				provider.session.reset();
				provider.post({ type: 'state', ...provider.state() });
			}
		})
	);
}

function deactivate() { }

/**
 * What Pixie may do without asking. Claude Code has its own permission modes; the
 * other providers use Pixie's approvals (autoApproveEdits / autoApproveCommands).
 */
async function choosePermissions() {
	const config = vscode.workspace.getConfiguration('pixie.ai');
	const provider = String(config.get('provider') || '');
	const current = ` $(check) ${t('perm.current')}`;

	if (provider === 'claudeCode') {
		const mode = String(config.get('claudeCode.permissionMode') || 'acceptEdits');
		const modes = /** @type {const} */ (['acceptEdits', 'auto', 'plan', 'manual', 'bypassPermissions']);
		const picked = await vscode.window.showQuickPick(modes.map(id => ({
			id,
			label: (id === 'bypassPermissions' ? '$(warning) ' : '') + t(`perm.cc.${id}`) + (id === mode ? current : ''),
			detail: t(`perm.cc.${id}Detail`)
		})), { placeHolder: `${t('perm.title')} (Claude Code)` });
		if (!picked || picked.id === mode) { return; }
		if (picked.id === 'bypassPermissions' && await vscode.window.showWarningMessage(t('perm.confirm'), { modal: true }, t('perm.confirmButton')) !== t('perm.confirmButton')) {
			return;
		}
		await config.update('claudeCode.permissionMode', picked.id, vscode.ConfigurationTarget.Global);
		vscode.window.setStatusBarMessage(t('perm.saved', t(`perm.cc.${picked.id}`)), 4000);
		return;
	}

	const edits = config.get('autoApproveEdits') === true;
	const commands = config.get('autoApproveCommands') === true;
	const level = commands ? 'all' : edits ? 'edits' : 'ask';
	const levels = /** @type {const} */ (['ask', 'edits', 'all']);
	const picked = await vscode.window.showQuickPick(levels.map(id => ({
		id,
		label: (id === 'all' ? '$(warning) ' : '') + t(`perm.${id}`) + (id === level ? current : ''),
		detail: t(`perm.${id}Detail`)
	})), { placeHolder: t('perm.title') });
	if (!picked || picked.id === level) { return; }
	if (picked.id === 'all' && await vscode.window.showWarningMessage(t('perm.confirm'), { modal: true }, t('perm.confirmButton')) !== t('perm.confirmButton')) {
		return;
	}
	await config.update('autoApproveEdits', picked.id !== 'ask', vscode.ConfigurationTarget.Global);
	await config.update('autoApproveCommands', picked.id === 'all', vscode.ConfigurationTarget.Global);
	vscode.window.setStatusBarMessage(t('perm.saved', t(`perm.${picked.id}`)), 4000);
}

module.exports = { activate, deactivate };
