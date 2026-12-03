/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// OpenAI and every service with an OpenAI-compatible Chat Completions API
// (OpenRouter, Groq, Together, LM Studio, Ollama's /v1, ...).

const { t } = require('../i18n');
const { serverSentEvents } = require('./anthropic');

/** @param {any[]} tools Anthropic-format tool definitions */
function toOpenAITools(tools) {
	return tools.map(tool => ({
		type: 'function',
		function: { name: tool.name, description: tool.description, parameters: tool.input_schema }
	}));
}

/**
 * One assistant turn, streamed.
 * @param {{
 *   baseUrl: string, apiKey: string, model: string, system: string,
 *   messages: any[], tools: any[], signal: AbortSignal,
 *   onText: (text: string) => void
 * }} options
 * @returns {Promise<{ message: any, toolCalls: { id: string, name: string, input: any, invalid: boolean }[], finishReason: string | undefined }>}
 */
async function openaiTurn(options) {
	const url = options.baseUrl.replace(/\/+$/, '') + '/chat/completions';

	/** @type {Record<string, string>} */
	const headers = { 'content-type': 'application/json' };
	if (options.apiKey) {
		headers.authorization = `Bearer ${options.apiKey}`;
	}

	const response = await fetch(url, {
		method: 'POST',
		headers,
		signal: options.signal,
		body: JSON.stringify({
			model: options.model,
			stream: true,
			messages: [{ role: 'system', content: options.system }, ...options.messages],
			tools: toOpenAITools(options.tools)
		})
	});

	if (!response.ok) {
		const errorText = await response.text();
		let message = errorText;
		try {
			message = JSON.parse(errorText)?.error?.message ?? errorText;
		} catch { /* not JSON */ }
		throw new Error(t('error.http', response.status, message));
	}

	let text = '';
	/** @type {{ id: string, name: string, arguments: string }[]} */
	const calls = [];
	let finishReason;

	for await (const chunk of serverSentEvents(response)) {
		const choice = chunk.choices?.[0];
		if (!choice) {
			continue;
		}
		const delta = choice.delta ?? {};
		if (typeof delta.content === 'string' && delta.content) {
			text += delta.content;
			options.onText(delta.content);
		}
		for (const call of delta.tool_calls ?? []) {
			const index = call.index ?? calls.length;
			calls[index] ??= { id: '', name: '', arguments: '' };
			if (call.id) { calls[index].id = call.id; }
			if (call.function?.name) { calls[index].name += call.function.name; }
			if (call.function?.arguments) { calls[index].arguments += call.function.arguments; }
		}
		if (choice.finish_reason) {
			finishReason = choice.finish_reason;
		}
	}

	const toolCalls = calls.filter(Boolean).map((call, i) => {
		let input = {};
		let invalid = false;
		try {
			input = call.arguments ? JSON.parse(call.arguments) : {};
		} catch {
			invalid = true;
		}
		return { id: call.id || `call_${Date.now()}_${i}`, name: call.name, input, invalid };
	});

	const message = {
		role: 'assistant',
		content: text || null,
		...(toolCalls.length ? {
			tool_calls: toolCalls.map(call => ({ id: call.id, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.input) } }))
		} : {})
	};

	return { message, toolCalls, finishReason };
}

module.exports = { openaiTurn };
