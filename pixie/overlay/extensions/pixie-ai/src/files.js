/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Files Pixie can look at: text, images and PDFs. Used by the chat's attachments
// (paste, drop, the + button) and by read_file. Each provider turns an Attachment
// into its own message format (see toAnthropicBlocks / toOpenAIParts).

const vscode = require('vscode');
const path = require('path');
const { t } = require('./i18n');

const IMAGE_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_TEXT_BYTES = 1024 * 1024;

/**
 * @typedef {{
 *   name: string,
 *   kind: 'image' | 'pdf' | 'text',
 *   mime: string,
 *   size: number,
 *   data?: string,
 *   text?: string,
 *   path?: string
 * }} Attachment
 * `data` is base64 (images and PDFs), `text` is the content of a text file,
 * `path` is where it came from, when it came from disk.
 */

/** @param {string} name */
function kindOf(name) {
	const extension = path.extname(name).toLowerCase();
	if (IMAGE_TYPES[/** @type {keyof typeof IMAGE_TYPES} */(extension)]) {
		return { kind: /** @type {const} */ ('image'), mime: IMAGE_TYPES[/** @type {keyof typeof IMAGE_TYPES} */(extension)] };
	}
	if (extension === '.pdf') {
		return { kind: /** @type {const} */ ('pdf'), mime: 'application/pdf' };
	}
	return { kind: /** @type {const} */ ('text'), mime: 'text/plain' };
}

/** @param {number} bytes */
function sizeLabel(bytes) {
	return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Builds an attachment from bytes. Throws with a message for the user when the
 * file is too big or is a binary file Pixie can't read.
 * @param {string} name @param {Uint8Array} bytes @param {string} [mime] @param {string} [filePath]
 * @returns {Attachment}
 */
function attachmentFromBytes(name, bytes, mime, filePath) {
	const guessed = kindOf(name);
	const kind = mime?.startsWith('image/') ? 'image' : mime === 'application/pdf' ? 'pdf' : guessed.kind;
	const type = kind === guessed.kind ? guessed.mime : (mime || guessed.mime);

	if (kind === 'image') {
		if (bytes.length > MAX_IMAGE_BYTES) {
			throw new Error(t('attach.tooBig', name, sizeLabel(MAX_IMAGE_BYTES)));
		}
		if (!Object.values(IMAGE_TYPES).includes(type)) {
			throw new Error(t('attach.unsupported', name));
		}
		return { name, kind, mime: type, size: bytes.length, data: Buffer.from(bytes).toString('base64'), path: filePath };
	}
	if (kind === 'pdf') {
		if (bytes.length > MAX_PDF_BYTES) {
			throw new Error(t('attach.tooBig', name, sizeLabel(MAX_PDF_BYTES)));
		}
		return { name, kind, mime: 'application/pdf', size: bytes.length, data: Buffer.from(bytes).toString('base64'), path: filePath };
	}
	if (bytes.length > MAX_TEXT_BYTES) {
		throw new Error(t('attach.tooBig', name, sizeLabel(MAX_TEXT_BYTES)));
	}
	if (bytes.includes(0)) {
		throw new Error(t('attach.unsupported', name));
	}
	return { name, kind: 'text', mime: 'text/plain', size: bytes.length, text: new TextDecoder().decode(bytes), path: filePath };
}

/** @param {vscode.Uri} uri @returns {Promise<Attachment>} */
async function attachmentFromUri(uri) {
	const bytes = await vscode.workspace.fs.readFile(uri);
	return attachmentFromBytes(path.basename(uri.fsPath), bytes, undefined, uri.fsPath);
}

/** True for files read_file should hand to the model as an image or a document. */
/** @param {string} name */
function isVisual(name) {
	return kindOf(name).kind !== 'text';
}

/** Attachments as Anthropic content blocks: documents and images first, then text files. */
/** @param {Attachment[]} attachments */
function toAnthropicBlocks(attachments) {
	const blocks = [];
	for (const attachment of attachments) {
		if (attachment.kind === 'image') {
			blocks.push({ type: 'image', source: { type: 'base64', media_type: attachment.mime, data: attachment.data } });
		} else if (attachment.kind === 'pdf') {
			blocks.push({ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: attachment.data }, title: attachment.name });
		}
	}
	for (const attachment of attachments) {
		if (attachment.kind === 'text') {
			blocks.push({ type: 'text', text: textFileBlock(attachment) });
		}
	}
	return blocks;
}

/**
 * Attachments as OpenAI Chat Completions content parts. Gemini's OpenAI-compatible
 * endpoint takes images (and PDFs) as data URLs in image_url parts.
 * @param {Attachment[]} attachments @param {boolean} gemini
 */
function toOpenAIParts(attachments, gemini) {
	const parts = [];
	for (const attachment of attachments) {
		if (attachment.kind === 'image') {
			parts.push({ type: 'image_url', image_url: { url: `data:${attachment.mime};base64,${attachment.data}` } });
		} else if (attachment.kind === 'pdf') {
			parts.push(gemini
				? { type: 'image_url', image_url: { url: `data:application/pdf;base64,${attachment.data}` } }
				: { type: 'file', file: { filename: attachment.name, file_data: `data:application/pdf;base64,${attachment.data}` } });
		} else {
			parts.push({ type: 'text', text: textFileBlock(attachment) });
		}
	}
	return parts;
}

/** @param {Attachment} attachment */
function textFileBlock(attachment) {
	return `<file name="${attachment.path || attachment.name}">\n${attachment.text ?? ''}\n</file>`;
}

module.exports = { attachmentFromBytes, attachmentFromUri, isVisual, toAnthropicBlocks, toOpenAIParts, sizeLabel };
