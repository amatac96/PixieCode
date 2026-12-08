/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: playing with Pixie. For a game the corner avatar turns into Pixie in
// pixel art (pixieSprites.ts), who runs along the bottom of the editor, catches the
// ball, eats her treat, does tricks or naps, and then turns back into the avatar.

import { $, append } from '../../../../base/browser/dom.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { pixieText } from '../common/pixieStrings.js';
import { PIXIE_BALL, PIXIE_BUTTERFLY, PIXIE_FRAMES, PIXIE_NOTE, PIXIE_PALETTE, PixieFrame } from './pixieSprites.js';

export type PixieGame = 'pet' | 'ball' | 'treat' | 'trick' | 'nap' | 'butterfly' | 'dance' | 'hide' | 'arrive';

export interface IPixiePlayHooks {
	/** Gives Pixie a treat and returns how many she got today. */
	giveTreat(): number;
}

const SCALE = 3;
const FRAME_WIDTH = PIXIE_FRAMES.stand[0].length;
const FRAME_HEIGHT = PIXIE_FRAMES.stand.length;
const SPRITE_WIDTH = FRAME_WIDTH * SCALE;
const SPRITE_HEIGHT = FRAME_HEIGHT * SCALE;
const BALL_SIZE = PIXIE_BALL.length * SCALE;
const AVATAR_RIGHT = 22 + 24; // center of the 48px avatar, 22px from the right edge
const RUN: PixieFrame[] = ['run1', 'run2', 'run3', 'run4'];
const NAP_LIMIT_MS = 2 * 60 * 1000;

class Cancelled extends Error { }

function paint(canvas: HTMLCanvasElement, rows: readonly string[], flip: boolean): void {
	const ratio = mainWindow.devicePixelRatio || 1;
	const size = SCALE * ratio;
	const width = rows[0].length;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		return;
	}
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	for (let y = 0; y < rows.length; y++) {
		for (let x = 0; x < width; x++) {
			const color = PIXIE_PALETTE[rows[y][x]];
			if (color) {
				ctx.fillStyle = color;
				ctx.fillRect(Math.round((flip ? width - 1 - x : x) * size), Math.round(y * size), Math.ceil(size), Math.ceil(size));
			}
		}
	}
}

function makeCanvas(parent: HTMLElement, className: string, columns: number, rows: number): HTMLCanvasElement {
	const ratio = mainWindow.devicePixelRatio || 1;
	const canvas = append(parent, $(`canvas.${className}`)) as HTMLCanvasElement;
	canvas.width = Math.round(columns * SCALE * ratio);
	canvas.height = Math.round(rows * SCALE * ratio);
	canvas.style.width = `${columns * SCALE}px`;
	canvas.style.height = `${rows * SCALE}px`;
	return canvas;
}

export class PixiePlayground {

	private readonly layer: HTMLElement;
	private readonly sprite: HTMLCanvasElement;
	private bubble: HTMLElement | undefined;
	private cancelled = false;
	private wake: (() => void) | undefined;

	constructor(container: HTMLElement, private readonly hooks: IPixiePlayHooks) {
		this.layer = append(container, $('.pixie-play', { 'aria-hidden': 'true' }));
		this.sprite = makeCanvas(this.layer, 'pixie-sprite', FRAME_WIDTH, FRAME_HEIGHT);
		this.sprite.style.display = 'none';
	}

	/** Plays a game. Resolves when Pixie is back in her corner (or the game was cancelled). */
	async play(game: PixieGame): Promise<void> {
		try {
			// she runs in on "arrive"; every other game starts with the avatar turning into her
			if (game !== 'arrive') {
				await this.puff(this.home());
			}
			switch (game) {
				case 'pet': await this.pet(); break;
				case 'ball': await this.ball(); break;
				case 'treat': await this.treat(); break;
				case 'trick': await this.trick(); break;
				case 'nap': await this.nap(); break;
				case 'butterfly': await this.butterfly(); break;
				case 'dance': await this.dance(); break;
				case 'hide': await this.hideAndSeek(); break;
				case 'arrive': await this.arrive(); break;
			}
			await this.puff(this.home());
		} catch (error) {
			if (!(error instanceof Cancelled)) {
				throw error;
			}
		}
	}

	/** Stops the game right away (Pixie was hidden or the window is closing). */
	dispose(): void {
		this.cancelled = true;
		this.wake?.();
		this.layer.remove();
	}

	/** Wakes Pixie from her nap. */
	activity(): void {
		this.wake?.();
	}

	// {{{ drawing helpers

	private home(): number {
		return Math.max(0, this.layer.clientWidth - AVATAR_RIGHT - SPRITE_WIDTH / 2);
	}

	private show(frame: PixieFrame, x: number, faceLeft: boolean, lift = 0): void {
		this.sprite.style.display = 'block';
		this.sprite.style.left = `${Math.round(x)}px`;
		this.sprite.style.bottom = `${lift}px`;
		paint(this.sprite, PIXIE_FRAMES[frame], faceLeft);
	}

	private hide(): void {
		this.sprite.style.display = 'none';
	}

	private say(text: string, x: number, duration = 1600): void {
		this.bubble?.remove();
		const bubble = this.bubble = append(this.layer, $('.pixie-play-bubble'));
		bubble.textContent = text;
		bubble.style.left = `${Math.round(x + SPRITE_WIDTH / 2)}px`;
		bubble.style.bottom = `${SPRITE_HEIGHT + 6}px`;
		mainWindow.setTimeout(() => bubble.remove(), duration);
	}

	private async puff(x: number): Promise<void> {
		const puff = append(this.layer, $('.pixie-puff'));
		puff.style.left = `${Math.round(x + SPRITE_WIDTH / 2 - 35)}px`;
		puff.style.bottom = `${Math.round(SPRITE_HEIGHT / 2 - 35)}px`;
		mainWindow.setTimeout(() => puff.remove(), 500);
		// the avatar and the sprite swap in the middle of the puff
		if (this.sprite.style.display === 'none') {
			await this.wait(150);
			this.show('stand', x, true);
		} else {
			await this.wait(120);
			this.hide();
			await this.wait(150);
		}
	}

	private wait(ms: number): Promise<void> {
		return new Promise((resolve, reject) => {
			if (this.cancelled) {
				reject(new Cancelled());
				return;
			}
			mainWindow.setTimeout(() => this.cancelled ? reject(new Cancelled()) : resolve(), ms);
		});
	}

	private async loop(frames: PixieFrame[], x: number, faceLeft: boolean, times: number, ms: number): Promise<void> {
		for (let i = 0; i < times; i++) {
			this.show(frames[i % frames.length], x, faceLeft);
			await this.wait(ms);
		}
	}

	private async run(from: number, to: number, carry = false, stride = 9): Promise<void> {
		const faceLeft = to < from;
		const steps = Math.max(1, Math.round(Math.abs(to - from) / stride));
		for (let i = 0; i <= steps; i++) {
			const x = from + (to - from) * i / steps;
			this.show(carry && i % 2 ? 'catch' : RUN[i % RUN.length], x, faceLeft, i % 2 ? 2 : 0);
			await this.wait(stride > 9 ? 35 : 50);
		}
	}

	// }}}

	// {{{ games

	private async pet(): Promise<void> {
		const x = this.home();
		const messages = ['mascot.pet.1', 'mascot.pet.2', 'mascot.pet.3', 'mascot.pet.4', 'mascot.pet.5'] as const;
		this.say(pixieText(messages[Math.floor(Math.random() * messages.length)]), x, 2000);
		await this.loop(['wag', 'happy'], x, true, 8, 260);
	}

	private async ball(): Promise<void> {
		const start = this.home();
		const target = Math.max(20, Math.min(start - 160, start * 0.25));
		this.show('sit', start, true);
		this.say(pixieText('play.ball.go'), start, 1400);
		await this.wait(500);

		// the ball flies left, bouncing, while Pixie runs after it
		const ball = makeCanvas(this.layer, 'pixie-ball', PIXIE_BALL[0].length, PIXIE_BALL.length);
		paint(ball, PIXIE_BALL, false);
		const flight = (async () => {
			const from = start, to = target - BALL_SIZE;
			const steps = 45;
			for (let i = 0; i <= steps; i++) {
				const t = i / steps;
				const height = Math.abs(Math.sin(t * Math.PI * 2.5)) * 110 * (1 - t * 0.7);
				ball.style.left = `${Math.round(from + (to - from) * t)}px`;
				ball.style.bottom = `${Math.round(4 + height)}px`;
				await this.wait(20);
			}
		})();
		flight.catch(() => { /* cancelled: the layer and the ball are gone */ });

		await this.wait(200);
		await this.run(start, target);
		await flight;

		// jump, catch and bring it back
		for (const lift of [6, 14, 18]) {
			this.show('jump', target, true, lift);
			await this.wait(60);
		}
		ball.remove();
		this.show('catch', target, true, 14);
		await this.wait(220);
		this.show('catch', target, true, 0);
		await this.wait(300);
		await this.run(target, start, true);
		this.say(pixieText('play.ball.again'), start, 1500);
		await this.loop(['wag', 'sit'], start, true, 6, 250);
	}

	private async butterfly(): Promise<void> {
		const start = this.home();
		const target = Math.max(20, Math.min(start - 180, start * 0.3));
		this.show('sit', start, true);
		this.say(pixieText('play.butterfly.go'), start, 1400);

		// the butterfly flutters left on a wavy path, flapping its wings
		const width = PIXIE_BUTTERFLY[0][0].length;
		const butterfly = makeCanvas(this.layer, 'pixie-butterfly', width, PIXIE_BUTTERFLY[0].length);
		let escaped = false;
		const flight = (async () => {
			let step = 0;
			let x = start;
			let y = SPRITE_HEIGHT + 10;
			while (!escaped || y < 220) {
				paint(butterfly, PIXIE_BUTTERFLY[Math.floor(step / 4) % 2], false);
				if (escaped) {
					x -= 3; y += 5; // up and away
				} else {
					x += (target + SPRITE_WIDTH / 2 - x) * 0.04;
					y = SPRITE_HEIGHT * 0.7 + Math.sin(step / 6) * 26;
				}
				butterfly.style.left = `${Math.round(x)}px`;
				butterfly.style.bottom = `${Math.round(y)}px`;
				step++;
				await this.wait(35);
			}
		})();
		flight.catch(() => { /* cancelled */ });

		await this.wait(500);
		await this.run(start, target);
		// two jumps, always just too short
		for (let attempt = 0; attempt < 2; attempt++) {
			for (const lift of [8, 18, 26, 30, 26, 18, 8, 0]) {
				this.show(lift ? 'jump' : 'stand', target, true, lift);
				await this.wait(55);
			}
			await this.wait(180);
		}
		escaped = true;
		await flight;
		butterfly.remove();
		this.show('sit', target, true);
		this.say(pixieText('play.butterfly.miss'), target, 1500);
		await this.wait(900);
		await this.run(target, start);
		this.show('wag', start, true);
		await this.wait(400);
	}

	private async dance(): Promise<void> {
		const x = this.home();
		this.say(pixieText('play.dance.go'), x, 1600);

		// music notes float up while she dances
		const notes = setInterval(() => {
			const note = makeCanvas(this.layer, 'pixie-note', PIXIE_NOTE[0].length, PIXIE_NOTE.length);
			paint(note, PIXIE_NOTE, false);
			note.style.left = `${Math.round(x + 10 + Math.random() * (SPRITE_WIDTH - 20))}px`;
			note.style.bottom = `${SPRITE_HEIGHT - 10}px`;
			mainWindow.setTimeout(() => note.remove(), 1400);
		}, 320);
		try {
			for (let i = 0; i < 8; i++) { // spin
				this.show(i % 4 < 2 ? 'stand' : 'run2', x, i % 2 === 0);
				await this.wait(110);
			}
			for (let n = 0; n < 2; n++) { // hop hop
				for (const lift of [0, 10, 18, 10, 0]) {
					this.show(lift ? 'jump' : 'stand', x, true, lift);
					await this.wait(60);
				}
			}
			await this.loop(['sit', 'paw', 'sit', 'paw'], x, true, 4, 220);
			await this.loop(['wag', 'happy'], x, true, 6, 200);
		} finally {
			clearInterval(notes);
		}
		this.say(pixieText('play.dance.end'), x, 1400);
		await this.wait(600);
	}

	private async hideAndSeek(): Promise<void> {
		const start = this.home();
		const away = this.layer.clientWidth + 10;
		this.show('sit', start, true);
		this.say(pixieText('play.hide.go'), start, 1500);
		await this.wait(900);
		await this.run(start, away); // off the right edge
		this.hide();
		await this.wait(1500);
		await this.run(away, start); // and back
		this.show('happy', start, true);
		this.say(pixieText('play.hide.found'), start, 1600);
		await this.loop(['wag', 'happy'], start, true, 6, 230);
	}

	/** Pixie Code just opened: she runs in from the left to her corner and sits down. */
	private async arrive(): Promise<void> {
		const home = this.home();
		// quick across a wide editor, never more than about two seconds
		const stride = Math.max(14, Math.ceil((home + SPRITE_WIDTH) / 55));
		await this.run(-SPRITE_WIDTH, home, false, stride);
		await this.loop(['stand', 'sit', 'wag', 'sit', 'wag'], home, true, 5, 180);
	}

	private async treat(): Promise<void> {
		const x = this.home();
		this.say(pixieText('play.treat.yum'), x, 1400);
		await this.loop(['stand', 'eat'], x, true, 6, 280);
		const count = this.hooks.giveTreat();
		this.say(count <= 1 ? pixieText('play.treat.first') : pixieText('play.treat.count', count), x, 1600);
		await this.loop(['wag', 'happy'], x, true, 6, 260);
	}

	private async trick(): Promise<void> {
		const x = this.home();
		const tricks: (() => Promise<void>)[] = [
			async () => {
				this.say(pixieText('play.trick.paw'), x);
				await this.loop(['sit', 'paw', 'paw', 'wag'], x, true, 8, 300);
			},
			async () => {
				this.say(pixieText('play.trick.jump'), x);
				for (let n = 0; n < 2; n++) {
					for (const lift of [0, 10, 20, 26, 20, 10, 0]) {
						this.show(lift ? 'jump' : 'stand', x, true, lift);
						await this.wait(65);
					}
					await this.wait(200);
				}
			},
			async () => {
				this.say(pixieText('play.trick.spin'), x);
				for (let i = 0; i < 10; i++) {
					this.show(i % 4 < 2 ? 'stand' : 'run2', x, i % 2 === 0);
					await this.wait(110);
				}
			},
			async () => {
				this.say(pixieText('play.trick.bark'), x);
				await this.loop(['sit', 'happy', 'sit', 'happy'], x, true, 6, 220);
			},
		];
		await tricks[Math.floor(Math.random() * tricks.length)]();
		await this.wait(400);
	}

	private async nap(): Promise<void> {
		const x = this.home();
		this.say(pixieText('play.nap.start'), x, 2000);
		this.show('lie', x, true);
		await this.wait(1200);

		// sleep until you type or click (or for a couple of minutes at most)
		let awake = false;
		this.wake = () => awake = true;
		const until = Date.now() + NAP_LIMIT_MS;
		try {
			let i = 0;
			while (!awake && Date.now() < until) {
				this.show(i++ % 2 ? 'sleep' : 'lie', x, true);
				await this.wait(700);
			}
		} finally {
			this.wake = undefined;
		}

		this.show('blink', x, true);
		await this.wait(300);
		this.say(pixieText('play.nap.wake'), x, 1600);
		await this.loop(['stand', 'wag'], x, true, 4, 250);
	}

	// }}}
}
