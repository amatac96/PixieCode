/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Claude through the Anthropic Messages API, with the user's own API key.
//
// Raw HTTP (fetch + server-sent events) rather than the official SDK: Pixie AI is a
// built-in extension without its own dependencies or bundling step, so it ships as
// plain files. The request and event shapes follow the Messages API reference.

const { t } = require('../i18n');

const API_URL = 'https://api.anthropic.com/v1/messages';
const API_VERSION = '2026-10-21';
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/**
 * Models that take the server-side refusal fallback (`fallbacks: "default"`).
 * Claude Haiku has no server-side fallback.
 * @param {string} model
 */
function supportsFallbacks(model) {
	return /^claude-(opus-5|fable-5|mythos-5|sonnet-5-5)/.test(model);
}

/**
 * One assistant turn, streamed. Calls `onText` / `onThinking` as text arrives.
 * Resolves with the complete assistant content (to append to the history
 * unchanged, thinking blocks included) and the stop reason.
 *
 * @param {{
 *   apiKey: string, model: string, effort: string, system: string,
 *   messages: any[], tools: any[], signal: AbortSignal,
 *   onText: (text: string) => void, onThinking: (text: string) => void
 * }} options
 * @returns {Promise<{ content: any[], stopReason: string | undefined }>}
 */
async function anthropicTurn(options) {
	let useFallbacks = supportsFallbacks(options.model);

	for (let attempt = 0; ; attempt++) {
		const body = {
			model: options.model,
			max_tokens: 64000,
			stream: true,
			cache_control: { type: 'ephemeral' },
			system: options.system,
			messages: options.messages,
			tools: options.tools.map(tool => ({ ...tool, eager_input_streaming: true })),
			thinking: { type: 'adaptive', display: 'summarized' },
			output_config: { effort: options.effort },
			...(useFallbacks ? { fallbacks: 'default' } : {})
		};

		/** @type {Record<string, string>} */
		const headers = {
			'content-type': 'application/json',
			'x-api-key': options.apiKey,
			'anthropic-version': API_VERSION
		};
		if (useFallbacks) {
			headers['anthropic-beta'] = FALLBACK_BETA;
		}

		const response = await fetch(API_URL, { method: 'POST', headers, body: JSON.stringify(body), signal: options.signal });

		if (!response.ok) {
			const errorText = await response.text();
			let message = errorText;
			try {
				message = JSON.parse(errorText)?.error?.message ?? errorText;
			} catch { /* not JSON */ }

			// An account or model without the fallback beta: try once more without it
			if (response.status === 400 && useFallbacks && /fallback/i.test(message) && attempt === 0) {
				useFallbacks = false;
				continue;
			}
			// Overloaded / rate limited: one retry after a short pause
			if ((response.status === 429 || response.status === 529 || response.status >= 500) && attempt < 2) {
				const retryAfter = Number(response.headers.get('retry-after')) || (attempt + 1) * 3;
				await sleep(Math.min(retryAfter, 20) * 1000, options.signal);
				continue;
			}
			throw new Error(t('error.http', response.status, message));
		}

		return readStream(response, options);
	}
}

/**
 * @param {Response} response
 * @param {{ onText: (text: string) => void, onThinking: (text: string) => void }} options
 */
async function readStream(response, options) {
	/** @type {any[]} */
	const blocks = [];
	/** @type {string[]} */
	const partialJson = [];
	let stopReason;

	for await (const event of serverSentEvents(response)) {
		switch (event.type) {
			case 'content_block_start':
				blocks[event.index] = { ...event.content_block };
				if (event.content_block.type === 'tool_use') {
					partialJson[event.index] = '';
				}
				break;

			case 'content_block_delta': {
				const block = blocks[event.index];
				const delta = event.delta;
				if (!block) {
					break;
				}
				if (delta.type === 'text_delta') {
					block.text = (block.text ?? '') + delta.text;
					options.onText(delta.text);
				} else if (delta.type === 'thinking_delta') {
					block.thinking = (block.thinking ?? '') + delta.thinking;
					options.onThinking(delta.thinking);
				} else if (delta.type === 'signature_delta') {
					block.signature = (block.signature ?? '') + delta.signature;
				} else if (delta.type === 'input_json_delta') {
					partialJson[event.index] += delta.partial_json;
				}
				break;
			}

			case 'content_block_stop': {
				const block = blocks[event.index];
				if (block?.type === 'tool_use' && partialJson[event.index] !== undefined) {
					// Eager input streaming: the API does not validate the input, so guard the parse
					const raw = partialJson[event.index];
					try {
						block.input = raw ? JSON.parse(raw) : {};
					} catch {
						block.input = {};
						block._invalidInput = true;
					}
				}
				break;
			}

			case 'message_delta':
				if (event.delta?.stop_reason) {
					stopReason = event.delta.stop_reason;
				}
				break;

			case 'error':
				throw new Error(t('error.http', event.error?.type ?? 'error', event.error?.message ?? ''));
		}
	}

	return { content: blocks.filter(Boolean), stopReason };
}

/** @param {Response} response */
async function* serverSentEvents(response) {
	if (!response.body) {
		return;
	}
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	while (true) {
		const { value, done } = await reader.read();
		if (done) {
			break;
		}
		buffer += decoder.decode(value, { stream: true });

		let separator;
		while ((separator = buffer.search(/\r?\n\r?\n/)) >= 0) {
			const chunk = buffer.slice(0, separator);
			buffer = buffer.slice(separator).replace(/^\r?\n\r?\n/, '');
			const data = chunk.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
			if (data && data !== '[DONE]') {
				try {
					yield JSON.parse(data);
				} catch { /* ignore keep-alive or partial lines */ }
			}
		}
	}
}

/** @param {number} ms @param {AbortSignal} signal */
function sleep(ms, signal) {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(resolve, ms);
		signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('aborted')); }, { once: true });
	});
}

module.exports = { anthropicTurn, serverSentEvents };
