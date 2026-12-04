// Pixie on your phone: puts Pixie in her room, big and crisp, wires the toy
// buttons to the shared games (../pixie-games.js), petting when you tap her, the
// "treats today" counter, and the service worker that makes it work offline.

(function () {
	'use strict';

	const i18n = window.pixieI18n || { t: key => key, onChange() { } };
	const t = (key, ...args) => i18n.t(key, ...args);

	// {{{ treats today (kept in this browser, starts again every day)

	const TREATS_KEY = 'pixie-treats';
	const treatsText = document.getElementById('treats');

	function today() {
		const now = new Date();
		return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
	}

	let treats = { day: today(), count: 0 };
	try {
		const saved = JSON.parse(localStorage.getItem(TREATS_KEY) || 'null');
		if (saved && saved.day === treats.day && Number.isFinite(saved.count)) { treats = saved; }
	} catch { /* nothing saved, or private mode */ }

	function showTreats() {
		if (treats.day !== today()) { treats = { day: today(), count: 0 }; }
		treatsText.textContent = t('pixie.treats', treats.count);
	}

	function addTreat() {
		showTreats();
		treats.count++;
		try { localStorage.setItem(TREATS_KEY, JSON.stringify(treats)); } catch { /* private mode: not remembered */ }
		showTreats();
	}

	i18n.onChange(showTreats);
	showTreats();
	document.addEventListener('visibilitychange', () => { if (!document.hidden) { showTreats(); } });

	// }}}

	// {{{ Pixie

	const stage = document.getElementById('stage');
	const canvas = document.getElementById('pixie');
	const buttons = document.querySelectorAll('.toys button');
	if (window.PIXIE_SPRITES && window.PixieGames && stage && canvas) {
		const pixie = window.PixieGames.create({
			stage,
			canvas,
			buttons,
			t,
			// about two thirds of the room's width, in whole pixels so she stays crisp
			scale: room => Math.max(3, Math.min(Math.round(room.clientWidth * 0.66 / 34), Math.floor(room.clientHeight * 0.5 / 26))),
			floor: room => Math.round(room.clientHeight * 0.11),
			onPlay: name => { if (name === 'treat') { addTreat(); } },
		});

		canvas.addEventListener('click', () => pixie.play('pet'));
		canvas.addEventListener('keydown', event => {
			if (event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				pixie.play('pet');
			}
		});
		buttons.forEach(button => button.addEventListener('click', () => pixie.play(button.dataset.play)));
		pixie.start('center');
	}

	// }}}

	// works offline and installs like an app
	if ('serviceWorker' in navigator) {
		window.addEventListener('load', () => {
			navigator.serviceWorker.register('sw.js', { scope: './' }).catch(() => { /* still works online */ });
		});
	}
}());
