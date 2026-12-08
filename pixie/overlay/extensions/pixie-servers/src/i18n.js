/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Servers texts in English and Spanish. A missing Spanish text falls back to English.

const vscode = require('vscode');

const en = {
	'host.add.label': 'Name for this server',
	'host.add.labelPlaceholder': 'My web server',
	'host.add.host': 'Address (IP or host name)',
	'host.add.hostPlaceholder': '192.168.1.20 or myserver.com',
	'host.add.port': 'SSH port',
	'host.add.user': 'User name',
	'host.add.auth': 'How do you sign in to this server?',
	'host.add.authKey': 'SSH key',
	'host.add.authKeyDetail': 'No password. Lets you browse, open and edit the server\'s files.',
	'host.add.authPassword': 'Password',
	'host.add.authPasswordDetail': 'You type it in the terminal when asked. You can switch to a key later.',
	'host.add.identity': 'Private key file (leave empty to use your default key)',
	'host.add.remoteDir': 'Folder to open first (leave empty for your home folder)',
	'host.add.group': 'Group (optional), for example Work or Personal',
	'host.added': 'Server "{0}" added.',
	'host.removeConfirm': 'Remove the server "{0}" from the list? Nothing is deleted on the server.',
	'host.remove': 'Remove',
	'host.removeAll': 'Remove the server and its key',
	'host.removeConfirmKey': 'Remove the server "{0}"?',
	'host.removeKeyDetail': 'Pixie Code made a key just for this server ({0}). "Remove the server and its key" also takes the key off the server and deletes it from this computer, so this computer can no longer log in without the password. "Remove" only takes the server off the list.',
	'host.removingKey': 'Taking the key off "{0}"...',
	'host.removeKeyFailed': 'Could not take the key off "{0}" ({1}). It was deleted from this computer, so it can no longer be used; you can delete its line (ending in pixie-code@...) from ~/.ssh/authorized_keys on the server.',
	'host.removedAll': '"{0}" and its key were removed.',
	'host.invalidPort': 'Enter a port between 1 and 65535.',
	'host.required': 'This field is required.',
	'host.pick': 'Choose a server',
	'host.none': 'Add a server first.',

	'tree.setupKey': 'Set up key login to browse files',
	'tree.keyFailed': 'Key login stopped working: set it up again',
	'tree.error': 'Could not open: {0}',
	'tree.emptyDir': '(empty folder)',

	'key.creating': 'Creating your SSH key...',
	'key.terminal': 'Key setup: {0}',
	'key.info': 'Type the password of "{0}" in the terminal. When it says "Pixie: key installed", the server is switched to key login.',
	'key.done': 'Done',
	'key.notInstalled': 'The key does not work yet. Check the terminal for errors and try again.',
	'key.installed': 'Key login works for "{0}". You can now browse its files.',

	'transfer.downloading': 'Downloading {0}...',
	'transfer.uploading': 'Uploading {0}...',
	'transfer.downloaded': 'Downloaded {0}.',
	'transfer.uploaded': 'Uploaded {0} to {1}.',
	'transfer.failed': 'Transfer failed: {0}',
	'transfer.pickTarget': 'Where to save the download',
	'transfer.remoteDir': 'Folder on the server to upload into',
	'transfer.pickFiles': 'Upload',
	'transfer.pickKind': 'What do you want to upload?',
	'transfer.kindFiles': 'Files',
	'transfer.kindFolder': 'A folder',
	'transfer.terminal': 'Transfer: {0}',
	'transfer.password': 'Type the password of "{0}" in the terminal to finish the transfer.',

	'remote.newFolder': 'Name of the new folder',
	'remote.deleteConfirm': 'Delete "{0}" on the server? This cannot be undone.',
	'remote.delete': 'Delete',
	'remote.opened': 'Editing {0} from {1}. Saving uploads it back to the server.',
	'remote.saved': 'Saved {0} to {1}.',
	'remote.copied': 'Path copied.',

	'error.ssh': 'SSH is not available. Install the OpenSSH client (on Windows: Settings > System > Optional features > OpenSSH Client).',
};

/** @type {Partial<Record<keyof typeof en, string>>} */
const es = {
	'host.add.label': 'Nombre para este servidor',
	'host.add.labelPlaceholder': 'Mi servidor web',
	'host.add.host': 'Dirección (IP o nombre)',
	'host.add.hostPlaceholder': '192.168.1.20 o miservidor.com',
	'host.add.port': 'Puerto SSH',
	'host.add.user': 'Usuario',
	'host.add.auth': '¿Cómo entras a este servidor?',
	'host.add.authKey': 'Llave SSH',
	'host.add.authKeyDetail': 'Sin contraseña. Permite explorar, abrir y editar los archivos del servidor.',
	'host.add.authPassword': 'Contraseña',
	'host.add.authPasswordDetail': 'La escribes en la terminal cuando la pida. Puedes pasar a llave después.',
	'host.add.identity': 'Archivo de llave privada (déjalo vacío para usar tu llave por defecto)',
	'host.add.remoteDir': 'Carpeta que se abre primero (déjala vacía para tu carpeta personal)',
	'host.add.group': 'Grupo (opcional), por ejemplo Trabajo o Personal',
	'host.added': 'Servidor "{0}" añadido.',
	'host.removeConfirm': '¿Quitar el servidor "{0}" de la lista? No se borra nada en el servidor.',
	'host.remove': 'Quitar',
	'host.removeAll': 'Quitar el servidor y su llave',
	'host.removeConfirmKey': '¿Quitar el servidor "{0}"?',
	'host.removeKeyDetail': 'Pixie Code creó una llave solo para este servidor ({0}). "Quitar el servidor y su llave" también borra la llave del servidor y de esta computadora, así que esta computadora ya no podrá entrar sin contraseña. "Quitar" solo lo saca de la lista.',
	'host.removingKey': 'Quitando la llave de "{0}"...',
	'host.removeKeyFailed': 'No se pudo quitar la llave de "{0}" ({1}). Se borró de esta computadora, así que ya no sirve; puedes borrar su línea (termina en pixie-code@...) de ~/.ssh/authorized_keys en el servidor.',
	'host.removedAll': 'Se quitaron "{0}" y su llave.',
	'host.invalidPort': 'Escribe un puerto entre 1 y 65535.',
	'host.required': 'Este campo es obligatorio.',
	'host.pick': 'Elige un servidor',
	'host.none': 'Añade un servidor primero.',

	'tree.setupKey': 'Configurar acceso con llave para ver archivos',
	'tree.keyFailed': 'El acceso con llave dejó de funcionar: configúralo de nuevo',
	'tree.error': 'No se pudo abrir: {0}',
	'tree.emptyDir': '(carpeta vacía)',

	'key.creating': 'Creando tu llave SSH...',
	'key.terminal': 'Configurar llave: {0}',
	'key.info': 'Escribe la contraseña de "{0}" en la terminal. Cuando diga "Pixie: key installed", el servidor pasa a usar llave.',
	'key.done': 'Listo',
	'key.notInstalled': 'La llave aún no funciona. Revisa la terminal por si hay errores e inténtalo de nuevo.',
	'key.installed': 'El acceso con llave funciona en "{0}". Ya puedes ver sus archivos.',

	'transfer.downloading': 'Descargando {0}...',
	'transfer.uploading': 'Subiendo {0}...',
	'transfer.downloaded': 'Descargado {0}.',
	'transfer.uploaded': 'Subido {0} a {1}.',
	'transfer.failed': 'Falló la transferencia: {0}',
	'transfer.pickTarget': 'Dónde guardar la descarga',
	'transfer.remoteDir': 'Carpeta del servidor donde subir',
	'transfer.pickFiles': 'Subir',
	'transfer.pickKind': '¿Qué quieres subir?',
	'transfer.kindFiles': 'Archivos',
	'transfer.kindFolder': 'Una carpeta',
	'transfer.terminal': 'Transferencia: {0}',
	'transfer.password': 'Escribe la contraseña de "{0}" en la terminal para terminar la transferencia.',

	'remote.newFolder': 'Nombre de la carpeta nueva',
	'remote.deleteConfirm': '¿Borrar "{0}" en el servidor? No se puede deshacer.',
	'remote.delete': 'Borrar',
	'remote.opened': 'Editando {0} de {1}. Al guardar se sube de nuevo al servidor.',
	'remote.saved': 'Guardado {0} en {1}.',
	'remote.copied': 'Ruta copiada.',

	'error.ssh': 'SSH no está disponible. Instala el cliente OpenSSH (en Windows: Configuración > Sistema > Características opcionales > Cliente OpenSSH).',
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

module.exports = { t };
