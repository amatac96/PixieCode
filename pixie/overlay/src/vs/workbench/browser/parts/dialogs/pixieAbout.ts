/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: the Help > About dialog, with the logo and the author's contacts.
// Replaces VS Code's plain text About box (see patches/user/pixie-about-dialog.patch).

import './media/pixieAbout.css';
import { $, addDisposableListener, append, EventType } from '../../../../base/browser/dom.js';
import { Dialog, DialogContentsAlignment } from '../../../../base/browser/ui/dialog/dialog.js';
import { DisposableStore } from '../../../../base/common/lifecycle.js';
import { language } from '../../../../base/common/platform.js';
import { URI } from '../../../../base/common/uri.js';
import { localize } from '../../../../nls.js';
import product from '../../../../platform/product/common/product.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { IKeybindingService } from '../../../../platform/keybinding/common/keybinding.js';
import { ILayoutService } from '../../../../platform/layout/browser/layoutService.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IHostService } from '../../../services/host/browser/host.js';
import { createWorkbenchDialogOptions } from './dialog.js';

const PIXIE_AUTHOR_GITHUB = 'amatac96';
const PIXIE_AUTHOR_DISCORD = 'amatacx';
const PIXIE_REPOSITORY = 'https://github.com/amatac96/PixieCode';

/** Pixie Code's own version and the VS Code version it is built on (pixie/product.json, prepare_pixie.sh). */
export function pixieVersionInfo(): { pixie: string; channel: string; vscode: string } {
	const info = product as unknown as { pixieVersion?: string; pixieChannel?: string; vscodeVersion?: string };
	return {
		pixie: info.pixieVersion || product.version,
		channel: info.pixieChannel || '',
		vscode: info.vscodeVersion || product.version.split('.').slice(0, 2).join('.')
	};
}

export interface IPixieAboutServices {
	readonly keybindingService: IKeybindingService;
	readonly layoutService: ILayoutService;
	readonly hostService: IHostService;
	readonly clipboardService: IClipboardService;
	readonly openerService: IOpenerService;
	readonly allowableCommands?: Set<string>;
}

export async function showPixieAboutDialog(title: string, details: string, detailsToCopy: string, services: IPixieAboutServices): Promise<void> {
	const disposables = new DisposableStore();

	// Pixie Code's version first, then VS Code's details (version, commit, Electron...)
	const versions = pixieVersionInfo();
	const versionLines = `Pixie Code: ${versions.pixie}${versions.channel ? ` (${versions.channel})` : ''}
VS Code: ${versions.vscode}
`;
	details = versionLines + details;
	detailsToCopy = versionLines + detailsToCopy;

	const renderBody = (parent: HTMLElement) => {
		const version = append(parent, $('.pixie-about-version'));
		append(version, $('span.pixie-about-version-number')).textContent = `v${versions.pixie}`;
		if (versions.channel) {
			append(version, $('span.pixie-about-version-channel')).textContent = versions.channel;
		}
		append(parent, $('.pixie-about-base')).textContent = (/^es/i.test(language) ? 'Basado en VS Code {0}' : 'Based on VS Code {0}').replace('{0}', versions.vscode);

		append(parent, $('.pixie-about-tagline')).textContent = localize('pixieAbout.tagline', "A code editor with a little companion named Pixie.");

		const contacts = append(parent, $('.pixie-about-contacts'));

		// GitHub: opens the profile
		const github = append(contacts, $('a.pixie-about-contact', { href: `https://github.com/${PIXIE_AUTHOR_GITHUB}`, role: 'link' }));
		append(github, $('span.codicon.codicon-github'));
		append(github, $('span.pixie-about-contact-label')).textContent = localize('pixieAbout.github', "GitHub");
		append(github, $('span.pixie-about-contact-value')).textContent = PIXIE_AUTHOR_GITHUB;
		disposables.add(addDisposableListener(github, EventType.CLICK, e => {
			e.preventDefault();
			services.openerService.open(URI.parse(`https://github.com/${PIXIE_AUTHOR_GITHUB}`), { openExternal: true });
		}));

		// Discord: there is no public profile link for a user name, so a click copies it
		const discord = append(contacts, $('a.pixie-about-contact', { href: '#', role: 'button', title: localize('pixieAbout.discordCopy', "Copy Discord user name") }));
		append(discord, $('span.codicon.codicon-comment-discussion'));
		append(discord, $('span.pixie-about-contact-label')).textContent = localize('pixieAbout.discord', "Discord");
		const discordValue = append(discord, $('span.pixie-about-contact-value'));
		discordValue.textContent = PIXIE_AUTHOR_DISCORD;
		disposables.add(addDisposableListener(discord, EventType.CLICK, e => {
			e.preventDefault();
			services.clipboardService.writeText(PIXIE_AUTHOR_DISCORD);
			discordValue.textContent = localize('pixieAbout.copied', "Copied!");
			setTimeout(() => discordValue.textContent = PIXIE_AUTHOR_DISCORD, 1500);
		}));

		append(parent, $('.pixie-about-help')).textContent = localize('pixieAbout.help', "Questions or ideas? Reach out on GitHub or Discord.");

		append(parent, $('pre.pixie-about-details')).textContent = details;

		const credits = append(parent, $('.pixie-about-credits'));
		credits.textContent = localize('pixieAbout.credits', "Built on VS Code and VSCodium. MIT License.") + ' ';
		const repo = append(credits, $('a', { href: PIXIE_REPOSITORY, role: 'link' }));
		repo.textContent = localize('pixieAbout.source', "Source code");
		disposables.add(addDisposableListener(repo, EventType.CLICK, e => {
			e.preventDefault();
			services.openerService.open(URI.parse(PIXIE_REPOSITORY), { openExternal: true });
		}));
	};

	const dialog = disposables.add(new Dialog(
		services.layoutService.activeContainer,
		title,
		[
			localize({ key: 'pixieAbout.copyInfo', comment: ['&& denotes a mnemonic'] }, "&&Copy"),
			localize('pixieAbout.ok', "OK")
		],
		createWorkbenchDialogOptions({
			type: 'none',
			cancelId: 1,
			alignment: DialogContentsAlignment.Vertical,
			extraClasses: ['pixie-about'],
			renderBody
		}, services.keybindingService, services.layoutService, services.hostService, services.allowableCommands)
	));

	const { button } = await dialog.show();
	disposables.dispose();

	if (button === 0) {
		services.clipboardService.writeText(detailsToCopy);
	}
}
