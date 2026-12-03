// Pixie Code website: Pixie playing in the editor preview, and download links
// for the latest release (picked from the GitHub API, with the releases page as
// the fallback).

(function () {
	'use strict';

	const REPO = 'amatac96/PixieCode';
	const i18n = window.pixieI18n || { t: key => key, onChange() { } };
	const t = (key, ...args) => i18n.t(key, ...args);

	// {{{ downloads

	const ASSETS = {
		'win-user': /UserSetup-x64-.*\.exe$/,
		'win-system': /^PixieCodeSetup-x64-.*\.exe$/,
		'win-zip': /-win32-x64-.*\.zip$/,
		'mac-arm': /\.arm64\..*\.dmg$/,
		'mac-intel': /\.x64\..*\.dmg$/,
		'linux-deb': /_amd64\.deb$/,
		'linux-rpm': /\.x86_64\.rpm$/,
		'linux-appimage': /x86_64\.AppImage$/,
		'linux-tar': /-linux-x64-.*\.tar\.gz$/,
	};

	function detectOs() {
		const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
		const agent = navigator.userAgent || '';
		if (/win/i.test(platform) || /Windows/.test(agent)) { return 'windows'; }
		if (/mac/i.test(platform) || /Mac OS X/.test(agent)) { return /iPhone|iPad/.test(agent) ? '' : 'mac'; }
		if (/linux/i.test(platform) || /Linux/.test(agent)) { return /Android/.test(agent) ? '' : 'linux'; }
		return '';
	}

	const os = detectOs();
	const heroButton = document.getElementById('hero-download');
	const osNames = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };
	let latestVersion = '';
	// texts that depend on the system and the version, again whenever the language changes
	function dynamicTexts() {
		heroButton.textContent = os ? t('hero.downloadFor', osNames[os]) : t('hero.download');
		document.getElementById('hero-version').textContent = latestVersion ? t('hero.version', latestVersion) : 'Windows · macOS · Linux';
		document.getElementById('download-version').textContent = latestVersion ? t('download.leadVersion', latestVersion) : t('download.lead');
	}
	i18n.onChange(dynamicTexts);
	dynamicTexts();
	if (os) {
		document.querySelector(`.download[data-os="${os}"]`)?.classList.add('mine');
	}

	fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
		.then(response => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
		.then(release => {
			const assets = release.assets || [];
			const find = key => assets.find(asset => ASSETS[key].test(asset.name));
			for (const link of document.querySelectorAll('[data-asset]')) {
				const asset = find(link.dataset.asset);
				if (asset) {
					link.href = asset.browser_download_url;
				}
			}
			latestVersion = release.tag_name;
			dynamicTexts();

			// the big button downloads straight away for your system
			// (browsers don't say Apple Silicon or Intel: most Macs today are Apple Silicon)
			const direct = { windows: 'win-user', mac: 'mac-arm', linux: 'linux-deb' }[os];
			const asset = direct && find(direct);
			if (asset) {
				heroButton.href = asset.browser_download_url;
			}
		})
		.catch(() => { /* no release yet, or offline: the links go to the releases page */ });

	// }}}

	// {{{ cards slide in once as they scroll into view (hidden only when this can show them)

	if ('IntersectionObserver' in window) {
		const observer = new IntersectionObserver(entries => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					const element = entry.target;
					element.classList.add('visible');
					observer.unobserve(element);
					// once in, hover effects get their own quick transitions back
					setTimeout(() => { element.style.transitionDelay = ''; element.classList.add('revealed'); }, 900);
				}
			}
		}, { threshold: 0.12 });
		document.querySelectorAll('.reveal').forEach((element, index) => {
			element.style.transitionDelay = `${(index % 3) * 80}ms`;
			observer.observe(element);
		});
		document.documentElement.classList.add('reveal-ready');
	}

	// }}}

	// {{{ Pixie in pixel art

	const SPRITES = window.PIXIE_SPRITES;
	const stage = document.getElementById('stage');
	const canvas = document.getElementById('pixie');
	if (!SPRITES || !stage || !canvas) { return; }

	const SCALE = 3;
	const W = SPRITES.frames.stand[0].length;
	const H = SPRITES.frames.stand.length;
	const SPRITE_W = W * SCALE;
	const SPRITE_H = H * SCALE;
	const RUN = ['run1', 'run2', 'run3', 'run4'];
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const buttons = document.querySelectorAll('.play-buttons button');

	const ratio = window.devicePixelRatio || 1;
	canvas.width = Math.round(SPRITE_W * ratio);
	canvas.height = Math.round(SPRITE_H * ratio);
	const ctx = canvas.getContext('2d');

	function paint(target, context, rows, flip) {
		const size = SCALE * ratio;
		const width = rows[0].length;
		context.clearRect(0, 0, target.width, target.height);
		for (let y = 0; y < rows.length; y++) {
			for (let x = 0; x < width; x++) {
				const color = SPRITES.palette[rows[y][x]];
				if (color) {
					context.fillStyle = color;
					context.fillRect(Math.round((flip ? width - 1 - x : x) * size), Math.round(y * size), Math.ceil(size), Math.ceil(size));
				}
			}
		}
	}

	let x = 0;
	let faceLeft = false;
	let busy = false;
	let idleToken = 0;

	function show(frame, at = x, left = faceLeft, lift = 0) {
		x = at;
		faceLeft = left;
		canvas.style.left = `${Math.round(at)}px`;
		canvas.style.bottom = `${8 + lift}px`;
		paint(canvas, ctx, SPRITES.frames[frame], left);
	}

	const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
	const maxX = () => Math.max(0, stage.clientWidth - SPRITE_W - 8);

	function say(text, ms = 1600) {
		const bubble = document.createElement('div');
		bubble.className = 'bubble';
		bubble.textContent = text;
		bubble.style.left = `${Math.round(x + SPRITE_W / 2)}px`;
		bubble.style.bottom = `${SPRITE_H + 14}px`;
		stage.append(bubble);
		setTimeout(() => bubble.remove(), ms);
	}

	async function loop(frames, times, ms) {
		for (let i = 0; i < times; i++) {
			show(frames[i % frames.length]);
			await wait(ms);
		}
	}

	async function run(to, carry = false, token = undefined) {
		const from = x;
		const left = to < from;
		const steps = Math.max(1, Math.round(Math.abs(to - from) / 9));
		for (let i = 0; i <= steps; i++) {
			if (token !== undefined && token !== idleToken) { return; } // a game started
			show(carry && i % 2 ? 'catch' : RUN[i % 4], from + (to - from) * i / steps, left, i % 2 ? 2 : 0);
			await wait(50);
		}
	}

	// {{{ games

	const games = {
		async ball() {
			const start = x;
			const toRight = start < stage.clientWidth / 2;
			const target = toRight ? maxX() - 10 : 10;
			show('sit', start, !toRight);
			say(t('say.ballGo'), 1300);
			await wait(450);

			const ball = document.createElement('canvas');
			ball.className = 'ball';
			ball.width = Math.round(5 * SCALE * ratio);
			ball.height = Math.round(5 * SCALE * ratio);
			paint(ball, ball.getContext('2d'), SPRITES.ball, false);
			stage.append(ball);
			const ballEnd = toRight ? target + SPRITE_W - 6 : target;
			const flight = (async () => {
				const from = start + SPRITE_W / 2;
				for (let i = 0; i <= 45; i++) {
					const t = i / 45;
					const height = Math.abs(Math.sin(t * Math.PI * 2.5)) * 90 * (1 - t * 0.7);
					ball.style.left = `${Math.round(from + (ballEnd - from) * t)}px`;
					ball.style.bottom = `${Math.round(10 + height)}px`;
					await wait(20);
				}
			})();

			await wait(200);
			await run(target);
			await flight;
			for (const lift of [6, 14, 18]) { show('jump', target, !toRight, lift); await wait(60); }
			ball.remove();
			show('catch', target, !toRight, 14); await wait(220);
			show('catch', target, !toRight, 0); await wait(300);
			await run(start, true);
			say(t('say.ballAgain'), 1500);
			await loop(['wag', 'sit'], 6, 250);
		},
		async treat() {
			say(t('say.treat'), 1400);
			await loop(['stand', 'eat'], 6, 280);
			say(t('say.treatHappy'), 1500);
			await loop(['wag', 'happy'], 6, 260);
		},
		async trick() {
			const tricks = [
				async () => { say(t('say.paw')); await loop(['sit', 'paw', 'paw', 'wag'], 8, 300); },
				async () => {
					say(t('say.jump'));
					for (let n = 0; n < 2; n++) {
						for (const lift of [0, 10, 20, 26, 20, 10, 0]) { show(lift ? 'jump' : 'stand', x, faceLeft, lift); await wait(65); }
						await wait(200);
					}
				},
				async () => {
					say(t('say.spin'));
					for (let i = 0; i < 10; i++) { show(i % 4 < 2 ? 'stand' : 'run2', x, i % 2 === 0); await wait(110); }
				},
				async () => { say(t('say.woof')); await loop(['sit', 'happy', 'sit', 'happy'], 6, 220); },
			];
			await tricks[Math.floor(Math.random() * tricks.length)]();
		},
		async nap() {
			say(t('say.napStart'), 1800);
			show('lie');
			await wait(1000);
			await loop(['lie', 'sleep'], 8, 700);
			show('blink'); await wait(300);
			say(t('say.napWake'), 1600);
			await loop(['stand', 'wag'], 4, 250);
		},
	};

	async function play(name) {
		if (busy) { return; }
		busy = true;
		idleToken++;
		buttons.forEach(button => button.disabled = true);
		try {
			if (reducedMotion) {
				show(name === 'nap' ? 'sleep' : 'happy');
				say({ ball: t('say.ball'), treat: t('say.yum'), trick: t('say.paw'), nap: 'Zzz...' }[name], 1800);
				await wait(1800);
			} else {
				await games[name]();
			}
		} finally {
			busy = false;
			buttons.forEach(button => button.disabled = false);
			idle();
		}
	}

	// }}}

	// Pixie wanders around the editor while nobody plays with her
	async function idle() {
		const token = ++idleToken;
		show('sit');
		if (reducedMotion) { return; }
		while (token === idleToken) {
			await wait(1800 + Math.random() * 2600);
			if (token !== idleToken) { return; }
			const choice = Math.random();
			if (choice < 0.5) {
				await run(Math.random() * maxX(), false, token);
				if (token !== idleToken) { return; }
				show('sit');
			} else if (choice < 0.8) {
				for (let i = 0; i < 4 && token === idleToken; i++) { show(i % 2 ? 'wag' : 'sit'); await wait(250); }
			} else {
				show('blink'); await wait(220);
				if (token === idleToken) { show('sit'); }
			}
		}
	}

	canvas.addEventListener('click', () => play('ball'));
	buttons.forEach(button => button.addEventListener('click', () => play(button.dataset.play)));
	window.addEventListener('resize', () => { if (!busy && x > maxX()) { show('sit', maxX()); } });

	show('sit', Math.min(maxX(), stage.clientWidth * 0.62), true);
	idle();

	// }}}
}());
