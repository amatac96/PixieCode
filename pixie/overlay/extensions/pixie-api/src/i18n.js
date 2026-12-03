/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Pixie API texts in English and Spanish. A missing Spanish text falls back to English.

const vscode = require('vscode');

const en = {
	// request editor (webview)
	'editor.send': 'Send',
	'editor.sending': 'Sending...',
	'editor.cancel': 'Cancel',
	'editor.urlPlaceholder': 'https://api.example.com/users or {{baseUrl}}/users',
	'editor.params': 'Params',
	'editor.headers': 'Headers',
	'editor.body': 'Body',
	'editor.auth': 'Auth',
	'editor.key': 'Key',
	'editor.value': 'Value',
	'editor.addRow': '+ Add',
	'editor.bodyNone': 'No body',
	'editor.bodyJson': 'JSON',
	'editor.bodyText': 'Text',
	'editor.bodyForm': 'Form (urlencoded)',
	'editor.authNone': 'No auth',
	'editor.authBearer': 'Bearer token',
	'editor.authBasic': 'Basic (user and password)',
	'editor.token': 'Token',
	'editor.username': 'User',
	'editor.password': 'Password',
	'editor.response': 'Response',
	'editor.responseBody': 'Body',
	'editor.responseHeaders': 'Headers',
	'editor.noResponse': 'Press Send (Ctrl+Enter) to see the response here.',
	'editor.copy': 'Copy',
	'editor.copied': 'Copied!',
	'editor.environment': 'Environment: {0}',
	'editor.noEnvironment': 'No environment',
	'editor.variablesHint': 'Use {{name}} to insert a variable from the active environment.',
	'editor.invalidJson': 'This file is not valid JSON. Fix it in the text editor (right click the tab > Reopen Editor With... > Text Editor).',

	// commands and tree
	'request.name': 'Name of the request',
	'request.namePlaceholder': 'Get users',
	'folder.name': 'Name of the folder',
	'environment.name': 'Name of the environment',
	'environment.namePlaceholder': 'dev',
	'environment.pick': 'Choose the active environment',
	'environment.none': 'No environment',
	'environment.status': 'API: {0}',
	'environment.statusTooltip': 'Pixie API environment. Click to change.',
	'tree.environments': 'Environments',
	'deleteConfirm': 'Delete "{0}"?',
	'delete': 'Delete',
	'error.noWorkspace': 'Open a folder first: requests are saved as files in your project.',
	'error.exists': 'A file with that name already exists.',
	'error.send': 'Request failed: {0}',
	'error.timeout': 'No answer after {0} seconds.',
	'invalidName': 'Use letters, numbers, spaces, - and _.',
	'error.untrusted': 'This folder is in Restricted Mode. Trust the folder to send requests.',
};

/** @type {Partial<Record<keyof typeof en, string>>} */
const es = {
	'editor.send': 'Enviar',
	'editor.sending': 'Enviando...',
	'editor.cancel': 'Cancelar',
	'editor.urlPlaceholder': 'https://api.ejemplo.com/usuarios o {{baseUrl}}/usuarios',
	'editor.params': 'Parámetros',
	'editor.headers': 'Cabeceras',
	'editor.body': 'Cuerpo',
	'editor.auth': 'Autenticación',
	'editor.key': 'Clave',
	'editor.value': 'Valor',
	'editor.addRow': '+ Añadir',
	'editor.bodyNone': 'Sin cuerpo',
	'editor.bodyJson': 'JSON',
	'editor.bodyText': 'Texto',
	'editor.bodyForm': 'Formulario (urlencoded)',
	'editor.authNone': 'Sin autenticación',
	'editor.authBearer': 'Token Bearer',
	'editor.authBasic': 'Basic (usuario y contraseña)',
	'editor.token': 'Token',
	'editor.username': 'Usuario',
	'editor.password': 'Contraseña',
	'editor.response': 'Respuesta',
	'editor.responseBody': 'Cuerpo',
	'editor.responseHeaders': 'Cabeceras',
	'editor.noResponse': 'Pulsa Enviar (Ctrl+Enter) para ver aquí la respuesta.',
	'editor.copy': 'Copiar',
	'editor.copied': '¡Copiado!',
	'editor.environment': 'Entorno: {0}',
	'editor.noEnvironment': 'Sin entorno',
	'editor.variablesHint': 'Usa {{nombre}} para insertar una variable del entorno activo.',
	'editor.invalidJson': 'Este archivo no es JSON válido. Corrígelo en el editor de texto (clic derecho en la pestaña > Volver a abrir el editor con... > Editor de texto).',

	'request.name': 'Nombre de la petición',
	'request.namePlaceholder': 'Obtener usuarios',
	'folder.name': 'Nombre de la carpeta',
	'environment.name': 'Nombre del entorno',
	'environment.namePlaceholder': 'dev',
	'environment.pick': 'Elige el entorno activo',
	'environment.none': 'Sin entorno',
	'environment.status': 'API: {0}',
	'environment.statusTooltip': 'Entorno de Pixie API. Haz clic para cambiarlo.',
	'tree.environments': 'Entornos',
	'deleteConfirm': '¿Borrar "{0}"?',
	'delete': 'Borrar',
	'error.noWorkspace': 'Abre una carpeta primero: las peticiones se guardan como archivos de tu proyecto.',
	'error.exists': 'Ya existe un archivo con ese nombre.',
	'error.send': 'Falló la petición: {0}',
	'error.timeout': 'Sin respuesta después de {0} segundos.',
	'invalidName': 'Usa letras, números, espacios, - y _.',
	'error.untrusted': 'Esta carpeta está en modo restringido. Confía en la carpeta para enviar peticiones.',
};

const isSpanish = /^es\b/i.test(vscode.env.language);

/**
 * @param {keyof typeof en} key
 * @param {...(string | number)} args
 */
function t(key, ...args) {
	const text = (isSpanish ? es[key] : undefined) ?? en[key];
	return args.length ? text.replace(/\{(\d+)\}/g, (match, index) => String(args[Number(index)] ?? match)) : text;
}

/** Texts the request editor needs. */
function webviewStrings() {
	/** @type {Record<string, string>} */
	const result = {};
	for (const key of Object.keys(en)) {
		if (key.startsWith('editor.')) {
			result[key] = t(/** @type {keyof typeof en} */(key));
		}
	}
	return result;
}

module.exports = { t, webviewStrings, isSpanish };
