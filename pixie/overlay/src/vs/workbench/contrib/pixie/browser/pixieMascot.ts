/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: Pixie, the animated companion in the bottom right corner of the editor.
// She blinks and breathes, wags her tail now and then, falls asleep when you stop
// typing, hops when you save, says something nice when petted, and shows speech
// bubbles for Walk Mode (see pixieWalkMode.ts).

import './media/pixieMascot.css';
import { $, addDisposableListener, append, clearNode, EventType } from '../../../../base/browser/dom.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { Action } from '../../../../base/common/actions.js';
import { Disposable, DisposableStore, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IContextMenuService } from '../../../../platform/contextview/browser/contextView.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { IWorkbenchLayoutService, Parts } from '../../../services/layout/browser/layoutService.js';
import { ITextFileService } from '../../../services/textfile/common/textfiles.js';
import { pixieText } from '../common/pixieStrings.js';

export const PIXIE_MASCOT_SETTING = 'pixie.mascot.enabled';

const INK = '#2A1B4A';
const PINK = '#F472B6';
const CREAM = '#FBF7F0';

const SLEEP_AFTER_MS = 3 * 60 * 1000;
const GREETING_STORAGE_KEY = 'pixie.mascot.lastGreeting';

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

// {{{ SVG drawing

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

function strokes(className: string, width: number, ...paths: string[]): SVGElement {
	return svg('g', { class: className, fill: 'none', stroke: INK, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
		...paths.map(d => svg('path', { d })));
}

function drawPixie(): SVGElement {
	const outline = { stroke: INK, 'stroke-width': 3.2, 'stroke-linejoin': 'round' };

	const tail = svg('g', { class: 'pixie-tail' },
		svg('path', { d: 'M84 102 C99 98 108 85 104 70 C102.5 65 97 66 97.5 71 C98.5 82 93 91 82 95 Z', fill: CREAM, ...outline }),
		svg('path', { d: 'M100 74 C100 83 96 89 90 93', fill: 'none', stroke: INK, 'stroke-width': 2, 'stroke-linecap': 'round' })
	);

	const body = svg('g', { class: 'pixie-body' },
		svg('path', { d: 'M33 119 C29 101 33 79 44 70 L76 70 C87 79 91 101 87 119 Z', fill: CREAM, ...outline }),
		strokes('pixie-fur', 2.2,
			'M45 82 C43 94 43 106 45 115',
			'M53 85 C52 97 52 107 53 116',
			'M67 85 C68 97 68 107 67 116',
			'M75 82 C77 94 77 106 75 115'
		),
		svg('ellipse', { cx: 49, cy: 119, rx: 7.5, ry: 4.6, fill: CREAM, ...outline }),
		svg('ellipse', { cx: 71, cy: 119, rx: 7.5, ry: 4.6, fill: CREAM, ...outline })
	);

	const eyes = svg('g', { class: 'pixie-eyes' },
		svg('circle', { cx: 50, cy: 50, r: 4.3, fill: INK }),
		svg('circle', { cx: 70, cy: 50, r: 4.3, fill: INK }),
		svg('circle', { cx: 51.5, cy: 48.5, r: 1.4, fill: '#FFFFFF' }),
		svg('circle', { cx: 71.5, cy: 48.5, r: 1.4, fill: '#FFFFFF' })
	);

	const head = svg('g', { class: 'pixie-head' },
		// long hair falling at the sides
		strokes('pixie-hair', 3.2, 'M37 44 C30 58 31 72 38 82', 'M83 44 C90 58 89 72 82 82'),
		svg('path', { d: 'M60 20 C78 20 88 34 86 52 C85 66 74 76 60 76 C46 76 35 66 34 52 C32 34 42 20 60 20 Z', fill: CREAM, ...outline }),
		// top knot, like the logo
		strokes('pixie-topknot', 2.8,
			'M60 22 C50 24 42 32 40 42',
			'M60 22 C54 26 50 32 49 40',
			'M60 22 L60 35',
			'M60 22 C66 26 70 32 71 40',
			'M60 22 C70 24 78 32 80 42'
		),
		svg('g', { class: 'pixie-bow' },
			svg('path', { d: 'M60 16 C52 7 43 9 45.5 18 C47.5 24.5 56 21 60 16 Z', fill: PINK, stroke: INK, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }),
			svg('path', { d: 'M60 16 C68 7 77 9 74.5 18 C72.5 24.5 64 21 60 16 Z', fill: PINK, stroke: INK, 'stroke-width': 2.4, 'stroke-linejoin': 'round' }),
			svg('circle', { cx: 60, cy: 16, r: 3.2, fill: PINK, stroke: INK, 'stroke-width': 2.4 })
		),
		eyes,
		strokes('pixie-eyes-closed', 2.6, 'M45.5 50 Q50 54 54.5 50', 'M65.5 50 Q70 54 74.5 50'),
		svg('ellipse', { class: 'pixie-blush', cx: 43.5, cy: 58.5, rx: 4.2, ry: 2.5, fill: PINK }),
		svg('ellipse', { class: 'pixie-blush', cx: 76.5, cy: 58.5, rx: 4.2, ry: 2.5, fill: PINK }),
		svg('path', { class: 'pixie-tongue', d: 'M56.5 63 C56.5 71 63.5 71 63.5 63 Z', fill: PINK, stroke: INK, 'stroke-width': 2, 'stroke-linejoin': 'round' }),
		svg('ellipse', { cx: 60, cy: 59.5, rx: 4.6, ry: 3.1, fill: INK }),
		strokes('pixie-beard', 2.3, 'M52 64 C51 70 52 74 54 77', 'M68 64 C69 70 68 74 66 77')
	);

	const zzz = svg('g', { class: 'pixie-zzz', fill: INK, 'font-family': 'JetBrains Mono, monospace', 'font-weight': 700 });
	for (const [x, y, size] of [[90, 30, 13], [100, 19, 10], [108, 10, 8]]) {
		const z = svg('text', { x, y, 'font-size': size, stroke: CREAM, 'stroke-width': 3, 'paint-order': 'stroke' });
		z.textContent = 'z';
		zzz.appendChild(z);
	}

	const heart = svg('path', {
		class: 'pixie-heart',
		d: 'M98 34 C98 30 93 28 91 32 C89 28 84 30 84 34 C84 39 91 43 91 43 C91 43 98 39 98 34 Z',
		fill: PINK, stroke: INK, 'stroke-width': 1.8, 'stroke-linejoin': 'round'
	});

	return svg('svg', { viewBox: '0 0 120 128', width: 86, height: 92, 'aria-hidden': 'true', focusable: 'false' },
		tail, body, head, zzz, heart);
}

// }}}

export class PixieMascot extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pixieMascot';

	private readonly mascot = this._register(new MutableDisposable<DisposableStore>());

	private root: HTMLElement | undefined;
	private bubble: HTMLElement | undefined;
	private bubbleDone: ((actionId: string | undefined) => void) | undefined;
	private bubbleTimer: ReturnType<typeof setTimeout> | undefined;

	private lastActivity = Date.now();
	private lastSaveReaction = 0;

	constructor(
		@IWorkbenchLayoutService private readonly layoutService: IWorkbenchLayoutService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@ITextFileService private readonly textFileService: ITextFileService,
		@IContextMenuService private readonly contextMenuService: IContextMenuService,
		@IStorageService private readonly storageService: IStorageService,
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

		// Petting
		store.add(addDisposableListener(figure, EventType.CLICK, () => this.pet()));
		store.add(addDisposableListener(figure, EventType.KEY_DOWN, e => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				this.pet();
			}
		}));

		// Right click: hide
		store.add(addDisposableListener(figure, EventType.CONTEXT_MENU, e => {
			e.preventDefault();
			this.contextMenuService.showContextMenu({
				getAnchor: () => ({ x: e.clientX, y: e.clientY }),
				getActions: () => [
					new Action('pixie.mascot.hide', pixieText('mascot.hide'), undefined, true, () =>
						this.configurationService.updateValue(PIXIE_MASCOT_SETTING, false, ConfigurationTarget.USER))
				]
			});
		}));

		// Awake while you work, asleep when you stop
		this.lastActivity = Date.now();
		const onActivity = () => {
			this.lastActivity = Date.now();
			if (root.classList.contains('sleeping')) {
				root.classList.remove('sleeping');
			}
		};
		store.add(addDisposableListener(mainWindow.document, EventType.KEY_DOWN, onActivity, true));
		store.add(addDisposableListener(mainWindow.document, EventType.MOUSE_DOWN, onActivity, true));

		const sleepCheck = setInterval(() => {
			if (!this.bubble && Date.now() - this.lastActivity > SLEEP_AFTER_MS) {
				root.classList.add('sleeping');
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
		const today = new Date().toDateString();
		if (this.storageService.get(GREETING_STORAGE_KEY, StorageScope.APPLICATION) !== today) {
			this.storageService.store(GREETING_STORAGE_KEY, today, StorageScope.APPLICATION, StorageTarget.MACHINE);
			const greetTimer = setTimeout(() => {
				const hour = new Date().getHours();
				const greeting = hour < 5 ? 'mascot.hello.night' : hour < 12 ? 'mascot.hello.morning' : hour < 19 ? 'mascot.hello.afternoon' : hour < 22 ? 'mascot.hello.evening' : 'mascot.hello.night';
				this.say(pixieText(greeting), { timeout: 6000 });
				this.cheer();
			}, 2500);
			store.add(toDisposable(() => clearTimeout(greetTimer)));
		}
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
