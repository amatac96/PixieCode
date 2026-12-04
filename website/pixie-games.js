// Pixie Code website: Pixie's games in pixel art, shared by the editor preview on
// the main page (main.js) and the phone page (pixie/). PixieGames.create() puts
// Pixie on a stage and returns play(name) for ball, treat, trick, nap, butterfly,
// dance, hide and pet. One game at a time; with reduced motion each game is a
// still frame and a bubble; everything waits while the tab is hidden.

(function () {
	'use strict';

	const RUN = ['run1', 'run2', 'run3', 'run4'];

	// draws a sprite (rows of palette letters, '.' is transparent) at `size` device pixels per pixel
	function paintRows(target, rows, size, flip) {
		const palette = window.PIXIE_SPRITES.palette;
		const context = target.getContext('2d');
		const width = rows[0].length;
		context.clearRect(0, 0, target.width, target.height);
		for (let y = 0; y < rows.length; y++) {
			for (let x = 0; x < width; x++) {
				const color = palette[rows[y][x]];
				if (color) {
					context.fillStyle = color;
					context.fillRect(Math.round((flip ? width - 1 - x : x) * size), Math.round(y * size), Math.ceil(size), Math.ceil(size));
				}
			}
		}
	}

	// sizes a canvas for a sprite at `scale` CSS pixels per pixel, crisp on high density screens, and paints it
	function paintSprite(target, rows, scale, flip = false) {
		const ratio = window.devicePixelRatio || 1;
		target.width = Math.round(rows[0].length * scale * ratio);
		target.height = Math.round(rows.length * scale * ratio);
		target.style.width = `${rows[0].length * scale}px`;
		target.style.height = `${rows.length * scale}px`;
		paintRows(target, rows, scale * ratio, flip);
	}

	// resolves once the tab is visible again (right away when it already is)
	function visible() {
		return new Promise(resolve => {
			if (!document.hidden) { resolve(); return; }
			const listener = () => {
				if (!document.hidden) {
					document.removeEventListener('visibilitychange', listener);
					resolve();
				}
			};
			document.addEventListener('visibilitychange', listener);
		});
	}

	// setTimeout as a promise that also holds still while the tab is hidden
	const wait = ms => new Promise(resolve => setTimeout(resolve, ms)).then(visible);

	/**
	 * options: stage, canvas (Pixie), buttons (disabled while a game plays), t (i18n),
	 * scale (number, or a function of the stage returning one), floor (px, or a
	 * function of the stage), onPlay(name) called when a game starts.
	 */
	function create(options) {
		const SPRITES = window.PIXIE_SPRITES;
		const { stage, canvas } = options;
		const buttons = options.buttons || [];
		const t = options.t || (key => key);
		const W = SPRITES.frames.stand[0].length;
		const H = SPRITES.frames.stand.length;
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const value = option => typeof option === 'function' ? option(stage) : option;

		let SCALE = 3;
		let u = 1;          // pixel offsets are designed at scale 3: u scales them
		let SPRITE_W = 0;
		let SPRITE_H = 0;
		let floor = 8;
		let x = 0;
		let faceLeft = false;
		let frame = 'sit';
		let lift = 0;
		let busy = false;
		let idleToken = 0;
		let resizePending = false;

		function measure() {
			SCALE = value(options.scale) || 3;
			u = SCALE / 3;
			SPRITE_W = W * SCALE;
			SPRITE_H = H * SCALE;
			floor = value(options.floor) ?? 8;
		}

		function show(name, at = x, left = faceLeft, up = 0) {
			x = at;
			faceLeft = left;
			frame = name;
			lift = up;
			canvas.style.left = `${Math.round(at)}px`;
			canvas.style.bottom = `${Math.round(floor + up)}px`;
			paintSprite(canvas, SPRITES.frames[name], SCALE, left);
		}

		const maxX = () => Math.max(0, stage.clientWidth - SPRITE_W - 8 * u);
		const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

		// a small sprite of its own (ball, butterfly, note) on the stage
		function prop(rows, className) {
			const element = document.createElement('canvas');
			element.className = `prop ${className}`;
			element.setAttribute('aria-hidden', 'true');
			Object.assign(element.style, { position: 'absolute', imageRendering: 'pixelated', pointerEvents: 'none', cursor: 'default', filter: 'none' });
			paintSprite(element, rows, SCALE);
			stage.append(element);
			return element;
		}

		function place(element, left, bottom) {
			element.style.left = `${Math.round(left)}px`;
			element.style.bottom = `${Math.round(bottom)}px`;
		}

		function say(text, ms = 1600) {
			const bubble = document.createElement('div');
			bubble.className = 'bubble';
			bubble.setAttribute('role', 'status');
			bubble.textContent = text;
			bubble.style.bottom = `${Math.round(floor + SPRITE_H + 6 * u)}px`;
			stage.append(bubble);
			// centred over her head, but kept inside the stage
			const half = bubble.offsetWidth / 2;
			const center = x + SPRITE_W / 2;
			bubble.style.left = `${Math.round(half * 2 + 8 < stage.clientWidth ? clamp(center, half + 4, stage.clientWidth - half - 4) : center)}px`;
			setTimeout(() => bubble.remove(), ms);
		}

		// something that floats up from her and fades away (hearts, music notes)
		function float(element, left, bottom, rise, ms) {
			place(element, left, bottom);
			element.style.pointerEvents = 'none';
			stage.append(element);
			const drift = (Math.random() - 0.5) * 24 * u;
			if (!element.animate) { setTimeout(() => element.remove(), ms); return; }
			const animation = element.animate([
				{ transform: 'translate(0, 0)', opacity: 0 },
				{ transform: `translate(${drift / 3}px, ${-rise * 0.2}px)`, opacity: 1, offset: 0.15 },
				{ transform: `translate(${drift}px, ${-rise}px)`, opacity: 0 },
			], { duration: ms, easing: 'ease-out' });
			animation.onfinish = () => element.remove();
			animation.oncancel = () => element.remove();
		}

		function heart() {
			const element = document.createElement('span');
			element.className = 'heart';
			element.setAttribute('aria-hidden', 'true');
			element.textContent = '💕';
			Object.assign(element.style, { position: 'absolute', fontSize: `${Math.round(Math.min(40, 16 * u))}px`, lineHeight: '1' });
			float(element, x + SPRITE_W * (faceLeft ? 0.3 : 0.6), floor + SPRITE_H * 0.8, 50 * u, 1200);
		}

		function note() {
			const element = prop(SPRITES.note, 'note');
			element.remove();
			float(element, x + SPRITE_W * (0.15 + Math.random() * 0.7), floor + SPRITE_H * 0.85, 46 * u, 1300);
		}

		async function loop(frames, times, ms) {
			for (let i = 0; i < times; i++) {
				show(frames[i % frames.length]);
				await wait(ms);
			}
		}

		async function run(to, carry = false, token = undefined, step = 9) {
			const from = x;
			const left = to < from;
			const steps = Math.max(1, Math.round(Math.abs(to - from) / (step * u)));
			for (let i = 0; i <= steps; i++) {
				if (token !== undefined && token !== idleToken) { return; } // a game started
				show(carry && i % 2 ? 'catch' : RUN[i % 4], from + (to - from) * i / steps, left, i % 2 ? 2 * u : 0);
				await wait(50);
			}
		}

		async function hop(lifts, ms, name = 'jump') {
			for (const up of lifts) {
				show(up ? name : 'stand', x, faceLeft, up * u);
				await wait(ms);
			}
		}

		// {{{ games

		const games = {
			async ball() {
				const start = x;
				const toRight = start < stage.clientWidth / 2;
				const target = toRight ? maxX() - 10 * u : 10 * u;
				show('sit', start, !toRight);
				say(t('say.ballGo'), 1300);
				await wait(450);

				const ball = prop(SPRITES.ball, 'ball');
				const ballEnd = toRight ? target + SPRITE_W - 6 * u : target;
				const flight = (async () => {
					const from = start + SPRITE_W / 2;
					for (let i = 0; i <= 45; i++) {
						const p = i / 45;
						const height = Math.abs(Math.sin(p * Math.PI * 2.5)) * 90 * u * (1 - p * 0.7);
						place(ball, from + (ballEnd - from) * p, floor + 2 * u + height);
						await wait(20);
					}
				})();

				await wait(200);
				await run(target);
				await flight;
				for (const up of [6, 14, 18]) { show('jump', target, !toRight, up * u); await wait(60); }
				ball.remove();
				show('catch', target, !toRight, 14 * u); await wait(220);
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
							await hop([0, 10, 20, 26, 20, 10, 0], 65);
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
			async butterfly() {
				const width = stage.clientWidth;
				const bw = 7 * SCALE;
				const nearLeft = x + SPRITE_W / 2 < width / 2;
				const butterfly = prop(SPRITES.butterfly[0], 'butterfly');
				let bx = nearLeft ? -bw : width;
				let by = floor + SPRITE_H * 1.05;
				let flying = true;
				const bodyCenter = () => bx + bw / 2;
				const lookAt = () => bodyCenter() < x + SPRITE_W / 2;
				place(butterfly, bx, by);

				const flapping = (async () => {
					for (let open = 1; flying; open ^= 1) {
						paintRows(butterfly, SPRITES.butterfly[open ? 0 : 1], SCALE * (window.devicePixelRatio || 1), false);
						await wait(150);
					}
				})();
				async function fly(toX, toY, ms, wave) {
					const fromX = bx;
					const fromY = by;
					const steps = Math.max(1, Math.round(ms / 30));
					for (let i = 1; i <= steps; i++) {
						const p = i / steps;
						bx = fromX + (toX - fromX) * p;
						by = fromY + (toY - fromY) * p + Math.sin(p * Math.PI * 3) * wave;
						place(butterfly, bx, by);
						await wait(30);
					}
				}

				try {
					// it flutters in over her head...
					show('sit', x, !nearLeft);
					await fly(x + SPRITE_W / 2 - bw / 2, floor + SPRITE_H * 1.1, 1000, 10 * u);
					show('sit', x, lookAt());
					say(t('say.butterfly'), 1300);
					await wait(400);

					// ...and off across the stage, with Pixie running after it
					const goalCenter = nearLeft ? width * 0.78 : width * 0.22;
					const target = clamp(goalCenter - SPRITE_W * (nearLeft ? 0.72 : 0.28), 0, maxX());
					const runMs = (Math.max(1, Math.round(Math.abs(target - x) / (12 * u))) + 1) * 50;
					await Promise.all([
						fly(goalCenter - bw / 2, floor + SPRITE_H * 0.95, Math.max(900, runMs), 16 * u),
						run(target, false, undefined, 12),
					]);

					// two jumps, and it dodges both
					for (let n = 0; n < 2; n++) {
						show('stand', x, lookAt());
						await Promise.all([
							hop([8, 16, 22, 22, 16, 8, 0], 65),
							(async () => { await wait(120); await fly(bx + (n ? -1 : 1) * 14 * u, by + 14 * u, 240, 0); })(),
						]);
						await fly(bx, by - 10 * u, 220, 0);
					}

					// up and away
					await fly(bx + (nearLeft ? 1 : -1) * 50 * u, stage.clientHeight + 10, 900, 10 * u);
				} finally {
					flying = false;
					await flapping;
					butterfly.remove();
				}
				show('sit');
				say(t('say.butterflyMiss'), 1600);
				await loop(['sit', 'wag'], 4, 260);
			},
			async dance() {
				say(t('say.dance'), 1800);
				let dancing = true;
				const notes = (async () => {
					while (dancing) { note(); await wait(420); }
				})();
				// spin
				for (let i = 0; i < 8; i++) { show(i % 4 < 2 ? 'stand' : 'run2', x, i % 2 === 0); await wait(120); }
				// two small jumps
				for (let n = 0; n < 2; n++) { await hop([0, 8, 14, 8, 0], 70); await wait(100); }
				// paw, then a happy wiggle
				await loop(['sit', 'paw', 'sit', 'paw'], 4, 260);
				await loop(['wag', 'happy'], 6, 230);
				dancing = false;
				await notes;
				show('sit');
			},
			async hide() {
				show('sit');
				say(t('say.hideCount'), 1500);
				await wait(1300);
				const width = stage.clientWidth;
				const outRight = x + SPRITE_W / 2 >= width / 2;
				await run(outRight ? width + 4 * u : -SPRITE_W - 4 * u, false, undefined, 16);
				await wait(1500);
				// back in from the other side
				show('run1', outRight ? -SPRITE_W - 4 * u : width + 4 * u, outRight);
				await run((width - SPRITE_W) / 2, false, undefined, 14);
				say(t('say.hideFound'), 1600);
				await loop(['happy', 'wag'], 6, 240);
				show('sit');
			},
			async pet() {
				say(t('say.pet'), 1500);
				heart();
				await loop(['happy', 'wag', 'happy'], 3, 230);
				heart();
				await loop(['wag', 'happy', 'wag'], 3, 230);
				show('sit');
			},
		};

		const stills = {
			ball: 'say.ball', treat: 'say.yum', trick: 'say.paw', butterfly: 'say.butterflyMiss',
			dance: 'say.dance', hide: 'say.hideFound', pet: 'say.pet',
		};

		async function play(name) {
			if (busy || !games[name]) { return; }
			busy = true;
			idleToken++;
			buttons.forEach(button => button.disabled = true);
			if (options.onPlay) { options.onPlay(name); }
			try {
				if (reducedMotion) {
					show(name === 'nap' ? 'sleep' : 'happy');
					say(name === 'nap' ? 'Zzz...' : t(stills[name]), 1800);
					await wait(1800);
				} else {
					await games[name]();
				}
			} finally {
				busy = false;
				buttons.forEach(button => button.disabled = false);
				if (resizePending) { resize(); }
				idle();
			}
		}

		// }}}

		// Pixie wanders around while nobody plays with her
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

		// a new stage size (or screen) may mean a new scale: applied between games
		function resize() {
			if (busy) { resizePending = true; return; }
			resizePending = false;
			const before = SPRITE_W;
			const center = x + SPRITE_W / 2;
			measure();
			const at = before !== SPRITE_W ? center - SPRITE_W / 2 : x;
			show(frame, clamp(at, 0, maxX()), faceLeft, lift);
		}

		measure();
		window.addEventListener('resize', resize);

		return {
			play,
			say,
			get busy() { return busy; },
			// first appearance: `at` is a fraction of the stage width, or 'center'
			start(at = 'center', left = false) {
				show('sit', at === 'center' ? maxX() / 2 + 4 * u : Math.min(maxX(), stage.clientWidth * at), left);
				idle();
			},
		};
	}

	window.PixieGames = { create, paintSprite };
}());
