/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: English and Spanish texts for Pixie's own features.
// VS Code's language packs only know VS Code's strings, so Pixie carries its own.
// Add a key to `en` first; a missing Spanish text falls back to English.

import { language } from '../../../../base/common/platform.js';

const en = {
	// Welcome page
	'welcome.slogan': 'Pixie, your loyal code companion',
	'welcome.announcements': 'Pixie Code News',
	'welcome.noAnnouncements': 'No news right now.',

	// Language
	'language.menu': 'Language',
	'language.pick': 'Select the display language',
	'language.current': 'current',

	// Gear menu and commands
	'menu.pixie': 'Pixie',
	'command.category': 'Pixie',
	'command.toggleMascot': 'Show Pixie',
	'command.toggleWalkMode': 'Walk Mode',
	'command.walkModeSettings': 'Walk Mode Settings...',
	'command.newTimer': 'New Timer...',
	'command.pet': 'Pet Pixie',
	'command.openAI': 'Pixie AI Chat',
	'command.selectLanguage': 'Select Display Language',

	// Settings
	'settings.title': 'Pixie',
	'settings.mascot': 'Show Pixie, the animated companion, in the bottom right corner of the editor.',
	'settings.encouragement': 'Pixie says something nice now and then while you code.',
	'settings.walkMode': 'Walk Mode: friendly reminders to drink water and take breaks.',
	'settings.water': 'Remind me to drink water.',
	'settings.waterMinutes': 'Minutes between water reminders.',
	'settings.break': 'Remind me to take a break and stretch.',
	'settings.breakMinutes': 'Minutes between break reminders.',
	'settings.timers': 'Your own repeating reminders, for example `{ "message": "Check the oven", "minutes": 30 }`.',
	'settings.timerMessage': 'What Pixie should say.',
	'settings.timerMinutes': 'Minutes between reminders.',

	// Mascot
	'mascot.aria': 'Pixie, your code companion',
	'mascot.hide': 'Hide Pixie',
	'mascot.hello.morning': 'Good morning! Ready to code?',
	'mascot.hello.afternoon': 'Hi! Let\'s build something great.',
	'mascot.hello.evening': 'Good evening! I\'m right here with you.',
	'mascot.hello.night': 'Coding late? I\'ll keep you company.',
	'mascot.pet.1': 'Woof!',
	'mascot.pet.2': 'Hehe, that tickles!',
	'mascot.pet.3': 'You\'re doing great!',
	'mascot.pet.4': '*wags tail*',
	'mascot.pet.5': 'Treat? Treat!',
	'mascot.saved': 'Saved!',
	'mascot.cheer.1': "You're doing great!",
	'mascot.cheer.2': 'Cool code! 😎',
	'mascot.cheer.3': 'Look at you go!',
	'mascot.cheer.4': 'Nice work, keep it up!',
	'mascot.cheer.5': "I'm proud of you! 🐾",
	'mascot.cheer.6': 'This is looking good!',
	'mascot.cheer.7': 'Coding hero! 🦸',
	'mascot.cheer.8': "Woof! That's some nice code.",
	'mascot.cheer.9': "You've got this!",
	'mascot.cheer.10': 'Great focus! Remember to blink. 😉',
	'mascot.sleeping': 'Zzz...',

	// Walk mode
	'walk.on': 'Walk Mode is on. I\'ll remind you to drink water and take breaks.',
	'walk.off': 'Walk Mode is off.',
	'walk.water': 'Time for some water! 💧',
	'walk.break': 'Time for a break! Stretch your legs, I\'ll wait. 🐾',
	'walk.done': 'Done',
	'walk.later': 'In 5 minutes',
	'walk.status': 'Walk Mode',
	'walk.status.next': 'Next reminder in {0} min',
	'walk.status.paused': 'Walk Mode is off',
	'walk.pick.placeholder': 'Walk Mode',
	'walk.pick.turnOff': 'Turn Walk Mode off',
	'walk.pick.turnOn': 'Turn Walk Mode on',
	'walk.pick.timer': 'Start a timer...',
	'walk.pick.settings': 'Walk Mode settings...',
	'walk.timer.message': 'What should I remind you about?',
	'walk.timer.messagePlaceholder': 'Take the pizza out of the oven',
	'walk.timer.minutes': 'In how many minutes?',
	'walk.timer.invalid': 'Enter a number of minutes between 1 and 1440.',
	'walk.timer.set': 'Got it! I\'ll remind you in {0} min.',
	'walk.timer.default': 'Your timer is done! ⏰',
};

type PixieStringKey = keyof typeof en;

const es: Partial<Record<PixieStringKey, string>> = {
	'welcome.slogan': 'Pixie, tu fiel compañera de código',
	'welcome.announcements': 'Novedades de Pixie Code',
	'welcome.noAnnouncements': 'No hay novedades por ahora.',

	'language.menu': 'Idioma',
	'language.pick': 'Elige el idioma de la interfaz',
	'language.current': 'actual',

	'menu.pixie': 'Pixie',
	'command.category': 'Pixie',
	'command.toggleMascot': 'Mostrar a Pixie',
	'command.toggleWalkMode': 'Modo paseo',
	'command.walkModeSettings': 'Ajustes del modo paseo...',
	'command.newTimer': 'Nuevo temporizador...',
	'command.pet': 'Acariciar a Pixie',
	'command.openAI': 'Chat de Pixie AI',
	'command.selectLanguage': 'Elegir idioma de la interfaz',

	'settings.title': 'Pixie',
	'settings.mascot': 'Muestra a Pixie, la compañera animada, en la esquina inferior derecha del editor.',
	'settings.encouragement': 'Pixie te dice algo bonito de vez en cuando mientras programas.',
	'settings.walkMode': 'Modo paseo: recordatorios amables para beber agua y tomar descansos.',
	'settings.water': 'Recordarme beber agua.',
	'settings.waterMinutes': 'Minutos entre recordatorios de agua.',
	'settings.break': 'Recordarme tomar un descanso y estirarme.',
	'settings.breakMinutes': 'Minutos entre recordatorios de descanso.',
	'settings.timers': 'Tus propios recordatorios que se repiten, por ejemplo `{ "message": "Revisar el horno", "minutes": 30 }`.',
	'settings.timerMessage': 'Lo que Pixie debe decir.',
	'settings.timerMinutes': 'Minutos entre recordatorios.',

	'mascot.aria': 'Pixie, tu compañera de código',
	'mascot.hide': 'Ocultar a Pixie',
	'mascot.hello.morning': '¡Buenos días! ¿Listo para programar?',
	'mascot.hello.afternoon': '¡Hola! Vamos a crear algo genial.',
	'mascot.hello.evening': '¡Buenas tardes! Aquí estoy contigo.',
	'mascot.hello.night': '¿Programando de noche? Te hago compañía.',
	'mascot.pet.1': '¡Guau!',
	'mascot.pet.2': '¡Jiji, me haces cosquillas!',
	'mascot.pet.3': '¡Lo estás haciendo genial!',
	'mascot.pet.4': '*mueve la cola*',
	'mascot.pet.5': '¿Premio? ¡Premio!',
	'mascot.saved': '¡Guardado!',
	'mascot.cheer.1': '¡Vas muy bien!',
	'mascot.cheer.2': '¡Qué código tan cool! 😎',
	'mascot.cheer.3': '¡Mira cómo avanzas!',
	'mascot.cheer.4': '¡Buen trabajo, sigue así!',
	'mascot.cheer.5': '¡Estoy orgullosa de ti! 🐾',
	'mascot.cheer.6': '¡Esto se ve muy bien!',
	'mascot.cheer.7': '¡Eres un héroe del código! 🦸',
	'mascot.cheer.8': '¡Guau! Qué buen código.',
	'mascot.cheer.9': '¡Tú puedes!',
	'mascot.cheer.10': '¡Qué concentración! Acuérdate de parpadear. 😉',
	'mascot.sleeping': 'Zzz...',

	'walk.on': 'Modo paseo activado. Te recordaré beber agua y tomar descansos.',
	'walk.off': 'Modo paseo desactivado.',
	'walk.water': '¡Hora de tomar agua! 💧',
	'walk.break': '¡Hora de un descanso! Estira las piernas, yo te espero. 🐾',
	'walk.done': 'Hecho',
	'walk.later': 'En 5 minutos',
	'walk.status': 'Modo paseo',
	'walk.status.next': 'Próximo recordatorio en {0} min',
	'walk.status.paused': 'El modo paseo está desactivado',
	'walk.pick.placeholder': 'Modo paseo',
	'walk.pick.turnOff': 'Desactivar el modo paseo',
	'walk.pick.turnOn': 'Activar el modo paseo',
	'walk.pick.timer': 'Iniciar un temporizador...',
	'walk.pick.settings': 'Ajustes del modo paseo...',
	'walk.timer.message': '¿De qué te recuerdo?',
	'walk.timer.messagePlaceholder': 'Sacar la pizza del horno',
	'walk.timer.minutes': '¿En cuántos minutos?',
	'walk.timer.invalid': 'Escribe un número de minutos entre 1 y 1440.',
	'walk.timer.set': '¡Entendido! Te aviso en {0} min.',
	'walk.timer.default': '¡Tu temporizador terminó! ⏰',
};

const isSpanish = /^es\b/i.test(language);

/** Pixie's text for `key` in the current display language, with `{0}`, `{1}`... replaced by `args`. */
export function pixieText(key: PixieStringKey, ...args: (string | number)[]): string {
	const text = (isSpanish ? es[key] : undefined) ?? en[key];
	return args.length ? text.replace(/\{(\d+)\}/g, (match, index) => String(args[Number(index)] ?? match)) : text;
}
