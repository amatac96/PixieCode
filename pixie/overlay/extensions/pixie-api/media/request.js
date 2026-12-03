/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-nocheck
'use strict';

// The request editor (runs inside the webview). The request lives in the
// *.request.json file: every change is sent to the extension, which writes it.

(function () {
	const vscode = acquireVsCodeApi();
	const S = window.PIXIE_API.strings;
	const app = document.getElementById('app');
	const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

	let request = null;
	let activeTab = 'params';
	let responseTab = 'body';
	let response = null;
	let errorText = '';
	let sending = false;
	let environment = '';

	function el(tag, attrs, ...children) {
		const element = document.createElement(tag);
		for (const [name, value] of Object.entries(attrs || {})) {
			if (name === 'class') { element.className = value; }
			else if (name.startsWith('on')) { element.addEventListener(name.slice(2), value); }
			else if (value !== undefined && value !== false) { element.setAttribute(name, value === true ? '' : value); }
		}
		for (const child of children.flat()) {
			if (child !== null && child !== undefined && child !== false) {
				element.append(child instanceof Node ? child : String(child));
			}
		}
		return element;
	}

	let saveTimer;
	function changed(immediate) {
		clearTimeout(saveTimer);
		const push = () => vscode.postMessage({ type: 'update', request });
		immediate ? push() : (saveTimer = setTimeout(push, 250));
	}

	function sendRequest() {
		if (!request || sending) { return; }
		clearTimeout(saveTimer);
		vscode.postMessage({ type: 'update', request });
		sending = true;
		errorText = '';
		render();
		vscode.postMessage({ type: 'send', request });
	}

	// {{{ key/value table

	function pairsTable(pairs, onChange) {
		const rows = pairs.map((pair, index) => el('tr', {},
			el('td', { class: 'check' }, el('input', { type: 'checkbox', checked: pair.enabled !== false, onchange: e => { pair.enabled = e.target.checked; onChange(); } })),
			el('td', {}, el('input', { type: 'text', value: pair.key, placeholder: S['editor.key'], oninput: e => { pair.key = e.target.value; onChange(); } })),
			el('td', {}, el('input', { type: 'text', value: pair.value, placeholder: S['editor.value'], oninput: e => { pair.value = e.target.value; onChange(); } })),
			el('td', { class: 'remove' }, el('button', { class: 'icon', title: '×', onclick: () => { pairs.splice(index, 1); onChange(true); render(); } }, '×'))
		));
		return el('div', {},
			el('table', { class: 'pairs' }, el('tbody', {}, rows)),
			el('button', { class: 'link', onclick: () => { pairs.push({ key: '', value: '', enabled: true }); onChange(true); render(); } }, S['editor.addRow'])
		);
	}

	// }}}

	function requestTabs() {
		const tabs = [['params', S['editor.params'], request.params.length], ['headers', S['editor.headers'], request.headers.length], ['body', S['editor.body']], ['auth', S['editor.auth']]];
		const bar = el('div', { class: 'tabs' }, tabs.map(([id, label, count]) =>
			el('button', { class: 'tab' + (activeTab === id ? ' active' : ''), onclick: () => { activeTab = id; render(); } }, label, count ? el('span', { class: 'count' }, count) : null)));

		let content;
		if (activeTab === 'params') {
			content = pairsTable(request.params, immediate => changed(immediate));
		} else if (activeTab === 'headers') {
			content = pairsTable(request.headers, immediate => changed(immediate));
		} else if (activeTab === 'body') {
			const type = request.body.type || 'none';
			const select = el('select', { onchange: e => { request.body.type = e.target.value; if (e.target.value === 'form' && !request.body.form) { request.body.form = []; } changed(true); render(); } },
				[['none', S['editor.bodyNone']], ['json', S['editor.bodyJson']], ['text', S['editor.bodyText']], ['form', S['editor.bodyForm']]].map(([value, label]) => el('option', { value, selected: value === type }, label)));
			let editor = null;
			if (type === 'json' || type === 'text') {
				editor = el('textarea', { class: 'code', spellcheck: 'false', placeholder: type === 'json' ? '{\n  "name": "Pixie"\n}' : '', oninput: e => { request.body.content = e.target.value; changed(); } }, request.body.content || '');
			} else if (type === 'form') {
				editor = pairsTable(request.body.form, immediate => changed(immediate));
			}
			content = el('div', { class: 'body-editor' }, select, editor);
		} else {
			const auth = request.auth;
			const type = auth.type || 'none';
			const select = el('select', { onchange: e => { auth.type = e.target.value; changed(true); render(); } },
				[['none', S['editor.authNone']], ['bearer', S['editor.authBearer']], ['basic', S['editor.authBasic']]].map(([value, label]) => el('option', { value, selected: value === type }, label)));
			const field = (key, label, kind = 'text') => el('label', { class: 'field' }, label, el('input', { type: kind, value: auth[key] || '', oninput: e => { auth[key] = e.target.value; changed(); } }));
			content = el('div', { class: 'auth-editor' }, select,
				type === 'bearer' ? field('token', S['editor.token']) : null,
				type === 'basic' ? [field('username', S['editor.username']), field('password', S['editor.password'], 'password')] : null);
		}

		return el('section', { class: 'request-tabs' }, bar, el('div', { class: 'tab-content' }, content), el('p', { class: 'hint' }, S['editor.variablesHint']));
	}

	function responsePanel() {
		if (sending) {
			return el('section', { class: 'response' }, el('div', { class: 'placeholder' }, S['editor.sending']));
		}
		if (errorText) {
			return el('section', { class: 'response' }, el('div', { class: 'error' }, errorText));
		}
		if (!response) {
			return el('section', { class: 'response' }, el('div', { class: 'placeholder' }, S['editor.noResponse']));
		}

		const statusClass = response.status < 300 ? 'ok' : response.status < 400 ? 'redirect' : 'fail';
		const size = response.size < 1024 ? `${response.size} B` : response.size < 1048576 ? `${(response.size / 1024).toFixed(1)} KB` : `${(response.size / 1048576).toFixed(1)} MB`;
		const summary = el('div', { class: 'summary' },
			el('span', { class: 'status ' + statusClass }, `${response.status} ${response.statusText}`),
			el('span', {}, `${response.time} ms`),
			el('span', {}, size),
			el('span', { class: 'spacer' }),
			el('button', { class: 'link', onclick: e => { vscode.postMessage({ type: 'copy', text: response.body }); e.target.textContent = S['editor.copied']; setTimeout(() => e.target.textContent = S['editor.copy'], 1200); } }, S['editor.copy']));

		const tabs = el('div', { class: 'tabs' },
			el('button', { class: 'tab' + (responseTab === 'body' ? ' active' : ''), onclick: () => { responseTab = 'body'; render(); } }, S['editor.responseBody']),
			el('button', { class: 'tab' + (responseTab === 'headers' ? ' active' : ''), onclick: () => { responseTab = 'headers'; render(); } }, S['editor.responseHeaders'], el('span', { class: 'count' }, response.headers.length)));

		const content = responseTab === 'body'
			? el('pre', { class: 'response-body ' + response.language }, response.body)
			: el('table', { class: 'headers' }, el('tbody', {}, response.headers.map(([key, value]) => el('tr', {}, el('th', {}, key), el('td', {}, value)))));

		return el('section', { class: 'response' }, el('div', { class: 'section-title' }, S['editor.response']), summary, tabs, content);
	}

	function render() {
		if (!request) { return; }
		const focusedId = document.activeElement?.dataset?.focusId;
		const caret = document.activeElement?.selectionStart;

		const method = el('select', { class: 'method ' + request.method.toLowerCase(), onchange: e => { request.method = e.target.value; changed(true); render(); } },
			METHODS.map(m => el('option', { value: m, selected: m === request.method }, m)));
		const url = el('input', { class: 'url', type: 'text', value: request.url, placeholder: S['editor.urlPlaceholder'], spellcheck: 'false', 'data-focus-id': 'url',
			oninput: e => { request.url = e.target.value; changed(); },
			onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); sendRequest(); } } });
		const button = sending
			? el('button', { class: 'send secondary', onclick: () => vscode.postMessage({ type: 'cancel' }) }, S['editor.cancel'])
			: el('button', { class: 'send', onclick: sendRequest }, S['editor.send']);
		const env = el('button', { class: 'environment link', onclick: () => vscode.postMessage({ type: 'selectEnvironment' }) },
			environment ? S['editor.environment'].replace('{0}', environment) : S['editor.noEnvironment']);

		app.replaceChildren(
			el('header', { class: 'bar' }, method, url, button),
			el('div', { class: 'meta' }, el('span', { class: 'name' }, request.name || ''), env),
			requestTabs(),
			responsePanel()
		);

		if (focusedId) {
			const target = app.querySelector(`[data-focus-id="${focusedId}"]`);
			if (target) { target.focus(); if (caret !== undefined) { target.setSelectionRange(caret, caret); } }
		}
	}

	window.addEventListener('message', event => {
		const message = event.data;
		switch (message.type) {
			case 'load': {
				const incoming = message.request;
				incoming.method = String(incoming.method || 'GET').toUpperCase();
				incoming.params ??= []; incoming.headers ??= [];
				incoming.body ??= { type: 'none', content: '' }; incoming.auth ??= { type: 'none' };
				request = incoming;
				render();
				break;
			}
			case 'invalid':
				app.replaceChildren(el('div', { class: 'error' }, S['editor.invalidJson']));
				break;
			case 'environment':
				environment = message.name || '';
				render();
				break;
			case 'response':
				sending = false; response = message.response; errorText = ''; responseTab = 'body';
				render();
				break;
			case 'error':
				sending = false; errorText = message.text;
				render();
				break;
		}
	});

	window.addEventListener('keydown', e => {
		if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
			e.preventDefault();
			sendRequest();
		}
	});

	vscode.postMessage({ type: 'ready' });
}());
