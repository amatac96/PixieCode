/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: "What's New". After an update, the first start shows what changed in the
// new version (once per version). Help > What's New in Pixie Code opens it any time.
// The notes come from pixie/whats-new.json (pixieWhatsNewData.ts is generated from it).

import './media/pixieWhatsNew.css';
import { $, append } from '../../../../base/browser/dom.js';
import { Dialog, DialogContentsAlignment } from '../../../../base/browser/ui/dialog/dialog.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { Disposable, DisposableStore } from '../../../../base/common/lifecycle.js';
import { language } from '../../../../base/common/platform.js';
import { URI } from '../../../../base/common/uri.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { IInstantiationService, ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { ILayoutService } from '../../../../platform/layout/browser/layoutService.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { createWorkbenchDialogOptions } from '../../../browser/parts/dialogs/dialog.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { pixieText } from '../common/pixieStrings.js';
import { PIXIE_WHATS_NEW } from '../common/pixieWhatsNewData.js';
import { IPixieRelease } from '../common/pixieWhatsNewTypes.js';
import { PIXIE_FRAMES, PIXIE_PALETTE } from './pixieSprites.js';

export const PIXIE_WHATS_NEW_SETTING = 'pixie.whatsNew.show';
const LAST_SHOWN_KEY = 'pixie.whatsNew.lastShown';
const MEET_PIXIE_SHOWN_KEY = 'pixie.meetPixie.shown'; // pixie.contribution.ts: set on the very first start
const RELEASES_URL = 'https://github.com/amatac96/PixieCode/releases';
const SCALE = 3;

function pixieVersion(productService: IProductService): string {
	return (productService as unknown as { pixieVersion?: string }).pixieVersion ?? productService.version;
}

function releaseFor(version: string): IPixieRelease | undefined {
	return PIXIE_WHATS_NEW.find(release => release.version === version);
}

/** Pixie wagging her tail, in pixel art. */
function pixieCanvas(store: DisposableStore): HTMLCanvasElement {
	const frames = [PIXIE_FRAMES.sit, PIXIE_FRAMES.wag];
	const width = frames[0][0].length;
	const height = frames[0].length;
	const ratio = mainWindow.devicePixelRatio || 1;
	const canvas = $('canvas.pixie-whats-new-pixie') as HTMLCanvasElement;
	canvas.width = Math.round(width * SCALE * ratio);
	canvas.height = Math.round(height * SCALE * ratio);
	canvas.style.width = `${width * SCALE}px`;
	canvas.style.height = `${height * SCALE}px`;
	const ctx = canvas.getContext('2d');
	let index = 0;
	const draw = () => {
		if (!ctx) {
			return;
		}
		const rows = frames[index++ % frames.length];
		const size = SCALE * ratio;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		for (let y = 0; y < rows.length; y++) {
			for (let x = 0; x < rows[y].length; x++) {
				const color = PIXIE_PALETTE[rows[y][x]];
				if (color) {
					ctx.fillStyle = color;
					ctx.fillRect(Math.round(x * size), Math.round(y * size), Math.ceil(size), Math.ceil(size));
				}
			}
		}
	};
	draw();
	const reducedMotion = mainWindow.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
	if (!reducedMotion) {
		const timer = mainWindow.setInterval(draw, 400);
		store.add({ dispose: () => mainWindow.clearInterval(timer) });
	}
	return canvas;
}

/** Shows the notes of one version (the current one by default). */
export async function showPixieWhatsNew(accessor: ServicesAccessor, version?: string): Promise<void> {
	const productService = accessor.get(IProductService);
	const layoutService = accessor.get(ILayoutService);
	const keybindingService = accessor.get(IKeybindingService);
	const hostService = accessor.get(IHostService);
	const openerService = accessor.get(IOpenerService);

	const release = releaseFor(version ?? pixieVersion(productService)) ?? PIXIE_WHATS_NEW[0];
	if (!release) {
		await openerService.open(URI.parse(RELEASES_URL), { openExternal: true });
		return;
	}
	const spanish = /^es\b/i.test(language);
	const notes = spanish ? release.es : release.en;
	const info = productService as unknown as { pixieChannel?: string; vscodeVersion?: string };

	const store = new DisposableStore();
	const renderBody = (parent: HTMLElement) => {
		append(parent, pixieCanvas(store));

		const heading = append(parent, $('.pixie-whats-new-version'));
		append(heading, $('span.pixie-whats-new-number')).textContent = `Pixie Code ${release.version}`;
		if (info.pixieChannel) {
			append(heading, $('span.pixie-whats-new-channel')).textContent = info.pixieChannel;
		}

		const date = new Date(`${release.date}T12:00:00`);
		const dateText = isNaN(date.getTime()) ? release.date : date.toLocaleDateString(spanish ? 'es' : 'en', { year: 'numeric', month: 'long', day: 'numeric' });
		const meta = [info.vscodeVersion ? pixieText('whatsNew.based', info.vscodeVersion) : '', dateText].filter(Boolean).join(' · ');
		append(parent, $('.pixie-whats-new-meta')).textContent = meta;

		const sections: [string, readonly string[]][] = [
			[pixieText('whatsNew.new'), notes.new],
			[pixieText('whatsNew.improved'), notes.improved],
			[pixieText('whatsNew.fixed'), notes.fixed]
		];
		const body = append(parent, $('.pixie-whats-new-notes'));
		for (const [title, items] of sections) {
			if (!items.length) {
				continue;
			}
			append(body, $('h3.pixie-whats-new-section')).textContent = title;
			const list = append(body, $('ul'));
			for (const item of items) {
				append(list, $('li')).textContent = item;
			}
		}
	};

	const dialog = store.add(new Dialog(
		layoutService.activeContainer,
		pixieText('whatsNew.title'),
		[pixieText('whatsNew.allVersions'), pixieText('whatsNew.close')],
		createWorkbenchDialogOptions({
			type: 'none',
			cancelId: 1,
			alignment: DialogContentsAlignment.Vertical,
			extraClasses: ['pixie-whats-new'],
			renderBody
		}, keybindingService, layoutService, hostService)
	));

	const { button } = await dialog.show();
	store.dispose();
	if (button === 0) {
		await openerService.open(URI.parse(RELEASES_URL), { openExternal: true });
	}
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.showWhatsNew',
			title: { value: pixieText('command.whatsNew'), original: "What's New in Pixie Code" },
			category: { value: pixieText('command.category'), original: 'Pixie' },
			f1: true,
			menu: [
				{ id: MenuId.MenubarHelpMenu, group: '1_welcome', order: 2 },
				{ id: MenuId.for('PixieSubMenu'), group: '4_about', order: 1 }
			]
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		return showPixieWhatsNew(accessor);
	}
});

/** After an update, shows the new version's notes once. Not on the very first start. */
export class PixieWhatsNew extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pixieWhatsNew';

	constructor(
		@IStorageService storageService: IStorageService,
		@IProductService productService: IProductService,
		@IConfigurationService configurationService: IConfigurationService,
		@IInstantiationService instantiationService: IInstantiationService,
	) {
		super();
		const current = pixieVersion(productService);
		const lastShown = storageService.get(LAST_SHOWN_KEY, StorageScope.APPLICATION);
		if (lastShown === current) {
			return;
		}
		storageService.store(LAST_SHOWN_KEY, current, StorageScope.APPLICATION, StorageTarget.MACHINE);

		// a brand new install gets "Meet Pixie" instead (it has never been started before)
		const usedBefore = lastShown !== undefined || storageService.getBoolean(MEET_PIXIE_SHOWN_KEY, StorageScope.APPLICATION, false);
		if (!usedBefore || configurationService.getValue<boolean>(PIXIE_WHATS_NEW_SETTING) === false || !releaseFor(current)) {
			return;
		}
		const timer = mainWindow.setTimeout(() => instantiationService.invokeFunction(accessor => showPixieWhatsNew(accessor, current)), 1500);
		this._register({ dispose: () => mainWindow.clearTimeout(timer) });
	}
}
