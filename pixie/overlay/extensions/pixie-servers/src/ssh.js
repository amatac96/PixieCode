/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Talks to servers with the OpenSSH client that ships with Windows 10/11, macOS and Linux
// (`ssh` and `scp`). Commands that run in the background use BatchMode, so they never
// wait for a password: they only work with key login. Anything that may need a
// password runs in a terminal, where the user types it.

const cp = require('child_process');

/**
 * @typedef {{
 *   id: string, label: string, host: string, port: number, user: string,
 *   auth: 'key' | 'password', identityFile?: string, remoteDir?: string, group?: string,
 *   pixieKey?: string
 * }} Host
 * `pixieKey` is the server's own key, made by Pixie Code (see keys.js).
 */

/** Quotes a value for the remote POSIX shell. */
/** @param {string} value */
function shellQuote(value) {
	return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** Joins a remote directory and a name. */
/** @param {string} dir @param {string} name */
function remoteJoin(dir, name) {
	return dir.endsWith('/') ? dir + name : `${dir}/${name}`;
}

/** `user@host` */
/** @param {Host} host */
function target(host) {
	return host.user ? `${host.user}@${host.host}` : host.host;
}

/**
 * Options shared by ssh and scp.
 * @param {Host} host
 * @param {{ batch?: boolean }} [options]
 */
function commonOptions(host, options = {}) {
	const args = [];
	if (host.identityFile) {
		args.push('-i', host.identityFile);
	}
	if (options.batch) {
		// Never prompt; trust a server the first time, refuse if its key changes later
		args.push('-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'ConnectTimeout=10');
	}
	return args;
}

/** Arguments to open an interactive session. */
/** @param {Host} host */
function sshArgs(host) {
	return [...commonOptions(host), '-p', String(host.port || 22), target(host)];
}

/**
 * Runs a command on the server without prompting (key login only).
 * @param {Host} host
 * @param {string} command
 * @returns {Promise<string>} stdout
 */
function run(host, command) {
	return new Promise((resolve, reject) => {
		cp.execFile('ssh', [...commonOptions(host, { batch: true }), '-p', String(host.port || 22), target(host), command],
			{ windowsHide: true, timeout: 60000, maxBuffer: 16 * 1024 * 1024 },
			(error, stdout, stderr) => {
				if (error) {
					reject(new Error((stderr || error.message).trim()));
				} else {
					resolve(stdout);
				}
			});
	});
}

/** Lists a remote directory: folders first. */
/** @param {Host} host @param {string} dir */
async function list(host, dir) {
	const output = await run(host, `cd -- ${shellQuote(dir)} && LC_ALL=C ls -1Ap`);
	return output.split('\n').filter(Boolean).map(entry => entry.endsWith('/')
		? { name: entry.slice(0, -1), isDir: true }
		: { name: entry, isDir: false })
		.sort((a, b) => (Number(b.isDir) - Number(a.isDir)) || a.name.localeCompare(b.name));
}

/** The user's home directory on the server. */
/** @param {Host} host */
async function home(host) {
	return (await run(host, 'pwd')).trim() || '/';
}

/**
 * scp arguments. `from` and `to` are local paths or `remote:` paths built with remoteSpec.
 * @param {Host} host @param {string} from @param {string} to @param {{ batch?: boolean, recursive?: boolean }} options
 */
function scpArgs(host, from, to, options) {
	return [...commonOptions(host, { batch: options.batch }), '-P', String(host.port || 22), ...(options.recursive ? ['-r'] : []), from, to];
}

/** `user@host:path` for scp. */
/** @param {Host} host @param {string} remotePath */
function remoteSpec(host, remotePath) {
	return `${target(host)}:${remotePath}`;
}

/**
 * Copies with scp without prompting (key login only).
 * @param {Host} host @param {string} from @param {string} to @param {boolean} recursive
 */
function copy(host, from, to, recursive) {
	return new Promise((resolve, reject) => {
		cp.execFile('scp', scpArgs(host, from, to, { batch: true, recursive }), { windowsHide: true, timeout: 30 * 60 * 1000 }, (error, stdout, stderr) => {
			if (error) {
				reject(new Error((stderr || error.message).trim()));
			} else {
				resolve(undefined);
			}
		});
	});
}

/** Whether `ssh` can be started at all. */
function sshAvailable() {
	return new Promise(resolve => {
		cp.execFile('ssh', ['-V'], { windowsHide: true, timeout: 10000 }, error => resolve(!error || /** @type {any} */ (error).code !== 'ENOENT'));
	});
}

module.exports = { shellQuote, remoteJoin, target, sshArgs, run, list, home, scpArgs, remoteSpec, copy, sshAvailable };
