/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// One SSH key per server. "Set Up Key Login" creates ~/.ssh/pixie-<server> for that
// server only, and a marked block in ~/.ssh/config so plain `ssh` in a terminal uses
// it too. Removing the server can take all of it away again (the key on the server,
// the key files and the config block) without touching any other key or setting.

const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const ssh = require('./ssh');

/** @typedef {import('./ssh').Host} Host */

const SSH_DIR = path.join(os.homedir(), '.ssh');
const CONFIG_FILE = path.join(SSH_DIR, 'config');

/** A file name for the server's key: pixie-<label>-<id>, letters and digits only. @param {Host} host */
function keyPathFor(host) {
	const slug = host.label.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'server';
	return path.join(SSH_DIR, `pixie-${slug}-${host.id.replace(/[^a-z0-9]/gi, '').slice(0, 6)}`);
}

/** True for a key Pixie Code made (and may delete). @param {string | undefined} file */
function isPixieKey(file) {
	return !!file && path.dirname(path.resolve(file)).toLowerCase() === SSH_DIR.toLowerCase() && path.basename(file).startsWith('pixie-');
}

/** Creates the key pair without a passphrase. @param {string} file @returns {Promise<void>} */
function createKey(file) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	return new Promise((resolve, reject) => {
		cp.execFile('ssh-keygen', ['-t', 'ed25519', '-N', '', '-C', `pixie-code@${os.hostname()}`, '-f', file], { windowsHide: true },
			error => error ? reject(error) : resolve());
	});
}

/** @param {string} file */
function deleteKeyFiles(file) {
	for (const candidate of [file, `${file}.pub`]) {
		fs.rmSync(candidate, { force: true });
	}
}

// {{{ ~/.ssh/config

/** @param {Host} host */
const blockStart = host => `# >>> Pixie Code ${host.id}`;
/** @param {Host} host */
const blockEnd = host => `# <<< Pixie Code ${host.id}`;

/** The alias for terminals, like the key's name: `ssh pixie-<label>-<id>`. @param {Host} host */
function aliasFor(host) {
	return path.basename(keyPathFor(host));
}

/** Adds (or replaces) the server's block in ~/.ssh/config. @param {Host} host @param {string} keyFile */
function writeConfigBlock(host, keyFile) {
	removeConfigBlock(host);
	const homeRelative = `~/.ssh/${path.basename(keyFile)}`;
	const lines = [
		blockStart(host),
		`# "${host.label}" in Pixie Code's Servers. Pixie Code removes this block when you remove the server.`,
		`Host ${aliasFor(host)} ${host.host}`,
		`    HostName ${host.host}`,
		...(host.user ? [`    User ${host.user}`] : []),
		`    Port ${host.port || 22}`,
		`    IdentityFile ${homeRelative}`,
		blockEnd(host)
	];
	fs.mkdirSync(SSH_DIR, { recursive: true });
	const current = fs.existsSync(CONFIG_FILE) ? fs.readFileSync(CONFIG_FILE, 'utf8') : '';
	const eol = current.includes('\r\n') ? '\r\n' : (os.platform() === 'win32' ? '\r\n' : '\n');
	const separator = current && !current.endsWith('\n') ? eol : '';
	fs.writeFileSync(CONFIG_FILE, current + separator + (current ? eol : '') + lines.join(eol) + eol);
}

/** Removes the server's block, if there is one; nothing else in the file changes. @param {Host} host */
function removeConfigBlock(host) {
	if (!fs.existsSync(CONFIG_FILE)) {
		return false;
	}
	const text = fs.readFileSync(CONFIG_FILE, 'utf8');
	const start = text.indexOf(blockStart(host));
	if (start < 0) {
		return false;
	}
	const endMarker = text.indexOf(blockEnd(host), start);
	if (endMarker < 0) {
		return false;
	}
	let end = text.indexOf('\n', endMarker);
	end = end < 0 ? text.length : end + 1;
	// also the blank line written before the block
	let from = start;
	if (text.slice(0, from).endsWith('\r\n\r\n')) { from -= 2; } else if (text.slice(0, from).endsWith('\n\n')) { from -= 1; }
	fs.writeFileSync(CONFIG_FILE, text.slice(0, from) + text.slice(end));
	return true;
}

// }}}

/**
 * Removes the public key from the server's authorized_keys (needs key login to work).
 * @param {Host} host @param {string} publicKey
 */
function removeFromServer(host, publicKey) {
	const key = ssh.shellQuote(publicKey);
	// grep exits 0 (lines left) or 1 (none left); anything else means it failed, and then
	// the file is left alone instead of being emptied
	return ssh.run(host, `umask 077; f=~/.ssh/authorized_keys; t="$f.pixie-tmp"; if [ -f "$f" ]; then grep -vxF ${key} "$f" > "$t"; rc=$?; if [ $rc -le 1 ] && [ -f "$t" ]; then cat "$t" > "$f"; fi; rm -f "$t"; [ $rc -le 1 ] || exit 1; fi; echo removed`);
}

module.exports = { keyPathFor, isPixieKey, createKey, deleteKeyFiles, writeConfigBlock, removeConfigBlock, removeFromServer, aliasFor };
