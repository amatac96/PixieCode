/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Pixie API: an API client in the side bar, in the spirit of Bruno. Requests are plain
// files in the project (`api/**/*.request.json`), so they live in git with the code.
// Environments (`api/environments/*.env.json`) hold variables used as {{name}}.

const vscode = require('vscode');
const crypto = require('crypto');
const { t, webviewStrings, isSpanish } = require('./i18n');

const VIEW_ID = 'pixie.api.requests';
const EDITOR_ID = 'pixie.api.request';
const ENV_STATE = 'pixie.api.environment';
const REQUEST_SUFFIX = '.request.json';
const ENV_SUFFIX = '.env.json';

/**
 * @typedef {{ key: string, value: string, enabled?: boolean }} Pair
 * @typedef {{
 *   name?: string, method: string, url: string, params: Pair[], headers: Pair[],
 *   body: { type: 'none' | 'json' | 'text' | 'form', content?: string, form?: Pair[] },
 *   auth: { type: 'none' | 'bearer' | 'basic', token?: string, username?: string, password?: string }
 * }} ApiRequest
 */

/** @param {string} name @returns {ApiRequest} */
function newRequest(name) {
	return {
		name, method: 'GET', url: '{{baseUrl}}/',
		params: [], headers: [{ key: 'Accept', value: 'application/json', enabled: true }],
		body: { type: 'none', content: '' }, auth: { type: 'none' }
	};
}

function apiFolder() {
	const folder = vscode.workspace.workspaceFolders?.[0];
	if (!folder) {
		return undefined;
	}
	const name = String(vscode.workspace.getConfiguration('pixie.api').get('folder') || 'api');
	return vscode.Uri.joinPath(folder.uri, name);
}

/** @param {string} name */
function validName(name) {
	return /^[\p{L}\p{N} _.-]+$/u.test(name.trim()) && !name.includes('..') ? undefined : t('invalidName');
}

/** @param {vscode.Uri} uri */
async function exists(uri) {
	try {
		await vscode.workspace.fs.stat(uri);
		return true;
	} catch {
		return false;
	}
}

/** @param {vscode.Uri} uri @param {unknown} data */
async function writeJson(uri, data) {
	await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n'));
}

/** @param {vscode.Uri} uri */
async function readJson(uri) {
	return JSON.parse(new TextDecoder().decode(await vscode.workspace.fs.readFile(uri)));
}

// {{{ environments

class Environments {
	/** @param {vscode.ExtensionContext} context */
	constructor(context) {
		this.context = context;
		this.status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
		this.status.command = 'pixie.api.selectEnvironment';
		this.status.tooltip = t('environment.statusTooltip');
		/** @type {vscode.EventEmitter<void>} */
		this._onDidChange = new vscode.EventEmitter();
		this.onDidChange = this._onDidChange.event;
		context.subscriptions.push(this.status);
	}

	get active() {
		return this.context.workspaceState.get(ENV_STATE, '');
	}

	async setActive(/** @type {string} */ name) {
		await this.context.workspaceState.update(ENV_STATE, name);
		this.updateStatus();
		this._onDidChange.fire();
	}

	async list() {
		const root = apiFolder();
		if (!root) {
			return [];
		}
		try {
			const entries = await vscode.workspace.fs.readDirectory(vscode.Uri.joinPath(root, 'environments'));
			return entries.filter(([name, type]) => type === vscode.FileType.File && name.endsWith(ENV_SUFFIX)).map(([name]) => name.slice(0, -ENV_SUFFIX.length)).sort();
		} catch {
			return [];
		}
	}

	/** @returns {Promise<Record<string, string>>} */
	async variables() {
		const root = apiFolder();
		if (!root || !this.active) {
			return {};
		}
		try {
			const data = await readJson(vscode.Uri.joinPath(root, 'environments', this.active + ENV_SUFFIX));
			const variables = data?.variables && typeof data.variables === 'object' ? data.variables : {};
			return Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, String(value)]));
		} catch {
			return {};
		}
	}

	async updateStatus() {
		const show = (await this.list()).length > 0;
		this.status.text = `$(globe) ${t('environment.status', this.active || t('environment.none'))}`;
		show ? this.status.show() : this.status.hide();
	}
}

// }}}

// {{{ tree of requests

/** @typedef {{ kind: 'folder' | 'request' | 'environments' | 'environment', uri: vscode.Uri, name: string, method?: string }} Node */

class RequestsTree {
	/** @param {Environments} environments */
	constructor(environments) {
		this.environments = environments;
		/** @type {vscode.EventEmitter<Node | undefined>} */
		this._onDidChange = new vscode.EventEmitter();
		this.onDidChangeTreeData = this._onDidChange.event;
	}

	refresh() {
		this._onDidChange.fire(undefined);
	}

	/** @param {Node} node */
	getTreeItem(node) {
		if (node.kind === 'request') {
			const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.None);
			item.description = node.method;
			item.iconPath = new vscode.ThemeIcon('arrow-swap');
			item.contextValue = 'request';
			item.resourceUri = node.uri;
			item.command = { command: 'vscode.openWith', title: '', arguments: [node.uri, EDITOR_ID] };
			return item;
		}
		if (node.kind === 'environment') {
			const active = node.name === this.environments.active;
			const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.None);
			item.iconPath = new vscode.ThemeIcon(active ? 'pass-filled' : 'circle-large-outline');
			item.description = active ? '✓' : undefined;
			item.contextValue = 'environment';
			item.command = { command: 'vscode.open', title: '', arguments: [node.uri] };
			return item;
		}
		const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.Collapsed);
		item.iconPath = new vscode.ThemeIcon(node.kind === 'environments' ? 'globe' : 'folder');
		item.contextValue = node.kind;
		return item;
	}

	/** @param {Node} [node] @returns {Promise<Node[]>} */
	async getChildren(node) {
		const root = apiFolder();
		if (!root) {
			return [];
		}

		if (node?.kind === 'environments') {
			return (await this.environments.list()).map(name => ({ kind: 'environment', name, uri: vscode.Uri.joinPath(root, 'environments', name + ENV_SUFFIX) }));
		}

		const dir = node ? node.uri : root;
		let entries;
		try {
			entries = await vscode.workspace.fs.readDirectory(dir);
		} catch {
			return [];
		}

		/** @type {Node[]} */
		const result = [];
		if (!node && entries.some(([name, type]) => name === 'environments' && type === vscode.FileType.Directory)) {
			result.push({ kind: 'environments', name: t('tree.environments'), uri: vscode.Uri.joinPath(root, 'environments') });
		}
		for (const [name, type] of entries.sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]))) {
			const uri = vscode.Uri.joinPath(dir, name);
			if (type === vscode.FileType.Directory && !(name === 'environments' && !node)) {
				result.push({ kind: 'folder', name, uri });
			} else if (type === vscode.FileType.File && name.endsWith(REQUEST_SUFFIX)) {
				let method = 'GET';
				try {
					method = String((await readJson(uri)).method || 'GET').toUpperCase();
				} catch { /* shown as GET */ }
				result.push({ kind: 'request', name: name.slice(0, -REQUEST_SUFFIX.length), uri, method });
			}
		}
		return result;
	}
}

// }}}

// {{{ sending

/**
 * Sends a request and returns what the editor shows.
 * @param {ApiRequest} request @param {Record<string, string>} variables @param {AbortSignal} signal
 */
async function send(request, variables, signal) {
	const fill = (/** @type {string | undefined} */ text) => String(text ?? '').replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (match, name) => name in variables ? variables[name] : match);
	const enabled = (/** @type {Pair[] | undefined} */ pairs) => (pairs ?? []).filter(p => p.enabled !== false && p.key?.trim());

	let url = fill(request.url).trim();
	if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
		url = `http://${url}`;
	}
	const target = new URL(url);
	for (const param of enabled(request.params)) {
		target.searchParams.append(fill(param.key), fill(param.value));
	}

	const headers = new Headers();
	for (const header of enabled(request.headers)) {
		headers.append(fill(header.key), fill(header.value));
	}
	if (!headers.has('user-agent')) {
		headers.set('User-Agent', 'PixieCode-API/0.1');
	}
	if (request.auth?.type === 'bearer' && request.auth.token) {
		headers.set('Authorization', `Bearer ${fill(request.auth.token)}`);
	} else if (request.auth?.type === 'basic') {
		headers.set('Authorization', `Basic ${Buffer.from(`${fill(request.auth.username)}:${fill(request.auth.password)}`).toString('base64')}`);
	}

	/** @type {string | undefined} */
	let body;
	const method = (request.method || 'GET').toUpperCase();
	if (method !== 'GET' && method !== 'HEAD') {
		if (request.body?.type === 'json') {
			body = fill(request.body.content);
			if (!headers.has('content-type')) { headers.set('Content-Type', 'application/json'); }
		} else if (request.body?.type === 'text') {
			body = fill(request.body.content);
			if (!headers.has('content-type')) { headers.set('Content-Type', 'text/plain'); }
		} else if (request.body?.type === 'form') {
			body = new URLSearchParams(enabled(request.body.form).map(p => [fill(p.key), fill(p.value)])).toString();
			if (!headers.has('content-type')) { headers.set('Content-Type', 'application/x-www-form-urlencoded'); }
		}
	}

	const started = performance.now();
	const response = await fetch(target, { method, headers, body, signal, redirect: 'follow' });
	const buffer = Buffer.from(await response.arrayBuffer());
	const time = Math.round(performance.now() - started);

	const contentType = response.headers.get('content-type') || '';
	let text = buffer.toString('utf8');
	let language = 'text';
	if (/json/i.test(contentType) || /^\s*[[{]/.test(text)) {
		try {
			text = JSON.stringify(JSON.parse(text), null, 2);
			language = 'json';
		} catch { /* not JSON after all */ }
	} else if (/html|xml/i.test(contentType)) {
		language = 'html';
	}

	return {
		status: response.status,
		statusText: response.statusText,
		time,
		size: buffer.length,
		url: target.toString(),
		headers: [...response.headers.entries()],
		body: text.length > 2_000_000 ? text.slice(0, 2_000_000) + '\n…' : text,
		language
	};
}

// }}}

// {{{ request editor

class RequestEditor {
	/** @param {vscode.ExtensionContext} context @param {Environments} environments */
	constructor(context, environments) {
		this.context = context;
		this.environments = environments;
	}

	/** @param {vscode.TextDocument} document @param {vscode.WebviewPanel} panel */
	async resolveCustomTextEditor(document, panel) {
		const media = vscode.Uri.joinPath(this.context.extensionUri, 'media');
		panel.webview.options = { enableScripts: true, localResourceRoots: [media] };
		panel.webview.html = this.html(panel.webview, media);

		/** @type {AbortController | undefined} */
		let inflight;
		let lastText = '';

		const post = (/** @type {any} */ message) => panel.webview.postMessage(message);
		const load = () => {
			const text = document.getText();
			if (text === lastText) {
				return;
			}
			lastText = text;
			try {
				post({ type: 'load', request: { ...newRequest(''), ...JSON.parse(text || '{}') } });
			} catch {
				post({ type: 'invalid' });
			}
		};
		const environment = () => post({ type: 'environment', name: this.environments.active });

		const disposables = [
			vscode.workspace.onDidChangeTextDocument(e => { if (e.document.uri.toString() === document.uri.toString()) { load(); } }),
			this.environments.onDidChange(environment),
			panel.webview.onDidReceiveMessage(async message => {
				switch (message.type) {
					case 'ready':
						lastText = '';
						load();
						environment();
						break;
					case 'update': {
						const text = JSON.stringify(message.request, null, 2) + '\n';
						if (text === document.getText()) { break; }
						lastText = text;
						const edit = new vscode.WorkspaceEdit();
						edit.replace(document.uri, new vscode.Range(0, 0, document.lineCount, 0), text);
						await vscode.workspace.applyEdit(edit);
						// Saved right away, like Bruno: the request file is always up to date
						await document.save();
						break;
					}
					case 'send': {
						if (!vscode.workspace.isTrusted) {
							post({ type: 'error', text: t('error.untrusted') });
							break;
						}
						inflight?.abort();
						const controller = inflight = new AbortController();
						const seconds = Number(vscode.workspace.getConfiguration('pixie.api').get('timeoutSeconds')) || 60;
						const timer = setTimeout(() => controller.abort(new Error(t('error.timeout', seconds))), seconds * 1000);
						try {
							const result = await send(message.request, await this.environments.variables(), controller.signal);
							post({ type: 'response', response: result });
						} catch (error) {
							const reason = controller.signal.reason instanceof Error ? controller.signal.reason.message : error instanceof Error ? (error.cause instanceof Error ? `${error.message}: ${error.cause.message}` : error.message) : String(error);
							post({ type: 'error', text: t('error.send', reason) });
						} finally {
							clearTimeout(timer);
							if (inflight === controller) { inflight = undefined; }
						}
						break;
					}
					case 'cancel':
						inflight?.abort(new Error(t('editor.cancel')));
						break;
					case 'copy':
						await vscode.env.clipboard.writeText(String(message.text ?? ''));
						break;
					case 'selectEnvironment':
						await vscode.commands.executeCommand('pixie.api.selectEnvironment');
						break;
				}
			})
		];
		panel.onDidDispose(() => { inflight?.abort(); disposables.forEach(d => d.dispose()); });
	}

	/** @param {vscode.Webview} webview @param {vscode.Uri} media */
	html(webview, media) {
		const nonce = crypto.randomBytes(16).toString('base64');
		const script = webview.asWebviewUri(vscode.Uri.joinPath(media, 'request.js'));
		const style = webview.asWebviewUri(vscode.Uri.joinPath(media, 'request.css'));
		const strings = JSON.stringify(webviewStrings()).replace(/</g, '\\u003c');
		return `<!DOCTYPE html>
<html lang="${isSpanish ? 'es' : 'en'}">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="stylesheet" href="${style}">
<title>Pixie API</title>
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}">window.PIXIE_API = { strings: ${strings} };</script>
<script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
	}
}

// }}}

/** @param {vscode.ExtensionContext} context */
function activate(context) {
	const environments = new Environments(context);
	const tree = new RequestsTree(environments);
	const view = vscode.window.createTreeView(VIEW_ID, { treeDataProvider: tree, showCollapseAll: true });

	const watcher = vscode.workspace.createFileSystemWatcher('**/*.{request,env}.json');
	const changed = () => { tree.refresh(); environments.updateStatus(); };
	watcher.onDidCreate(changed); watcher.onDidDelete(changed); watcher.onDidChange(changed);
	environments.onDidChange(() => tree.refresh());
	environments.updateStatus();

	/** @param {string} id @param {(...args: any[]) => any} handler */
	const command = (id, handler) => context.subscriptions.push(vscode.commands.registerCommand(id, handler));

	/** @param {Node | undefined} node */
	const targetDir = node => {
		const root = apiFolder();
		if (!root) {
			vscode.window.showWarningMessage(t('error.noWorkspace'));
			return undefined;
		}
		return node?.kind === 'folder' ? node.uri : root;
	};

	command('pixie.api.newRequest', async (/** @type {Node | undefined} */ node) => {
		const dir = targetDir(node);
		if (!dir) { return; }
		const name = await vscode.window.showInputBox({ prompt: t('request.name'), placeHolder: t('request.namePlaceholder'), validateInput: validName });
		if (!name) { return; }
		const uri = vscode.Uri.joinPath(dir, name.trim() + REQUEST_SUFFIX);
		if (await exists(uri)) {
			vscode.window.showErrorMessage(t('error.exists'));
			return;
		}
		await vscode.workspace.fs.createDirectory(dir);
		await writeJson(uri, newRequest(name.trim()));
		tree.refresh();
		await vscode.commands.executeCommand('vscode.openWith', uri, EDITOR_ID);
	});

	command('pixie.api.newFolder', async (/** @type {Node | undefined} */ node) => {
		const dir = targetDir(node);
		if (!dir) { return; }
		const name = await vscode.window.showInputBox({ prompt: t('folder.name'), validateInput: validName });
		if (!name) { return; }
		await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(dir, name.trim()));
		tree.refresh();
	});

	command('pixie.api.newEnvironment', async () => {
		const root = targetDir(undefined);
		if (!root) { return; }
		const name = await vscode.window.showInputBox({ prompt: t('environment.name'), placeHolder: t('environment.namePlaceholder'), validateInput: validName });
		if (!name) { return; }
		const uri = vscode.Uri.joinPath(root, 'environments', name.trim() + ENV_SUFFIX);
		if (await exists(uri)) {
			vscode.window.showErrorMessage(t('error.exists'));
			return;
		}
		await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(root, 'environments'));
		await writeJson(uri, { name: name.trim(), variables: { baseUrl: 'http://localhost:3000' } });
		if (!environments.active) {
			await environments.setActive(name.trim());
		}
		tree.refresh();
		await environments.updateStatus();
		await vscode.window.showTextDocument(uri);
	});

	command('pixie.api.selectEnvironment', async (/** @type {Node | undefined} */ node) => {
		if (node?.kind === 'environment') {
			await environments.setActive(node.name);
			return;
		}
		const names = await environments.list();
		const picked = await vscode.window.showQuickPick(
			[{ label: t('environment.none'), name: '' }, ...names.map(name => ({ label: name, name, description: name === environments.active ? '✓' : undefined }))],
			{ placeHolder: t('environment.pick') });
		if (picked) {
			await environments.setActive(picked.name);
		}
	});

	command('pixie.api.delete', async (/** @type {Node} */ node) => {
		if (!node?.uri) { return; }
		const remove = t('delete');
		if (await vscode.window.showWarningMessage(t('deleteConfirm', node.name), { modal: true }, remove) === remove) {
			await vscode.workspace.fs.delete(node.uri, { recursive: true, useTrash: true });
			tree.refresh();
		}
	});

	command('pixie.api.refresh', () => { tree.refresh(); environments.updateStatus(); });
	command('pixie.api.openAsText', (/** @type {Node} */ node) => node?.uri && vscode.commands.executeCommand('vscode.openWith', node.uri, 'default'));

	context.subscriptions.push(
		view, watcher,
		vscode.window.registerCustomEditorProvider(EDITOR_ID, new RequestEditor(context, environments), { webviewOptions: { retainContextWhenHidden: true } }),
		vscode.workspace.onDidChangeWorkspaceFolders(changed),
		vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('pixie.api.folder')) { changed(); } })
	);
}

function deactivate() { }

module.exports = { activate, deactivate };
