/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Pixie Servers: a list of your servers in the side bar. Connect in a terminal with one
// click, browse a server's folders, open and edit remote files (saving uploads them),
// and move files between this computer and the server.

const vscode = require('vscode');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ssh = require('./ssh');
const keys = require('./keys');
const { t } = require('./i18n');

/** @typedef {import('./ssh').Host} Host */

const HOSTS_KEY = 'pixie.servers.hosts';
const VIEW_ID = 'pixie.servers.list';

// {{{ host storage

/** @param {vscode.ExtensionContext} context @returns {Host[]} */
function getHosts(context) {
	return context.globalState.get(HOSTS_KEY, []);
}

/** @param {vscode.ExtensionContext} context @param {Host[]} hosts */
async function setHosts(context, hosts) {
	await context.globalState.update(HOSTS_KEY, hosts);
}

// }}}

// {{{ tree

/**
 * @typedef {{ kind: 'group', name: string }
 *   | { kind: 'host', host: Host }
 *   | { kind: 'dir' | 'file', host: Host, path: string, name: string }
 *   | { kind: 'info', label: string, command?: vscode.Command, icon?: string }} Node
 */

class ServersTree {
	/** @param {vscode.ExtensionContext} context */
	constructor(context) {
		this.context = context;
		/** @type {vscode.EventEmitter<Node | undefined>} */
		this._onDidChange = new vscode.EventEmitter();
		this.onDidChangeTreeData = this._onDidChange.event;
		/** @type {Map<string, string>} host id -> home directory */
		this.homes = new Map();
	}

	/** @param {Node} [node] */
	refresh(node) {
		this._onDidChange.fire(node);
	}

	/** @param {Node} node @returns {vscode.TreeItem} */
	getTreeItem(node) {
		switch (node.kind) {
			case 'group': {
				const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.Expanded);
				item.iconPath = new vscode.ThemeIcon('folder-library');
				item.contextValue = 'group';
				return item;
			}
			case 'host': {
				const item = new vscode.TreeItem(node.host.label, vscode.TreeItemCollapsibleState.Collapsed);
				item.description = `${ssh.target(node.host)}${node.host.port && node.host.port !== 22 ? `:${node.host.port}` : ''}`;
				item.tooltip = `${node.host.label}\n${item.description}\n${node.host.auth === 'key' ? t('host.add.authKey') : t('host.add.authPassword')}`;
				item.iconPath = new vscode.ThemeIcon(node.host.auth === 'key' ? 'server-environment' : 'server');
				item.contextValue = node.host.auth === 'key' ? 'host.key' : 'host.password';
				item.id = `host:${node.host.id}`;
				return item;
			}
			case 'dir': {
				const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.Collapsed);
				item.iconPath = vscode.ThemeIcon.Folder;
				item.resourceUri = vscode.Uri.from({ scheme: 'pixie-server', path: '/' + node.name });
				item.contextValue = 'remoteDir';
				item.tooltip = node.path;
				item.id = `dir:${node.host.id}:${node.path}`;
				return item;
			}
			case 'file': {
				const item = new vscode.TreeItem(node.name, vscode.TreeItemCollapsibleState.None);
				item.iconPath = vscode.ThemeIcon.File;
				item.resourceUri = vscode.Uri.from({ scheme: 'pixie-server', path: '/' + node.name });
				item.contextValue = 'remoteFile';
				item.tooltip = node.path;
				item.id = `file:${node.host.id}:${node.path}`;
				item.command = { command: 'pixie.servers.openFile', title: '', arguments: [node] };
				return item;
			}
			case 'info': {
				const item = new vscode.TreeItem(node.label, vscode.TreeItemCollapsibleState.None);
				item.command = node.command;
				item.iconPath = node.icon ? new vscode.ThemeIcon(node.icon) : undefined;
				return item;
			}
		}
	}

	/** @param {Node} [node] @returns {Promise<Node[]>} */
	async getChildren(node) {
		const hosts = getHosts(this.context);

		if (!node) {
			if (!hosts.length) {
				return [];
			}
			const groups = [...new Set(hosts.map(h => h.group || ''))].filter(Boolean).sort();
			const ungrouped = hosts.filter(h => !h.group).sort((a, b) => a.label.localeCompare(b.label));
			return [
				...groups.map(name => /** @type {Node} */({ kind: 'group', name })),
				...ungrouped.map(host => /** @type {Node} */({ kind: 'host', host }))
			];
		}

		if (node.kind === 'group') {
			return hosts.filter(h => h.group === node.name).sort((a, b) => a.label.localeCompare(b.label)).map(host => ({ kind: 'host', host }));
		}

		if (node.kind === 'host') {
			const setupKey = /** @param {string} label */ label => /** @type {Node[]} */([{ kind: 'info', label, icon: 'key', command: { command: 'pixie.servers.setupKey', title: '', arguments: [{ kind: 'host', host: node.host }] } }]);
			let host = node.host;
			if (host.auth !== 'key') {
				// The key may already work (installed by hand, or the setup finished
				// without the "Done" click): then switch the server to key login
				const keyHost = /** @type {Host} */ ({ ...host, auth: 'key' });
				try {
					await ssh.run(keyHost, 'true');
				} catch {
					return setupKey(t('tree.setupKey'));
				}
				await setHosts(this.context, getHosts(this.context).map(h => h.id === host.id ? keyHost : h));
				host = keyHost;
				setTimeout(() => this.refresh(), 0); // redraw the server with its key icon
			}
			try {
				const start = host.remoteDir || this.homes.get(host.id) || await ssh.home(host);
				this.homes.set(host.id, start);
				return await this.listDir(host, start);
			} catch (error) {
				// The key stopped working (removed from the server, new key...): set it up again
				if (/permission denied/i.test(errorText(error))) {
					return setupKey(t('tree.keyFailed'));
				}
				return [{ kind: 'info', label: t('tree.error', errorText(error)), icon: 'error' }];
			}
		}

		if (node.kind === 'dir') {
			try {
				return await this.listDir(node.host, node.path);
			} catch (error) {
				return [{ kind: 'info', label: t('tree.error', errorText(error)), icon: 'error' }];
			}
		}

		return [];
	}

	/** @param {Host} host @param {string} dir @returns {Promise<Node[]>} */
	async listDir(host, dir) {
		const entries = await ssh.list(host, dir);
		if (!entries.length) {
			return [{ kind: 'info', label: t('tree.emptyDir') }];
		}
		return entries.map(entry => ({ kind: entry.isDir ? 'dir' : 'file', host, path: ssh.remoteJoin(dir, entry.name), name: entry.name }));
	}
}

/** @param {unknown} error */
function errorText(error) {
	const text = error instanceof Error ? error.message : String(error);
	return text.split('\n').filter(Boolean).pop() ?? text;
}

// }}}

// {{{ adding and editing servers

/**
 * Asks for a server's details. Returns undefined when cancelled.
 * @param {Partial<Host>} [existing]
 * @returns {Promise<Host | undefined>}
 */
async function askHost(existing = {}) {
	const required = (/** @type {string} */ value) => value.trim() ? undefined : t('host.required');

	const host = await vscode.window.showInputBox({ prompt: t('host.add.host'), placeHolder: t('host.add.hostPlaceholder'), value: existing.host, ignoreFocusOut: true, validateInput: required });
	if (host === undefined) { return undefined; }

	const user = await vscode.window.showInputBox({ prompt: t('host.add.user'), value: existing.user ?? 'root', ignoreFocusOut: true, validateInput: required });
	if (user === undefined) { return undefined; }

	const port = await vscode.window.showInputBox({
		prompt: t('host.add.port'), value: String(existing.port ?? 22), ignoreFocusOut: true,
		validateInput: value => { const n = Number(value); return Number.isInteger(n) && n > 0 && n < 65536 ? undefined : t('host.invalidPort'); }
	});
	if (port === undefined) { return undefined; }

	const label = await vscode.window.showInputBox({ prompt: t('host.add.label'), placeHolder: t('host.add.labelPlaceholder'), value: existing.label ?? host.trim(), ignoreFocusOut: true, validateInput: required });
	if (label === undefined) { return undefined; }

	const auth = await vscode.window.showQuickPick([
		{ id: 'key', label: t('host.add.authKey'), detail: t('host.add.authKeyDetail') },
		{ id: 'password', label: t('host.add.authPassword'), detail: t('host.add.authPasswordDetail') }
	], { placeHolder: t('host.add.auth'), ignoreFocusOut: true });
	if (!auth) { return undefined; }

	let identityFile = existing.identityFile ?? '';
	if (auth.id === 'key') {
		const value = await vscode.window.showInputBox({ prompt: t('host.add.identity'), value: identityFile, placeHolder: path.join(os.homedir(), '.ssh', 'id_ed25519'), ignoreFocusOut: true });
		if (value === undefined) { return undefined; }
		identityFile = value.trim();
	}

	const remoteDir = await vscode.window.showInputBox({ prompt: t('host.add.remoteDir'), value: existing.remoteDir ?? '', placeHolder: '/var/www', ignoreFocusOut: true });
	if (remoteDir === undefined) { return undefined; }

	const group = await vscode.window.showInputBox({ prompt: t('host.add.group'), value: existing.group ?? '', ignoreFocusOut: true });
	if (group === undefined) { return undefined; }

	return {
		id: existing.id ?? crypto.randomUUID(),
		label: label.trim(), host: host.trim(), user: user.trim(), port: Number(port),
		auth: /** @type {'key' | 'password'} */ (auth.id), identityFile: identityFile || undefined,
		remoteDir: remoteDir.trim() || undefined, group: group.trim() || undefined,
		pixieKey: existing.pixieKey && identityFile === existing.pixieKey ? existing.pixieKey : undefined
	};
}

/** @param {vscode.ExtensionContext} context @param {Node | undefined} node @returns {Promise<Host | undefined>} */
async function hostFrom(context, node) {
	if (node && 'host' in node && node.host) {
		return getHosts(context).find(h => h.id === node.host.id) ?? node.host;
	}
	const hosts = getHosts(context);
	if (!hosts.length) {
		vscode.window.showInformationMessage(t('host.none'));
		return undefined;
	}
	const picked = await vscode.window.showQuickPick(hosts.map(host => ({ label: host.label, description: ssh.target(host), host })), { placeHolder: t('host.pick') });
	return picked?.host;
}

// }}}

// {{{ terminals and transfers

/** @param {Host} host */
function connect(host) {
	const terminal = vscode.window.createTerminal({
		name: host.label,
		shellPath: 'ssh',
		shellArgs: ssh.sshArgs(host),
		iconPath: new vscode.ThemeIcon('server')
	});
	terminal.show();
}

/**
 * Runs a transfer. Key login: in the background with progress. Password: in a terminal.
 * @param {Host} host @param {string} from @param {string} to @param {boolean} recursive @param {string} label @param {'up' | 'down'} direction
 */
async function transfer(host, from, to, recursive, label, direction) {
	if (host.auth !== 'key') {
		const terminal = vscode.window.createTerminal({
			name: t('transfer.terminal', host.label),
			shellPath: 'scp',
			shellArgs: ssh.scpArgs(host, from, to, { recursive }),
			iconPath: new vscode.ThemeIcon(direction === 'up' ? 'cloud-upload' : 'cloud-download')
		});
		terminal.show();
		vscode.window.showInformationMessage(t('transfer.password', host.label));
		return false;
	}

	try {
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: t(direction === 'up' ? 'transfer.uploading' : 'transfer.downloading', label)
		}, () => ssh.copy(host, from, to, recursive));
		return true;
	} catch (error) {
		vscode.window.showErrorMessage(t('transfer.failed', errorText(error)));
		return false;
	}
}

/** Remote files opened for editing: local temp path -> where it came from. */
/** @type {Map<string, { host: Host, remotePath: string }>} */
const openedRemoteFiles = new Map();

/** @param {Host} host @param {string} remotePath */
function tempPathFor(host, remotePath) {
	const safe = remotePath.split('/').filter(Boolean).map(part => part.replace(/[<>:"\\|?*]/g, '_'));
	return path.join(os.tmpdir(), 'pixie-servers', host.id, ...safe);
}

// }}}

/** @param {vscode.ExtensionContext} context */
function activate(context) {
	const tree = new ServersTree(context);
	const view = vscode.window.createTreeView(VIEW_ID, { treeDataProvider: tree, showCollapseAll: true });
	const updateEmpty = () => vscode.commands.executeCommand('setContext', 'pixie.servers.empty', getHosts(context).length === 0);
	updateEmpty();

	/** @param {string} id @param {(...args: any[]) => any} handler */
	const command = (id, handler) => context.subscriptions.push(vscode.commands.registerCommand(id, handler));

	command('pixie.servers.add', async () => {
		const host = await askHost();
		if (host) {
			await setHosts(context, [...getHosts(context), host]);
			updateEmpty();
			tree.refresh();
			vscode.window.showInformationMessage(t('host.added', host.label));
		}
	});

	command('pixie.servers.edit', async (/** @type {Node} */ node) => {
		const existing = await hostFrom(context, node);
		if (!existing) { return; }
		const host = await askHost(existing);
		if (host) {
			await setHosts(context, getHosts(context).map(h => h.id === host.id ? host : h));
			try {
				if (host.pixieKey) {
					keys.writeConfigBlock(host, host.pixieKey);
				} else if (existing.pixieKey) {
					keys.removeConfigBlock(existing);
				}
			} catch (error) {
				vscode.window.showWarningMessage(errorText(error));
			}
			tree.homes.delete(host.id);
			tree.refresh();
		}
	});

	command('pixie.servers.remove', async (/** @type {Node} */ node) => {
		const host = await hostFrom(context, node);
		if (!host) { return; }
		const others = getHosts(context).filter(h => h.id !== host.id);
		// the server's own key, made by Pixie Code and used by no other server in the list
		const ownKey = host.pixieKey && keys.isPixieKey(host.pixieKey) && !others.some(h => h.identityFile === host.pixieKey) ? host.pixieKey : undefined;

		const remove = t('host.remove');
		const removeAll = t('host.removeAll');
		const choice = ownKey
			? await vscode.window.showWarningMessage(t('host.removeConfirmKey', host.label), { modal: true, detail: t('host.removeKeyDetail', path.basename(ownKey)) }, removeAll, remove)
			: await vscode.window.showWarningMessage(t('host.removeConfirm', host.label), { modal: true }, remove);
		if (choice !== remove && choice !== removeAll) {
			return;
		}

		if (choice === removeAll && ownKey) {
			// first the key on the server (it still works now), then this computer's copy
			try {
				const publicKey = fs.readFileSync(`${ownKey}.pub`, 'utf8').trim();
				await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t('host.removingKey', host.label) },
					() => keys.removeFromServer(host, publicKey));
			} catch (error) {
				vscode.window.showWarningMessage(t('host.removeKeyFailed', host.label, errorText(error)));
			}
			keys.deleteKeyFiles(ownKey);
			keys.removeConfigBlock(host);
		}

		await setHosts(context, others);
		updateEmpty();
		tree.refresh();
		if (choice === removeAll && ownKey) {
			vscode.window.showInformationMessage(t('host.removedAll', host.label));
		}
	});

	command('pixie.servers.connect', async (/** @type {Node} */ node) => {
		const host = await hostFrom(context, node);
		if (host) {
			if (!await ssh.sshAvailable()) {
				vscode.window.showErrorMessage(t('error.ssh'));
				return;
			}
			connect(host);
		}
	});

	command('pixie.servers.refresh', (/** @type {Node | undefined} */ node) => tree.refresh(node && node.kind !== 'info' ? node : undefined));

	// Switch a password server to key login: create a key if needed, install it with the password once
	command('pixie.servers.setupKey', async (/** @type {Node} */ node) => {
		const host = await hostFrom(context, node);
		if (!host) { return; }

		// A key chosen by hand stays; otherwise the server gets its own key (keys.js), so
		// removing the server later can take it away without touching anything else
		const keyFile = host.identityFile && !keys.isPixieKey(host.identityFile) ? host.identityFile : (host.pixieKey || keys.keyPathFor(host));
		if (!fs.existsSync(`${keyFile}.pub`)) {
			await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: t('key.creating') }, () => keys.createKey(keyFile));
		}
		const publicKey = fs.readFileSync(`${keyFile}.pub`, 'utf8').trim();
		if (!/^ssh-[a-z0-9-]+ [A-Za-z0-9+/=]+/.test(publicKey)) {
			vscode.window.showErrorMessage(t('key.notInstalled'));
			return;
		}

		const install = `umask 077; mkdir -p ~/.ssh && touch ~/.ssh/authorized_keys && (grep -qxF ${ssh.shellQuote(publicKey)} ~/.ssh/authorized_keys || echo ${ssh.shellQuote(publicKey)} >> ~/.ssh/authorized_keys) && echo 'Pixie: key installed'`;
		const terminal = vscode.window.createTerminal({
			name: t('key.terminal', host.label),
			shellPath: 'ssh',
			shellArgs: [...ssh.sshArgs(host), install],
			iconPath: new vscode.ThemeIcon('key')
		});
		terminal.show();

		const ownKey = keys.isPixieKey(keyFile);
		const keyHost = /** @type {Host} */ ({ ...host, auth: 'key', identityFile: keyFile, pixieKey: ownKey ? keyFile : undefined });
		let finished = false;
		/** @param {boolean} warn say so when the key does not work yet */
		const check = async warn => {
			if (finished) { return; }
			try {
				await ssh.run(keyHost, 'true');
			} catch {
				if (warn) { vscode.window.showWarningMessage(t('key.notInstalled')); }
				return;
			}
			finished = true;
			closed.dispose();
			await setHosts(context, getHosts(context).map(h => h.id === host.id ? keyHost : h));
			if (ownKey) {
				try {
					keys.writeConfigBlock(keyHost, keyFile); // `ssh` in a terminal uses the key too
				} catch {
					// the key still works in Pixie Code
				}
			}
			tree.homes.delete(host.id);
			tree.refresh();
			vscode.window.showInformationMessage(t('key.installed', host.label));
		};

		// The terminal closes by itself once the key is installed: check then, no click needed
		const closed = vscode.window.onDidCloseTerminal(closedTerminal => {
			if (closedTerminal === terminal) {
				closed.dispose();
				check(closedTerminal.exitStatus?.code === 0);
			}
		});
		context.subscriptions.push(closed);

		const done = t('key.done');
		if (await vscode.window.showInformationMessage(t('key.info', host.label), done) === done) {
			await check(true);
		}
	});

	command('pixie.servers.openFile', async (/** @type {Node} */ node) => {
		if (node?.kind !== 'file') { return; }
		const local = tempPathFor(node.host, node.path);
		fs.mkdirSync(path.dirname(local), { recursive: true });
		if (await transfer(node.host, ssh.remoteSpec(node.host, node.path), local, false, node.name, 'down')) {
			openedRemoteFiles.set(local.toLowerCase(), { host: node.host, remotePath: node.path });
			await vscode.window.showTextDocument(vscode.Uri.file(local), { preview: false });
			vscode.window.setStatusBarMessage(t('remote.opened', node.name, node.host.label), 6000);
		}
	});

	// Saving a remote file uploads it back
	context.subscriptions.push(vscode.workspace.onDidSaveTextDocument(async document => {
		const source = openedRemoteFiles.get(document.uri.fsPath.toLowerCase());
		if (source && await transfer(source.host, document.uri.fsPath, ssh.remoteSpec(source.host, source.remotePath), false, path.basename(source.remotePath), 'up')) {
			vscode.window.setStatusBarMessage(t('remote.saved', path.basename(source.remotePath), source.host.label), 4000);
		}
	}));

	command('pixie.servers.download', async (/** @type {Node} */ node) => {
		if (node?.kind !== 'file' && node?.kind !== 'dir') { return; }
		const target = await vscode.window.showOpenDialog({ canSelectFolders: true, canSelectFiles: false, openLabel: t('transfer.pickTarget'), defaultUri: vscode.workspace.workspaceFolders?.[0]?.uri });
		if (!target?.[0]) { return; }
		if (await transfer(node.host, ssh.remoteSpec(node.host, node.path), target[0].fsPath, node.kind === 'dir', node.name, 'down')) {
			vscode.window.showInformationMessage(t('transfer.downloaded', node.name));
		}
	});

	/** @param {Host} host @param {vscode.Uri[]} files @param {string} remoteDir */
	const uploadTo = async (host, files, remoteDir) => {
		for (const file of files) {
			const isDir = fs.statSync(file.fsPath).isDirectory();
			if (await transfer(host, file.fsPath, ssh.remoteSpec(host, remoteDir.endsWith('/') ? remoteDir : `${remoteDir}/`), isDir, path.basename(file.fsPath), 'up')) {
				vscode.window.showInformationMessage(t('transfer.uploaded', path.basename(file.fsPath), `${host.label}:${remoteDir}`));
			}
		}
	};

	// From the Servers view: upload into a remote folder (or the server's start folder)
	command('pixie.servers.uploadHere', async (/** @type {Node} */ node) => {
		const host = await hostFrom(context, node);
		if (!host) { return; }
		// Windows and Linux dialogs can't pick files and folders at once (they only
		// show folders), so ask first. macOS can do both in one dialog.
		let folders = true;
		let pickFiles = true;
		if (process.platform !== 'darwin') {
			const kind = await vscode.window.showQuickPick([
				{ label: `$(file) ${t('transfer.kindFiles')}`, folder: false },
				{ label: `$(folder) ${t('transfer.kindFolder')}`, folder: true }
			], { placeHolder: t('transfer.pickKind') });
			if (!kind) { return; }
			folders = kind.folder;
			pickFiles = !kind.folder;
		}
		const files = await vscode.window.showOpenDialog({ canSelectFiles: pickFiles, canSelectFolders: folders, canSelectMany: true, openLabel: t('transfer.pickFiles') });
		if (!files?.length) { return; }
		const dir = node?.kind === 'dir' ? node.path : (host.remoteDir || tree.homes.get(host.id) || '~');
		await uploadTo(host, files, dir);
		tree.refresh(node?.kind === 'dir' ? node : undefined);
	});

	// From the Explorer: right click > Upload to Server...
	command('pixie.servers.uploadFromExplorer', async (/** @type {vscode.Uri} */ uri, /** @type {vscode.Uri[]} */ selected) => {
		const files = selected?.length ? selected : uri ? [uri] : [];
		if (!files.length) { return; }
		const host = await hostFrom(context, undefined);
		if (!host) { return; }
		const dir = await vscode.window.showInputBox({ prompt: t('transfer.remoteDir'), value: host.remoteDir || tree.homes.get(host.id) || '~', ignoreFocusOut: true });
		if (!dir?.trim()) { return; }
		await uploadTo(host, files, dir.trim());
		tree.refresh();
	});

	command('pixie.servers.newFolder', async (/** @type {Node} */ node) => {
		const host = await hostFrom(context, node);
		if (!host || host.auth !== 'key') { return; }
		const name = await vscode.window.showInputBox({ prompt: t('remote.newFolder'), validateInput: value => value.trim() && !value.includes('/') ? undefined : t('host.required') });
		if (!name) { return; }
		const parent = node?.kind === 'dir' ? node.path : (host.remoteDir || tree.homes.get(host.id) || await ssh.home(host));
		try {
			await ssh.run(host, `mkdir -p -- ${ssh.shellQuote(ssh.remoteJoin(parent, name.trim()))}`);
			tree.refresh(node?.kind === 'dir' ? node : undefined);
		} catch (error) {
			vscode.window.showErrorMessage(t('transfer.failed', errorText(error)));
		}
	});

	command('pixie.servers.delete', async (/** @type {Node} */ node) => {
		if (node?.kind !== 'file' && node?.kind !== 'dir') { return; }
		const remove = t('remote.delete');
		if (await vscode.window.showWarningMessage(t('remote.deleteConfirm', node.path), { modal: true }, remove) !== remove) { return; }
		try {
			await ssh.run(node.host, `rm -rf -- ${ssh.shellQuote(node.path)}`);
			tree.refresh();
		} catch (error) {
			vscode.window.showErrorMessage(t('transfer.failed', errorText(error)));
		}
	});

	command('pixie.servers.copyPath', async (/** @type {Node} */ node) => {
		if (node?.kind === 'file' || node?.kind === 'dir') {
			await vscode.env.clipboard.writeText(node.path);
			vscode.window.setStatusBarMessage(t('remote.copied'), 2500);
		}
	});

	context.subscriptions.push(view);
}

function deactivate() { }

module.exports = { activate, deactivate };
