/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/
// @ts-check
'use strict';

// Pixie AI texts in English and Spanish. A missing Spanish text falls back to English.

const vscode = require('vscode');

const en = {
	// Chat view
	'chat.placeholder': 'Ask Pixie anything about your code...',
	'chat.send': 'Send',
	'chat.stop': 'Stop',
	'chat.attach': 'Attach files (or paste an image, or drop files here)',
	'chat.removeAttachment': 'Remove',
	'chat.dropHere': 'Drop files to attach them',
	'tool.readOutside': 'Read outside the open folder',
	'attach.only': 'Look at the attached files.',
	'attach.tooBig': '{0} is too big (the limit is {1}).',
	'attach.unsupported': '{0}: Pixie can read images (png, jpg, gif, webp), PDFs and text files.',
	'attach.pick': 'Attach',
	'chat.newChat': 'New chat',
	'chat.settings': 'AI settings',
	'chat.thinking': 'Pixie is thinking...',
	'chat.you': 'You',
	'chat.pixie': 'Pixie',
	'chat.copy': 'Copy',
	'chat.copied': 'Copied!',
	'chat.insert': 'Insert',
	'chat.context': 'Context: {0}',
	'chat.contextSelection': '{0} (lines {1}-{2})',
	'chat.stopped': 'Stopped.',
	'chat.error': 'Something went wrong: {0}',
	'chat.welcome.title': 'Hi! I\'m Pixie.',
	'chat.welcome.body': 'Your loyal code companion. I can explain code, find bugs, write tests, and edit files for you. I always ask before changing a file or running a command.',
	'chat.welcome.setup': 'First, connect me to an AI:',
	'chat.welcome.ready': 'Ask me anything, or select some code and right click > Pixie AI.',
	'chat.connect.anthropic': 'Claude (API key)',
	'chat.connect.anthropicDetail': 'Use your Anthropic API key.',
	'chat.connect.claudeCode': 'Claude Code',
	'chat.connect.claudeCodeDetail': 'Use the Claude Code already installed on this computer, with your own account.',
	'chat.connect.gemini': 'Gemini',
	'chat.connect.geminiDetail': 'Use your Google AI Studio API key.',
	'chat.connect.openai': 'OpenAI or compatible',
	'chat.connect.openaiDetail': 'OpenAI, OpenRouter, Groq, LM Studio...',
	'chat.provider': 'Using {0}',

	// Tools
	'tool.read_file': 'Reading {0}',
	'tool.list_files': 'Listing files {0}',
	'tool.search_text': 'Searching for "{0}"',
	'tool.write_file': 'Write {0}',
	'tool.edit_file': 'Edit {0}',
	'tool.run_command': 'Run command',
	'tool.approve': 'Allow',
	'tool.reject': 'Reject',
	'tool.viewDiff': 'View changes',
	'tool.approved': 'Allowed',
	'tool.rejected': 'Rejected',
	'tool.done': 'Done',
	'tool.failed': 'Failed',
	'tool.claudeCode': 'Claude Code: {0}',

	// Provider setup
	'setup.pickProvider': 'Which AI should Pixie use?',
	'setup.anthropicKey': 'Paste your Anthropic API key (it is stored encrypted on this computer)',
	'setup.openaiKey': 'Paste your API key (leave empty for local servers that need none)',
	'setup.openaiBaseUrl': 'Base URL of the OpenAI-compatible API',
	'setup.openaiModel': 'Model name',
	'setup.geminiKey': 'Paste your Gemini API key from aistudio.google.com (it is stored encrypted on this computer)',
	'setup.pickGeminiModel': 'Which Gemini model?',
	'setup.pickModel': 'Which Claude model?',
	'setup.saved': 'Pixie is now using {0}.',
	'setup.keyMissing': 'Pixie needs an API key first.',
	'setup.claudeCodeMissing': 'Claude Code was not found. Install it from claude.com/claude-code, or set "pixie.ai.claudeCode.path".',
	'setup.removeKeys': 'Pixie AI API keys removed.',

	// Code actions
	'action.explain': 'Explain this code:',
	'action.improve': 'Improve this code. Explain what you change and why, then apply the changes to the file.',
	'action.findBugs': 'Find bugs and risky spots in this code. List them by severity, with a fix for each.',
	'action.writeTests': 'Write unit tests for this code, matching the testing style already used in this project.',
	'action.noEditor': 'Open a file first.',

	// Errors
	'error.noWorkspace': 'Open a folder first so Pixie can work with your files.',
	'error.outsideWorkspace': 'That path is outside the open folder, and reading outside it is turned off (setting pixie.ai.outsideFolder).',
	'error.untrusted': 'This folder is in Restricted Mode. Trust the folder to let Pixie edit files and run commands.',
	'error.http': 'The AI service answered {0}: {1}',
	'error.refusal': 'The model declined to answer this request.',
	'error.maxTokens': '(The answer was cut off because it reached the length limit.)',

	// Slash commands
	'slash.help': '**Pixie AI commands**\n\n- `/status`: provider, model, account and folder\n- `/model`: change the model\n- `/permissions`: what Pixie may do without asking\n- `/connect`: switch provider or add a key\n- `/new` or `/clear`: start a new chat\n- `/settings`: all Pixie AI settings\n- `/help`: this list\n\nWith Claude Code, other `/` commands go to Claude Code (your own custom commands work). Its interactive commands, such as `/login`, only work in a terminal: run `claude` there.',
	'slash.statusTitle': '**Pixie AI status**',
	'slash.provider': 'Provider',
	'slash.model': 'Model',
	'slash.modelDefault': '{0} (default)',
	'slash.folder': 'Folder',
	'slash.noFolder': 'none open',
	'slash.key': 'API key',
	'slash.keySaved': 'saved on this computer (encrypted)',
	'slash.keyMissing': 'not set: use `/connect`',
	'slash.claudeCodePath': 'Claude Code',
	'slash.claudeCodeMissing': 'not found: install it from claude.com/claude-code',
	'slash.permissionMode': 'Permission mode',
	'slash.claudeCodeAccount': 'Claude Code uses the account you signed in to with `claude` on this computer: Pixie Code has no key or account of its own. To see which account it is, run `claude` in a terminal and type `/status`.',
	'slash.noProvider': 'No provider yet: use `/connect` to choose one.',
	'perm.title': 'What may Pixie do without asking?',
	'perm.current': 'current',
	'perm.ask': 'Ask me every time',
	'perm.askDetail': 'You approve each file change and each command (recommended).',
	'perm.edits': 'Edit files without asking',
	'perm.editsDetail': 'Commands still need your approval.',
	'perm.all': 'Edit files and run commands without asking',
	'perm.allDetail': 'Only for projects you trust: any command the model chooses runs right away.',
	'perm.cc.acceptEdits': 'Edit files without asking',
	'perm.cc.acceptEditsDetail': 'Claude Code edits files in the open folder. Commands are declined (recommended).',
	'perm.cc.auto': 'Auto',
	'perm.cc.autoDetail': 'Claude Code edits files and runs the commands it considers safe; risky ones are declined.',
	'perm.cc.plan': 'Plan only',
	'perm.cc.planDetail': 'Claude Code reads your code and proposes a plan, without changing anything.',
	'perm.cc.manual': 'Read only',
	'perm.cc.manualDetail': "This chat can't ask for permission, so Claude Code only reads and answers.",
	'perm.cc.bypassPermissions': 'Everything, without asking',
	'perm.cc.bypassPermissionsDetail': 'Claude Code edits files and runs any command right away. Only for projects you trust.',
	'perm.confirm': 'Pixie will run commands on your computer without asking. Continue?',
	'perm.confirmButton': 'Yes, I trust this project',
	'perm.saved': 'Pixie AI permissions: {0}',
};

/** @type {Partial<Record<keyof typeof en, string>>} */
const es = {
	'chat.placeholder': 'Pregúntale a Pixie lo que quieras sobre tu código...',
	'chat.send': 'Enviar',
	'chat.stop': 'Detener',
	'chat.attach': 'Adjuntar archivos (o pega una imagen, o suelta archivos aquí)',
	'chat.removeAttachment': 'Quitar',
	'chat.dropHere': 'Suelta los archivos para adjuntarlos',
	'tool.readOutside': 'Leer fuera de la carpeta abierta',
	'attach.only': 'Revisa los archivos adjuntos.',
	'attach.tooBig': '{0} es demasiado grande (el límite es {1}).',
	'attach.unsupported': '{0}: Pixie puede leer imágenes (png, jpg, gif, webp), PDFs y archivos de texto.',
	'attach.pick': 'Adjuntar',
	'chat.newChat': 'Nuevo chat',
	'chat.settings': 'Ajustes de IA',
	'chat.thinking': 'Pixie está pensando...',
	'chat.you': 'Tú',
	'chat.pixie': 'Pixie',
	'chat.copy': 'Copiar',
	'chat.copied': '¡Copiado!',
	'chat.insert': 'Insertar',
	'chat.context': 'Contexto: {0}',
	'chat.contextSelection': '{0} (líneas {1}-{2})',
	'chat.stopped': 'Detenido.',
	'chat.error': 'Algo salió mal: {0}',
	'chat.welcome.title': '¡Hola! Soy Pixie.',
	'chat.welcome.body': 'Tu fiel compañera de código. Puedo explicar código, encontrar errores, escribir tests y editar archivos por ti. Siempre pregunto antes de cambiar un archivo o ejecutar un comando.',
	'chat.welcome.setup': 'Primero, conéctame a una IA:',
	'chat.welcome.ready': 'Pregúntame lo que quieras, o selecciona código y haz clic derecho > Pixie AI.',
	'chat.connect.anthropic': 'Claude (clave API)',
	'chat.connect.anthropicDetail': 'Usa tu clave API de Anthropic.',
	'chat.connect.claudeCode': 'Claude Code',
	'chat.connect.claudeCodeDetail': 'Usa el Claude Code ya instalado en este equipo, con tu propia cuenta.',
	'chat.connect.gemini': 'Gemini',
	'chat.connect.geminiDetail': 'Usa tu clave API de Google AI Studio.',
	'chat.connect.openai': 'OpenAI o compatible',
	'chat.connect.openaiDetail': 'OpenAI, OpenRouter, Groq, LM Studio...',
	'chat.provider': 'Usando {0}',

	'tool.read_file': 'Leyendo {0}',
	'tool.list_files': 'Listando archivos {0}',
	'tool.search_text': 'Buscando "{0}"',
	'tool.write_file': 'Escribir {0}',
	'tool.edit_file': 'Editar {0}',
	'tool.run_command': 'Ejecutar comando',
	'tool.approve': 'Permitir',
	'tool.reject': 'Rechazar',
	'tool.viewDiff': 'Ver cambios',
	'tool.approved': 'Permitido',
	'tool.rejected': 'Rechazado',
	'tool.done': 'Hecho',
	'tool.failed': 'Falló',
	'tool.claudeCode': 'Claude Code: {0}',

	'setup.pickProvider': '¿Qué IA debe usar Pixie?',
	'setup.anthropicKey': 'Pega tu clave API de Anthropic (se guarda cifrada en este equipo)',
	'setup.openaiKey': 'Pega tu clave API (déjala vacía para servidores locales que no la piden)',
	'setup.openaiBaseUrl': 'URL base de la API compatible con OpenAI',
	'setup.openaiModel': 'Nombre del modelo',
	'setup.geminiKey': 'Pega tu clave API de Gemini de aistudio.google.com (se guarda cifrada en este equipo)',
	'setup.pickGeminiModel': '¿Qué modelo de Gemini?',
	'setup.pickModel': '¿Qué modelo de Claude?',
	'setup.saved': 'Pixie ahora usa {0}.',
	'setup.keyMissing': 'Pixie necesita primero una clave API.',
	'setup.claudeCodeMissing': 'No encontré Claude Code. Instálalo desde claude.com/claude-code o configura "pixie.ai.claudeCode.path".',
	'setup.removeKeys': 'Claves API de Pixie AI eliminadas.',

	'action.explain': 'Explica este código:',
	'action.improve': 'Mejora este código. Explica qué cambias y por qué, y luego aplica los cambios al archivo.',
	'action.findBugs': 'Encuentra errores y puntos de riesgo en este código. Ordénalos por gravedad, con una solución para cada uno.',
	'action.writeTests': 'Escribe tests unitarios para este código, siguiendo el estilo de tests que ya usa este proyecto.',
	'action.noEditor': 'Abre un archivo primero.',

	'error.noWorkspace': 'Abre una carpeta primero para que Pixie pueda trabajar con tus archivos.',
	'error.outsideWorkspace': 'Esa ruta está fuera de la carpeta abierta, y leer fuera de ella está desactivado (ajuste pixie.ai.outsideFolder).',
	'error.untrusted': 'Esta carpeta está en modo restringido. Confía en la carpeta para que Pixie pueda editar archivos y ejecutar comandos.',
	'error.http': 'El servicio de IA respondió {0}: {1}',
	'error.refusal': 'El modelo prefirió no responder a esta petición.',
	'error.maxTokens': '(La respuesta se cortó porque llegó al límite de longitud.)',

	'slash.help': '**Comandos de Pixie AI**\n\n- `/status`: proveedor, modelo, cuenta y carpeta\n- `/model`: cambiar el modelo\n- `/permissions`: qué puede hacer Pixie sin preguntarte\n- `/connect`: cambiar de proveedor o agregar una clave\n- `/new` o `/clear`: empezar un chat nuevo\n- `/settings`: todos los ajustes de Pixie AI\n- `/help`: esta lista\n\nCon Claude Code, los demás comandos `/` van a Claude Code (tus comandos personalizados funcionan). Sus comandos interactivos, como `/login`, solo funcionan en una terminal: ejecuta `claude` ahí.',
	'slash.statusTitle': '**Estado de Pixie AI**',
	'slash.provider': 'Proveedor',
	'slash.model': 'Modelo',
	'slash.modelDefault': '{0} (por defecto)',
	'slash.folder': 'Carpeta',
	'slash.noFolder': 'ninguna abierta',
	'slash.key': 'Clave de API',
	'slash.keySaved': 'guardada en este equipo (cifrada)',
	'slash.keyMissing': 'sin configurar: usa `/connect`',
	'slash.claudeCodePath': 'Claude Code',
	'slash.claudeCodeMissing': 'no encontrado: instálalo desde claude.com/claude-code',
	'slash.permissionMode': 'Modo de permisos',
	'slash.claudeCodeAccount': 'Claude Code usa la cuenta con la que iniciaste sesión en `claude` en este equipo: Pixie Code no tiene clave ni cuenta propias. Para ver qué cuenta es, ejecuta `claude` en una terminal y escribe `/status`.',
	'slash.noProvider': 'Todavía no hay proveedor: usa `/connect` para elegir uno.',
	'perm.title': '¿Qué puede hacer Pixie sin preguntarte?',
	'perm.current': 'actual',
	'perm.ask': 'Preguntarme siempre',
	'perm.askDetail': 'Apruebas cada cambio de archivo y cada comando (recomendado).',
	'perm.edits': 'Editar archivos sin preguntar',
	'perm.editsDetail': 'Los comandos siguen necesitando tu aprobación.',
	'perm.all': 'Editar archivos y ejecutar comandos sin preguntar',
	'perm.allDetail': 'Solo para proyectos de confianza: cualquier comando que elija el modelo se ejecuta al momento.',
	'perm.cc.acceptEdits': 'Editar archivos sin preguntar',
	'perm.cc.acceptEditsDetail': 'Claude Code edita archivos de la carpeta abierta. Los comandos se rechazan (recomendado).',
	'perm.cc.auto': 'Automático',
	'perm.cc.autoDetail': 'Claude Code edita archivos y ejecuta los comandos que considera seguros; los riesgosos se rechazan.',
	'perm.cc.plan': 'Solo planear',
	'perm.cc.planDetail': 'Claude Code lee tu código y propone un plan, sin cambiar nada.',
	'perm.cc.manual': 'Solo lectura',
	'perm.cc.manualDetail': 'Este chat no puede pedir permiso, así que Claude Code solo lee y responde.',
	'perm.cc.bypassPermissions': 'Todo, sin preguntar',
	'perm.cc.bypassPermissionsDetail': 'Claude Code edita archivos y ejecuta cualquier comando al momento. Solo para proyectos de confianza.',
	'perm.confirm': 'Pixie ejecutará comandos en tu computadora sin preguntarte. ¿Continuar?',
	'perm.confirmButton': 'Sí, confío en este proyecto',
	'perm.saved': 'Permisos de Pixie AI: {0}',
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

/** All texts the chat view needs, in the current language. */
function webviewStrings() {
	/** @type {Record<string, string>} */
	const result = {};
	for (const key of Object.keys(en)) {
		if (key.startsWith('chat.') || key.startsWith('tool.')) {
			result[key] = t(/** @type {keyof typeof en} */(key));
		}
	}
	return result;
}

module.exports = { t, webviewStrings, isSpanish };
