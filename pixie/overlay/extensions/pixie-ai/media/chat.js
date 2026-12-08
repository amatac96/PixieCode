/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-nocheck
'use strict';

// The Pixie AI chat view (runs inside the webview).

(function () {
	const vscode = acquireVsCodeApi();
	const S = window.PIXIE.strings;
	const AVATAR = window.PIXIE.avatar;

	const messagesEl = document.getElementById('messages');
	const form = document.getElementById('composer');
	const input = document.getElementById('input');
	const sendButton = document.getElementById('send');
	const stopButton = document.getElementById('stop');
	const providerLabel = document.getElementById('provider-label');
	const attachButton = document.getElementById('attach');
	const attachmentsEl = document.getElementById('attachments');
	const dropOverlay = document.getElementById('drop-overlay');
	/** Attachments in the composer: id -> chip element */
	const attached = new Map();

	let state = { provider: '', providerLabel: '' };
	let busy = false;
	/** @type {Map<string, Turn>} */
	const turns = new Map();
	const tools = new Map();
	const approvals = new Map();

	input.placeholder = S['chat.placeholder'];
	sendButton.textContent = S['chat.send'];
	stopButton.textContent = S['chat.stop'];
	attachButton.textContent = '+';
	attachButton.title = S['chat.attach'];
	attachButton.setAttribute('aria-label', S['chat.attach']);
	dropOverlay.textContent = S['chat.dropHere'];

	// {{{ helpers

	function el(tag, className, text) {
		const element = document.createElement(tag);
		if (className) { element.className = className; }
		if (text !== undefined) { element.textContent = text; }
		return element;
	}

	function escapeHtml(text) {
		return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
	}

	function scrollToEnd() {
		const nearBottom = messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 120;
		if (nearBottom) {
			messagesEl.scrollTop = messagesEl.scrollHeight;
		}
	}

	// }}}

	// {{{ markdown (small, safe subset: everything is escaped first)

	function inline(text) {
		let html = escapeHtml(text);
		html = html.replace(/`([^`\n]+)`/g, '<code>$1</code>');
		html = html.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
		html = html.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
		html = html.replace(/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
		return html;
	}

	function renderMarkdown(container, markdown) {
		container.replaceChildren();
		const parts = markdown.split(/^```/m);
		parts.forEach((part, index) => {
			if (index % 2 === 1) {
				const newline = part.indexOf('\n');
				const language = newline >= 0 ? part.slice(0, newline).trim() : '';
				const code = newline >= 0 ? part.slice(newline + 1).replace(/\n$/, '') : '';
				container.appendChild(codeBlock(language, code));
			} else {
				renderBlocks(container, part);
			}
		});
	}

	function renderBlocks(container, text) {
		const lines = text.split('\n');
		let list = null;
		let paragraph = [];

		const flushParagraph = () => {
			if (paragraph.length) {
				const p = el('p');
				p.innerHTML = paragraph.map(inline).join('<br>');
				container.appendChild(p);
				paragraph = [];
			}
		};

		for (const line of lines) {
			const heading = /^(#{1,4})\s+(.*)$/.exec(line);
			const bullet = /^\s*[-*]\s+(.*)$/.exec(line);
			const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);

			if (heading) {
				flushParagraph(); list = null;
				const h = el('h' + Math.min(heading[1].length + 2, 6));
				h.innerHTML = inline(heading[2]);
				container.appendChild(h);
			} else if (bullet || numbered) {
				flushParagraph();
				const tag = bullet ? 'ul' : 'ol';
				if (!list || list.tagName.toLowerCase() !== tag) {
					list = el(tag);
					container.appendChild(list);
				}
				const li = el('li');
				li.innerHTML = inline((bullet || numbered)[1]);
				list.appendChild(li);
			} else if (!line.trim()) {
				flushParagraph(); list = null;
			} else {
				list = null;
				paragraph.push(line);
			}
		}
		flushParagraph();
	}

	function codeBlock(language, code) {
		const wrapper = el('div', 'code-block');
		const header = el('div', 'code-header');
		header.appendChild(el('span', 'code-language', language || 'code'));
		const copy = el('button', 'link', S['chat.copy']);
		copy.addEventListener('click', () => {
			vscode.postMessage({ type: 'copy', text: code });
			copy.textContent = S['chat.copied'];
			setTimeout(() => copy.textContent = S['chat.copy'], 1200);
		});
		const insert = el('button', 'link', S['chat.insert']);
		insert.addEventListener('click', () => vscode.postMessage({ type: 'insert', text: code }));
		header.append(copy, insert);
		const pre = el('pre');
		pre.appendChild(el('code', undefined, code));
		wrapper.append(header, pre);
		return wrapper;
	}

	// }}}

	// {{{ welcome

	function renderWelcome() {
		if (messagesEl.querySelector('.message')) {
			return;
		}
		messagesEl.replaceChildren();
		const welcome = el('div', 'welcome');
		const img = el('img', 'welcome-avatar');
		img.src = AVATAR;
		img.alt = '';
		welcome.append(img, el('h2', undefined, S['chat.welcome.title']), el('p', undefined, S['chat.welcome.body']));

		if (!state.provider) {
			welcome.appendChild(el('p', 'welcome-setup', S['chat.welcome.setup']));
			for (const [id, label, detail] of [
				['anthropic', S['chat.connect.anthropic'], S['chat.connect.anthropicDetail']],
				['claudeCode', S['chat.connect.claudeCode'], S['chat.connect.claudeCodeDetail']],
				['gemini', S['chat.connect.gemini'], S['chat.connect.geminiDetail']],
				['openai', S['chat.connect.openai'], S['chat.connect.openaiDetail']]
			]) {
				const button = el('button', 'connect');
				button.append(el('strong', undefined, label), el('span', undefined, detail));
				button.addEventListener('click', () => vscode.postMessage({ type: 'connect', provider: id }));
				welcome.appendChild(button);
			}
		} else {
			welcome.appendChild(el('p', 'welcome-ready', S['chat.welcome.ready']));
		}
		messagesEl.appendChild(welcome);
	}

	// }}}

	// {{{ turns

	class Turn {
		constructor(id, provider) {
			this.element = el('div', 'message assistant');
			const author = el('div', 'author');
			const img = el('img', 'avatar');
			img.src = AVATAR;
			img.alt = '';
			author.append(img, el('span', undefined, S['chat.pixie']));
			if (provider) {
				author.appendChild(el('span', 'provider', provider));
			}
			this.body = el('div', 'body');
			this.typing = el('div', 'typing', S['chat.thinking']);
			this.element.append(author, this.body, this.typing);
			this.segment = null;
			this.raw = '';
			this.thinking = null;
			this.pendingRender = false;
			messagesEl.appendChild(this.element);
		}

		text(text) {
			if (!this.segment) {
				this.segment = el('div', 'markdown');
				this.body.appendChild(this.segment);
				this.raw = '';
			}
			this.raw += text;
			if (!this.pendingRender) {
				this.pendingRender = true;
				requestAnimationFrame(() => {
					this.pendingRender = false;
					if (this.segment) {
						renderMarkdown(this.segment, this.raw);
					}
					scrollToEnd();
				});
			}
		}

		think(text) {
			if (!this.thinking) {
				const details = el('details', 'thinking');
				details.appendChild(el('summary', undefined, S['chat.thinking']));
				this.thinking = el('div', 'thinking-text');
				details.appendChild(this.thinking);
				this.body.appendChild(details);
			}
			this.thinking.textContent += text;
		}

		closeSegment() {
			if (this.segment) {
				renderMarkdown(this.segment, this.raw);
			}
			this.segment = null;
			this.thinking = null;
		}

		append(node) {
			this.closeSegment();
			this.body.appendChild(node);
			scrollToEnd();
		}

		end() {
			this.closeSegment();
			this.typing.remove();
		}
	}

	function turnFor(id) {
		return turns.get(id) ?? [...turns.values()].pop();
	}

	// }}}

	// {{{ messages from the extension

	window.addEventListener('message', event => {
		const message = event.data;
		switch (message.type) {
			case 'state':
				state = message;
				providerLabel.textContent = message.providerLabel ? S['chat.provider'].replace('{0}', message.providerLabel) : '';
				if (!messagesEl.querySelector('.message')) {
					messagesEl.replaceChildren();
					renderWelcome();
				}
				break;

			case 'needsSetup':
				state = { provider: '', providerLabel: '' };
				if (!messagesEl.querySelector('.message')) {
					messagesEl.replaceChildren();
				}
				renderWelcome();
				vscode.postMessage({ type: 'connect', provider: message.provider });
				break;

			case 'clear':
				turns.clear(); tools.clear(); approvals.clear();
				attached.clear(); attachmentsEl.replaceChildren(); attachmentsEl.hidden = true;
				messagesEl.replaceChildren();
				renderWelcome();
				break;

			case 'attachmentsCleared':
				for (const id of message.ids || []) {
					attached.get(id)?.remove();
					attached.delete(id);
				}
				attachmentsEl.hidden = attached.size === 0;
				break;

			case 'attachmentAdded': {
				const chip = attachmentChip(message, true);
				attached.set(message.id, chip);
				attachmentsEl.appendChild(chip);
				attachmentsEl.hidden = false;
				break;
			}

			case 'userMessage': {
				messagesEl.querySelector('.welcome')?.remove();
				const element = el('div', 'message user');
				element.appendChild(el('div', 'author', S['chat.you']));
				if (message.text) {
					element.appendChild(el('div', 'body plain', message.text));
				}
				if (message.attachments?.length) {
					const list = el('div', 'sent-attachments');
					for (const attachment of message.attachments) {
						list.appendChild(attachmentChip(attachment, false));
					}
					element.appendChild(list);
				}
				if (message.context) {
					element.appendChild(el('div', 'context', S['chat.context'].replace('{0}', message.context)));
				}
				messagesEl.appendChild(element);
				messagesEl.scrollTop = messagesEl.scrollHeight;
				break;
			}

			case 'assistantStart':
				turns.set(message.id, new Turn(message.id, message.provider));
				messagesEl.scrollTop = messagesEl.scrollHeight;
				break;

			case 'text':
				turnFor(message.id)?.text(message.text);
				break;

			case 'thinking':
				turnFor(message.id)?.think(message.text);
				break;

			case 'tool': {
				const turn = turnFor(message.id);
				let row = tools.get(message.toolId);
				if (!row) {
					row = el('div', 'tool');
					row.appendChild(el('span', 'tool-icon'));
					row.appendChild(el('span', 'tool-label'));
					tools.set(message.toolId, row);
					turn?.append(row);
				}
				row.dataset.status = message.status;
				row.querySelector('.tool-label').textContent = message.label;
				row.querySelector('.tool-detail')?.remove();
				if (message.detail) {
					row.appendChild(el('div', 'tool-detail', message.detail));
				}
				scrollToEnd();
				break;
			}

			case 'approval': {
				const card = el('div', 'approval');
				card.appendChild(el('div', 'approval-title', message.title));
				card.appendChild(el('pre', 'approval-detail', message.detail));
				const actions = el('div', 'approval-actions');
				const allow = el('button', undefined, S['tool.approve']);
				const reject = el('button', 'secondary', S['tool.reject']);
				allow.addEventListener('click', () => vscode.postMessage({ type: 'approve', approvalId: message.approvalId, approved: true }));
				reject.addEventListener('click', () => vscode.postMessage({ type: 'approve', approvalId: message.approvalId, approved: false }));
				actions.append(allow, reject);
				if (message.hasDiff) {
					const diff = el('button', 'link', S['tool.viewDiff']);
					diff.addEventListener('click', () => vscode.postMessage({ type: 'viewDiff', approvalId: message.approvalId }));
					actions.appendChild(diff);
				}
				card.appendChild(actions);
				approvals.set(message.approvalId, card);
				const turn = [...turns.values()].pop();
				turn ? turn.append(card) : messagesEl.appendChild(card);
				messagesEl.scrollTop = messagesEl.scrollHeight;
				allow.focus();
				break;
			}

			case 'approvalResolved': {
				const card = approvals.get(message.approvalId);
				if (card) {
					card.classList.add(message.approved ? 'approved' : 'rejected');
					card.querySelector('.approval-actions').replaceChildren(el('span', 'approval-status', message.approved ? S['tool.approved'] : S['tool.rejected']));
				}
				break;
			}

			case 'note':
				turnFor(message.id)?.append(el('div', 'note', message.text));
				break;

			case 'error':
				turnFor(message.id)?.append(el('div', 'error', message.text));
				break;

			case 'assistantEnd':
				turnFor(message.id)?.end();
				for (const card of approvals.values()) {
					card.querySelector('.approval-actions button') && card.querySelector('.approval-actions').replaceChildren();
				}
				break;

			case 'busy':
				busy = message.busy;
				stopButton.hidden = !busy;
				sendButton.disabled = busy;
				break;
		}
	});

	// }}}

	// {{{ attachments

	function attachmentChip(attachment, removable) {
		const chip = el('div', 'attachment ' + attachment.kind);
		chip.title = attachment.name;
		if (attachment.preview) {
			const image = document.createElement('img');
			image.src = attachment.preview;
			image.alt = attachment.name;
			chip.appendChild(image);
		} else {
			chip.appendChild(el('span', 'attachment-icon', attachment.kind === 'pdf' ? 'PDF' : attachment.kind === 'image' ? 'IMG' : 'TXT'));
		}
		chip.appendChild(el('span', 'attachment-name', attachment.name));
		if (removable) {
			const remove = el('button', 'attachment-remove', '×');
			remove.type = 'button';
			remove.title = S['chat.removeAttachment'];
			remove.setAttribute('aria-label', `${S['chat.removeAttachment']} ${attachment.name}`);
			remove.addEventListener('click', () => {
				chip.remove();
				attached.delete(attachment.id);
				attachmentsEl.hidden = attached.size === 0;
				vscode.postMessage({ type: 'removeAttachment', id: attachment.id });
			});
			chip.appendChild(remove);
		}
		return chip;
	}

	/** Files from the clipboard or dropped from outside the editor, read as data URLs. */
	function attachFiles(files) {
		for (const file of files) {
			const reader = new FileReader();
			reader.onload = () => vscode.postMessage({ type: 'attachData', name: file.name || 'pasted-image.png', dataUrl: reader.result });
			reader.readAsDataURL(file);
		}
	}

	attachButton.addEventListener('click', () => vscode.postMessage({ type: 'attach' }));

	input.addEventListener('paste', event => {
		const files = [...(event.clipboardData?.files ?? [])];
		if (files.length) {
			event.preventDefault();
			attachFiles(files);
		}
	});

	// Dropping files: from the desktop they arrive as files; from the Explorer (hold
	// Shift while dropping) as a list of URIs the extension reads itself.
	let dragDepth = 0;
	document.addEventListener('dragenter', event => {
		event.preventDefault();
		dragDepth++;
		dropOverlay.hidden = false;
	});
	document.addEventListener('dragleave', () => {
		dragDepth = Math.max(0, dragDepth - 1);
		if (!dragDepth) { dropOverlay.hidden = true; }
	});
	document.addEventListener('dragover', event => event.preventDefault());
	document.addEventListener('drop', event => {
		event.preventDefault();
		dragDepth = 0;
		dropOverlay.hidden = true;
		const transfer = event.dataTransfer;
		if (!transfer) { return; }
		const uriList = transfer.getData('application/vnd.code.uri-list') || transfer.getData('text/uri-list');
		if (uriList) {
			const uris = uriList.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
			if (uris.length) {
				vscode.postMessage({ type: 'attachUris', uris });
				return;
			}
		}
		if (transfer.files?.length) {
			attachFiles([...transfer.files]);
		}
	});

	// }}}

	// {{{ composer

	function autosize() {
		input.style.height = 'auto';
		input.style.height = Math.min(input.scrollHeight, 200) + 'px';
	}

	form.addEventListener('submit', event => {
		event.preventDefault();
		const text = input.value.trim();
		if ((!text && !attached.size) || busy) {
			return;
		}
		vscode.postMessage({ type: 'send', text, attachments: [...attached.keys()] });
		input.value = '';
		attached.clear();
		attachmentsEl.replaceChildren();
		attachmentsEl.hidden = true;
		autosize();
	});

	input.addEventListener('keydown', event => {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			form.requestSubmit();
		}
	});
	input.addEventListener('input', autosize);
	stopButton.addEventListener('click', () => vscode.postMessage({ type: 'stop' }));

	// }}}

	renderWelcome();
	vscode.postMessage({ type: 'ready' });
	input.focus();
}());
