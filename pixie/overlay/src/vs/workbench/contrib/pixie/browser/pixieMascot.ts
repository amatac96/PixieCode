/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: Pixie, the animated companion in the bottom right corner of the editor.
// She blinks and breathes, wags her tail now and then, falls asleep when you stop
// typing, hops when you save, and shows speech bubbles for Walk Mode (see
// pixieWalkMode.ts). Click her for a menu of games: she turns into Pixie in pixel
// art to play (see pixiePlay.ts) and comes back to her corner afterwards.

import './media/pixieMascot.css';
import { $, addDisposableListener, append, clearNode, EventType } from '../../../../base/browser/dom.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { Action, IAction, Separator } from '../../../../base/common/actions.js';
import { Disposable, DisposableStore, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';
import { ITextFileService } from '../../../services/textfile/common/textfiles.js';
import { pixieText } from '../common/pixieStrings.js';
import { PixieGame, PixiePlayground } from './pixiePlay.js';

export const PIXIE_MASCOT_SETTING = 'pixie.mascot.enabled';
export const PIXIE_WELCOME_SETTING = 'pixie.mascot.welcome';
/** If the window is still loading this long after opening, Pixie says so. */
const SLOW_START_MS = 4500;

const INK = '#2A1B4A';
const PINK = '#F472B6';
const CREAM = '#FBF7F0';

const SLEEP_AFTER_MS = 3 * 60 * 1000;
const CHEER_SETTING = 'pixie.mascot.encouragement';
const CHEER_MIN_TYPING_MS = 12 * 60 * 1000; // a few kind words every 12 to 25 minutes of active typing
const CHEER_EXTRA_TYPING_MS = 13 * 60 * 1000;
const GREETING_STORAGE_KEY = 'pixie.mascot.lastGreeting';
const TREATS_STORAGE_KEY = 'pixie.mascot.treats';
const WALK_MODE_MENU_COMMAND = 'pixie.walkMode.menu'; // pixieWalkMode.ts (which imports this file)
const AI_CHAT_COMMAND = 'pixie.ai.openChat'; // extensions/pixie-ai

export interface IPixieBubbleAction {
	readonly id: string;
	readonly label: string;
	readonly primary?: boolean;
}

export interface IPixieBubbleOptions {
	/** Hide the bubble after this many milliseconds. Bubbles with actions stay until answered. */
	readonly timeout?: number;
	readonly actions?: IPixieBubbleAction[];
}

let activeMascot: PixieMascot | undefined;

/**
 * Lets Pixie say something in a speech bubble. Resolves with the id of the action
 * the user chose, or `undefined` when the bubble is closed or replaced.
 * Returns `undefined` right away (not a promise) when Pixie is hidden, so callers
 * can fall back to a notification.
 */
export function pixieSay(message: string, options?: IPixieBubbleOptions): Promise<string | undefined> | undefined {
	return activeMascot?.say(message, options);
}

// {{{ SVG drawing: Pixie's face from the logo (branding/logo/PixieCode-brand/svg/pixie-mark.svg)

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(tag: string, attributes: Record<string, string | number>, ...children: SVGElement[]): SVGElement {
	const element = mainWindow.document.createElementNS(SVG_NS, tag);
	for (const [name, value] of Object.entries(attributes)) {
		element.setAttribute(name, String(value));
	}
	for (const child of children) {
		element.appendChild(child);
	}
	return element;
}

function strokes(attributes: Record<string, string | number>, ...paths: string[]): SVGElement {
	return svg('g', { fill: 'none', stroke: INK, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...attributes },
		...paths.map(d => svg('path', { d })));
}

function drawPixie(): SVGElement {
	// The logo's hand-drawn look
	const filter = svg('filter', { id: 'pixie-mascot-rough', x: '-10%', y: '-10%', width: '120%', height: '120%' },
		svg('feTurbulence', { type: 'fractalNoise', baseFrequency: 0.035, numOctaves: 2, seed: 7, result: 'n' }),
		svg('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 3.2, xChannelSelector: 'R', yChannelSelector: 'G' })
	);

	const bow = svg('g', { class: 'pixie-bow' },
		svg('g', { transform: 'rotate(-14 108 28)' },
			svg('path', { d: 'M108 28 C99 18 88 19 89 28 C88 37 99 38 108 28 Z', fill: PINK, stroke: INK, 'stroke-width': 3.2, 'stroke-linejoin': 'round' }),
			svg('path', { d: 'M108 28 C117 18 128 19 127 28 C128 37 117 38 108 28 Z', fill: PINK, stroke: INK, 'stroke-width': 3.2, 'stroke-linejoin': 'round' }),
			svg('circle', { cx: 108, cy: 28, r: 4, fill: INK })
		)
	);

	const eyes = svg('g', { class: 'pixie-eyes' },
		svg('path', { d: 'M81 89 C85 84 93 85 94 91 C95 97 89 100 85 99 C80 98 78 93 81 89 Z', fill: INK }),
		svg('path', { d: 'M120 88 C124 84 132 85 133 91 C134 97 128 100 124 99 C119 98 117 92 120 88 Z', fill: INK }),
		svg('circle', { cx: 87, cy: 90, r: 1.8, fill: '#FFFFFF' }),
		svg('circle', { cx: 126, cy: 89.5, r: 1.8, fill: '#FFFFFF' })
	);

	const head = svg('g', { class: 'pixie-head', filter: 'url(#pixie-mascot-rough)' },
		// top knot and hair
		strokes({ 'stroke-width': 4.5 },
			'M104 46 C86 45 72 53 66 70', 'M101 49 C89 57 82 67 80 80', 'M106 50 C102 60 100 68 101 76',
			'M109 46 C127 46 141 55 146 72', 'M112 50 C124 58 130 68 131 81',
			'M104 46 C101 36 94 30 87 31', 'M107 45 C111 33 120 28 127 31', 'M106 44 C106 36 108 30 111 27'),
		// beard
		strokes({ 'stroke-width': 3.6, class: 'pixie-beard' },
			'M80 106 C72 120 74 136 83 148', 'M89 114 C85 128 88 142 95 152', 'M98 122 C96 136 98 148 102 160',
			'M114 120 C117 134 115 148 110 158', 'M123 112 C128 126 125 140 118 150', 'M131 104 C140 118 137 134 129 146'),
		bow,
		eyes,
		strokes({ 'stroke-width': 3.6, class: 'pixie-eyes-closed' }, 'M79 92 Q87 99 95 92', 'M118 91 Q126 98 134 91'),
		svg('path', { class: 'pixie-tongue', d: 'M103 114 C103 125 106 131 110 131 C114 131 116 124 115 114 C111 116 107 116 103 114 Z', fill: PINK, stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round' }),
		svg('path', { d: 'M99 105 C103 101 112 101 115 105 C113 111 102 112 99 105 Z', fill: INK }),
		strokes({ 'stroke-width': 3 }, 'M96 112 C100 116 104 116 107 113 C110 116 115 116 119 112')
	);

	const zzz = svg('g', { class: 'pixie-zzz', fill: INK, 'font-family': 'JetBrains Mono, monospace', 'font-weight': 700 });
	for (const [x, y, size] of [[150, 52, 26], [166, 32, 20], [178, 16, 15]]) {
		const z = svg('text', { x, y, 'font-size': size, stroke: CREAM, 'stroke-width': 5, 'paint-order': 'stroke' });
		z.textContent = 'z';
		zzz.appendChild(z);
	}

	const heart = svg('path', {
		class: 'pixie-heart',
		d: 'M176 40 C176 31 165 27 160 36 C155 27 144 31 144 40 C144 51 160 60 160 60 C160 60 176 51 176 40 Z',
		fill: PINK, stroke: INK, 'stroke-width': 3, 'stroke-linejoin': 'round'
	});

	return svg('svg', { viewBox: '18 4 172 172', width: 48, height: 48, 'aria-hidden': 'true', focusable: 'false' },
		svg('defs', {}, filter),
		svg('circle', { class: 'pixie-avatar', cx: 106, cy: 90, r: 80, fill: CREAM, stroke: INK, 'stroke-width': 4 }),
		head, zzz, heart);
}

// }}}

export class PixieMascot extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pixieMascot';

	private readonly mascot = this._register(new MutableDisposable<DisposableStore>());

	private root: HTMLElement | undefined;
	private playground: PixiePlayground | undefined;
	/** The welcome runs once per window, when Pixie Code opens (not when she is turned back on). */
	private welcomed = false;
	private playing = false;
	private bubble: HTMLElement | undefined;
	private bubbleDone: ((actionId: string | undefined) => void) | undefined;
	private bubbleTimer: ReturnType<typeof setTimeout> | undefined;

	private lastActivity = Date.now();
	private lastTyping = 0;
	private lastSaveReaction = 0;

	constructor(
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ITextFileService private readonly textFileService: ITextFileService,
		@IContextMenuService private readonly contextMenuService: IContextMenuService,
		@IStorageService private readonly storageService: IStorageService,
		@ICommandService private readonly commandService: ICommandService,
		@IExtensionService private readonly extensionService: IExtensionService,
	) {
		super();

		this.update();
		this._register(this.configurationService.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration(PIXIE_MASCOT_SETTING)) {
				this.update();
			}
		}));
		this._register(toDisposable(() => {
			if (activeMascot === this) {
				activeMascot = undefined;
			}
		}));
	}

	private update(): void {
		const enabled = this.configurationService.getValue<boolean>(PIXIE_MASCOT_SETTING) !== false;
		if (enabled && !this.mascot.value) {
			this.show();
		} else if (!enabled && this.mascot.value) {
			this.closeBubble(undefined);
			this.mascot.clear();
			this.root = undefined;
			this.playground = undefined;
			if (activeMascot === this) {
				activeMascot = undefined;
			}
		}
	}

	private show(): void {
		const container = this.layoutService.getContainer(mainWindow, Parts.EDITOR_PART);
		if (!container) {
			return;
		}

		const store = new DisposableStore();
		this.mascot.value = store;

		const root = this.root = append(container, $('.pixie-mascot'));
		store.add(toDisposable(() => root.remove()));

		const figure = append(root, $('.pixie-figure', { role: 'button', tabindex: '0', 'aria-label': pixieText('mascot.aria'), title: pixieText('mascot.aria') }));
		figure.appendChild(drawPixie());

		activeMascot = this;

		// Games in pixel art
		const playground = this.playground = new PixiePlayground(container, { giveTreat: () => this.giveTreat() });
		store.add(toDisposable(() => playground.dispose()));

		// Click (or right click): the menu of games
		store.add(addDisposableListener(figure, EventType.CLICK, () => this.showMenu(figure)));
		store.add(addDisposableListener(figure, EventType.KEY_DOWN, e => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				this.showMenu(figure);
			}
		}));
		store.add(addDisposableListener(figure, EventType.CONTEXT_MENU, e => {
			e.preventDefault();
			this.showMenu({ x: e.clientX, y: e.clientY });
		}));

		// Awake while you work, asleep when you stop
		this.lastActivity = Date.now();
		const onActivity = () => {
			this.lastActivity = Date.now();
			playground.activity();
			if (root.classList.contains('sleeping')) {
				root.classList.remove('sleeping');
			}
		};
		store.add(addDisposableListener(mainWindow.document, EventType.KEY_DOWN, () => { this.lastTyping = Date.now(); onActivity(); }, true));
		store.add(addDisposableListener(mainWindow.document, EventType.MOUSE_DOWN, onActivity, true));

		// Count time spent typing; now and then, say something nice
		let typingMs = 0;
		let nextCheerMs = CHEER_MIN_TYPING_MS + Math.random() * CHEER_EXTRA_TYPING_MS;
		const cheers = ['mascot.cheer.1', 'mascot.cheer.2', 'mascot.cheer.3', 'mascot.cheer.4', 'mascot.cheer.5', 'mascot.cheer.6', 'mascot.cheer.7', 'mascot.cheer.8', 'mascot.cheer.9', 'mascot.cheer.10'] as const;

		const sleepCheck = setInterval(() => {
			const now = Date.now();
			if (!this.bubble && !this.playing && now - this.lastActivity > SLEEP_AFTER_MS) {
				root.classList.add('sleeping');
			}

			if (now - this.lastTyping < 30 * 1000) {
				typingMs += 15 * 1000;
				if (typingMs >= nextCheerMs && !this.bubble && this.configurationService.getValue<boolean>(CHEER_SETTING) !== false) {
					typingMs = 0;
					nextCheerMs = CHEER_MIN_TYPING_MS + Math.random() * CHEER_EXTRA_TYPING_MS;
					this.say(pixieText(cheers[Math.floor(Math.random() * cheers.length)]), { timeout: 4000 });
					this.cheer();
				}
			}
		}, 15 * 1000);
		store.add(toDisposable(() => clearInterval(sleepCheck)));

		// A happy wag every now and then
		let wagTimer: ReturnType<typeof setTimeout>;
		const scheduleWag = () => {
			wagTimer = setTimeout(() => {
				if (!root.classList.contains('sleeping')) {
					this.flash('wagging', 1600);
				}
				scheduleWag();
			}, 9000 + Math.random() * 14000);
		};
		scheduleWag();
		store.add(toDisposable(() => clearTimeout(wagTimer)));

		// Hop on save (not on every auto save)
		store.add(this.textFileService.files.onDidSave(() => {
			const now = Date.now();
			if (now - this.lastSaveReaction > 20 * 1000) {
				this.lastSaveReaction = now;
				onActivity();
				this.cheer();
			}
		}));

		// Say hello once a day
		const greet = () => {
			const today = new Date().toDateString();
			if (this.storageService.get(GREETING_STORAGE_KEY, StorageScope.APPLICATION) === today) {
				return;
			}
			this.storageService.store(GREETING_STORAGE_KEY, today, StorageScope.APPLICATION, StorageTarget.MACHINE);
			const hour = new Date().getHours();
			const greeting = hour < 5 ? 'mascot.hello.night' : hour < 12 ? 'mascot.hello.morning' : hour < 19 ? 'mascot.hello.afternoon' : hour < 22 ? 'mascot.hello.evening' : 'mascot.hello.night';
			this.say(pixieText(greeting), { timeout: 6000 });
			this.cheer();
		};

		// The welcome: when Pixie Code opens, she runs in to her corner while the
		// window finishes loading (it never makes the editor wait)
		const reducedMotion = !!root.closest('.monaco-reduce-motion') || !!mainWindow.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		const welcome = !this.welcomed && this.configurationService.getValue<boolean>(PIXIE_WELCOME_SETTING) !== false && !reducedMotion;
		this.welcomed = true;
		if (!welcome) {
			const greetTimer = setTimeout(greet, 2500);
			store.add(toDisposable(() => clearTimeout(greetTimer)));
			return;
		}

		root.classList.add('away'); // no avatar until she has arrived
		let loaded = false;
		this.extensionService.whenInstalledExtensionsRegistered().then(() => loaded = true);
		const slowTimer = setTimeout(() => {
			if (!loaded && this.root === root) {
				this.say(pixieText('mascot.loading'), { timeout: 5000 });
			}
		}, SLOW_START_MS);
		const arriveTimer = setTimeout(() => {
			this.play('arrive').finally(() => {
				// whatever happened, the avatar is back in its corner
				if (!this.playing) {
					root.classList.remove('away');
				}
				if (this.root === root && !this.bubble) {
					greet();
				}
			});
		}, 300);
		store.add(toDisposable(() => { clearTimeout(arriveTimer); clearTimeout(slowTimer); }));
	}

	private showMenu(anchor: HTMLElement | { x: number; y: number }): void {
		const game = (id: PixieGame, label: string): IAction =>
			new Action(`pixie.mascot.play.${id}`, label, undefined, !this.playing, () => this.play(id));

		this.contextMenuService.showContextMenu({
			getAnchor: () => anchor,
			getActions: () => [
				game('pet', pixieText('mascot.menu.pet')),
				game('ball', pixieText('mascot.menu.ball')),
				game('treat', pixieText('mascot.menu.treat')),
				game('trick', pixieText('mascot.menu.trick')),
				game('nap', pixieText('mascot.menu.nap')),
				game('butterfly', pixieText('mascot.menu.butterfly')),
				game('dance', pixieText('mascot.menu.dance')),
				game('hide', pixieText('mascot.menu.hide')),
				new Separator(),
				new Action('pixie.mascot.ai', pixieText('mascot.menu.ai'), undefined, true, () => this.commandService.executeCommand(AI_CHAT_COMMAND)),
				new Action('pixie.mascot.walk', pixieText('mascot.menu.walk'), undefined, true, () => this.commandService.executeCommand(WALK_MODE_MENU_COMMAND)),
				new Separator(),
				new Action('pixie.mascot.hide', pixieText('mascot.hide'), undefined, true, () =>
					this.configurationService.updateValue(PIXIE_MASCOT_SETTING, false, ConfigurationTarget.USER))
			]
		});
	}

	private async play(game: PixieGame): Promise<void> {
		const root = this.root;
		const playground = this.playground;
		if (!root || !playground || this.playing) {
			return;
		}

		// With reduced motion, Pixie stays in her corner
		if (root.closest('.monaco-reduce-motion')) {
			if (game === 'treat') {
				this.giveTreat();
			}
			this.pet();
			return;
		}

		this.playing = true;
		this.closeBubble(undefined);
		root.classList.remove('sleeping');
		root.classList.add('away');
		try {
			await playground.play(game);
		} finally {
			this.playing = false;
			this.lastActivity = Date.now();
			root.classList.remove('away');
		}
		if (this.root === root) {
			this.cheer();
		}
	}

	private giveTreat(): number {
		const today = new Date().toDateString();
		let count = 0;
		try {
			const saved = JSON.parse(this.storageService.get(TREATS_STORAGE_KEY, StorageScope.APPLICATION, '{}'));
			if (saved?.day === today && typeof saved.count === 'number') {
				count = saved.count;
			}
		} catch {
			// start counting again
		}
		count++;
		this.storageService.store(TREATS_STORAGE_KEY, JSON.stringify({ day: today, count }), StorageScope.APPLICATION, StorageTarget.USER);
		return count;
	}

	private pet(): void {
		this.lastActivity = Date.now();
		this.root?.classList.remove('sleeping');
		const messages = ['mascot.pet.1', 'mascot.pet.2', 'mascot.pet.3', 'mascot.pet.4', 'mascot.pet.5'] as const;
		this.say(pixieText(messages[Math.floor(Math.random() * messages.length)]), { timeout: 2500 });
		this.cheer();
	}

	private cheer(): void {
		this.flash('happy', 1300);
		this.flash('wagging', 2000);
	}

	private flash(className: string, duration: number): void {
		const root = this.root;
		if (!root) {
			return;
		}
		root.classList.remove(className);
		void root.offsetWidth; // restart the CSS animation
		root.classList.add(className);
		setTimeout(() => root.classList.remove(className), duration);
	}

	say(message: string, options?: IPixieBubbleOptions): Promise<string | undefined> | undefined {
		const root = this.root;
		if (!root) {
			return undefined;
		}

		this.closeBubble(undefined);
		root.classList.remove('sleeping');
		this.lastActivity = Date.now();

		const bubble = this.bubble = append(root, $('.pixie-bubble', { role: 'status', 'aria-live': 'polite' }));
		append(bubble, $('.pixie-bubble-text')).textContent = message;

		const actions = options?.actions ?? [];
		if (actions.length) {
			const row = append(bubble, $('.pixie-bubble-actions'));
			for (const action of actions) {
				const button = append(row, $('button.pixie-bubble-button' + (action.primary ? '.primary' : '')));
				button.textContent = action.label;
				button.addEventListener('click', e => {
					e.stopPropagation();
					this.closeBubble(action.id);
				});
			}
			const close = append(bubble, $('button.pixie-bubble-close', { 'aria-label': 'Close', title: 'Close' }));
			close.textContent = '×';
			close.addEventListener('click', e => {
				e.stopPropagation();
				this.closeBubble(undefined);
			});
		}

		const result = new Promise<string | undefined>(resolve => this.bubbleDone = resolve);

		const timeout = options?.timeout ?? (actions.length ? undefined : 4000);
		if (timeout) {
			this.bubbleTimer = setTimeout(() => this.closeBubble(undefined), timeout);
		}

		return result;
	}

	private closeBubble(actionId: string | undefined): void {
		if (this.bubbleTimer) {
			clearTimeout(this.bubbleTimer);
			this.bubbleTimer = undefined;
		}
		if (this.bubble) {
			clearNode(this.bubble);
			this.bubble.remove();
			this.bubble = undefined;
		}
		const done = this.bubbleDone;
		this.bubbleDone = undefined;
		done?.(actionId);
	}

	override dispose(): void {
		this.closeBubble(undefined);
		super.dispose();
	}
}
