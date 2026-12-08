/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: Pixie's own features in the workbench. Settings, commands and the
// gear menu entries ("Language" and the "Pixie" submenu), the mascot and Walk Mode.
// Loaded by workbench.common.main.ts (patches/user/pixie-workbench.patch).

import './media/pixie.css';
import { PIXIE_UPDATES_CHECK_SETTING, PixieUpdateCheck } from './pixieUpdates.js';
import { PIXIE_WHATS_NEW_SETTING, PixieWhatsNew } from './pixieWhatsNew.js';
import { language } from '../../../../base/common/platform.js';
import { Action2, ISubmenuItem, MenuId, MenuRegistry, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { Extensions as ConfigurationExtensions, IConfigurationRegistry } from '../../../../platform/configuration/common/configurationRegistry.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { IQuickInputService, IQuickPickItem } from '../../../../platform/quickinput/common/quickInput.js';
import { Registry } from '../../../../platform/registry/common/platform.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution, registerWorkbenchContribution2, WorkbenchPhase } from '../../../common/contributions.js';
import { IExtensionService } from '../../../services/extensions/common/extensions.js';
import { ILocaleService } from '../../../services/localization/common/locale.js';
import { pixieText } from '../common/pixieStrings.js';
import { PIXIE_MASCOT_SETTING, PIXIE_WELCOME_SETTING, PixieMascot } from './pixieMascot.js';
import { PIXIE_WALK_MODE_MENU_COMMAND, PIXIE_WALK_MODE_SETTING, PixieWalkMode, startPixieTimer } from './pixieWalkMode.js';

const category = { value: pixieText('command.category'), original: 'Pixie' };

// {{{ Settings

Registry.as<IConfigurationRegistry>(ConfigurationExtensions.Configuration).registerConfiguration({
	id: 'pixie',
	order: 200,
	title: pixieText('settings.title'),
	type: 'object',
	properties: {
		[PIXIE_MASCOT_SETTING]: {
			type: 'boolean',
			default: true,
			description: pixieText('settings.mascot')
		},
		[PIXIE_WELCOME_SETTING]: {
			type: 'boolean',
			default: true,
			description: pixieText('settings.welcome')
		},
		'pixie.mascot.encouragement': {
			type: 'boolean',
			default: true,
			description: pixieText('settings.encouragement')
		},
		[PIXIE_UPDATES_CHECK_SETTING]: {
			type: 'boolean',
			default: true,
			description: pixieText('settings.updatesCheck')
		},
		[PIXIE_WHATS_NEW_SETTING]: {
			type: 'boolean',
			default: true,
			description: pixieText('settings.whatsNew')
		},
		[PIXIE_WALK_MODE_SETTING]: {
			type: 'boolean',
			default: false,
			description: pixieText('settings.walkMode')
		},
		'pixie.walkMode.water.enabled': {
			type: 'boolean',
			default: true,
			description: pixieText('settings.water')
		},
		'pixie.walkMode.water.minutes': {
			type: 'number',
			default: 45,
			minimum: 1,
			maximum: 1440,
			description: pixieText('settings.waterMinutes')
		},
		'pixie.walkMode.break.enabled': {
			type: 'boolean',
			default: true,
			description: pixieText('settings.break')
		},
		'pixie.walkMode.break.minutes': {
			type: 'number',
			default: 60,
			minimum: 1,
			maximum: 1440,
			description: pixieText('settings.breakMinutes')
		},
		'pixie.walkMode.reminders': {
			type: 'array',
			default: [],
			markdownDescription: pixieText('settings.timers'),
			items: {
				type: 'object',
				required: ['message', 'minutes'],
				properties: {
					message: { type: 'string', description: pixieText('settings.timerMessage') },
					minutes: { type: 'number', minimum: 1, maximum: 1440, description: pixieText('settings.timerMinutes') }
				}
			}
		}
	}
});

// }}}

// {{{ Language

const SPANISH_LANGUAGE_PACK = 'ms-ceintl.vscode-language-pack-es';

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.selectDisplayLanguage',
			title: { value: pixieText('command.selectLanguage'), original: 'Select Display Language' },
			category,
			f1: true
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const quickInputService = accessor.get(IQuickInputService);
		const localeService = accessor.get(ILocaleService);

		const isSpanish = /^es\b/i.test(language);
		const items: (IQuickPickItem & { extensionId?: string })[] = [
			{ id: 'en', label: 'English', description: isSpanish ? 'Inglés' : pixieText('language.current') },
			{ id: 'es', label: 'Español', description: isSpanish ? pixieText('language.current') : 'Spanish', extensionId: SPANISH_LANGUAGE_PACK }
		];

		const picked = await quickInputService.pick(items, {
			placeHolder: pixieText('language.pick'),
			activeItem: items[isSpanish ? 1 : 0]
		});
		if (!picked || picked.id === (isSpanish ? 'es' : 'en')) {
			return;
		}

		await localeService.setLocale({ id: picked.id, label: picked.label, extensionId: picked.extensionId });
	}
});

MenuRegistry.appendMenuItem(MenuId.GlobalActivity, {
	command: { id: 'pixie.selectDisplayLanguage', title: pixieText('language.menu') },
	group: '2_configuration',
	order: 8
});

// }}}

// {{{ Mascot and Walk Mode commands

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.toggleMascot',
			title: { value: pixieText('command.toggleMascot'), original: 'Show Pixie' },
			category,
			f1: true,
			toggled: ContextKeyExpr.equals(`config.${PIXIE_MASCOT_SETTING}`, true),
			menu: { id: MenuId.for('PixieSubMenu'), group: '1_pixie', order: 1 }
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		const configurationService = accessor.get(IConfigurationService);
		const enabled = configurationService.getValue<boolean>(PIXIE_MASCOT_SETTING) !== false;
		return configurationService.updateValue(PIXIE_MASCOT_SETTING, !enabled, ConfigurationTarget.USER);
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.toggleWalkMode',
			title: { value: pixieText('command.toggleWalkMode'), original: 'Walk Mode' },
			category,
			f1: true,
			toggled: ContextKeyExpr.equals(`config.${PIXIE_WALK_MODE_SETTING}`, true),
			menu: { id: MenuId.for('PixieSubMenu'), group: '2_walk', order: 1 }
		});
	}

	run(accessor: ServicesAccessor): Promise<void> {
		const configurationService = accessor.get(IConfigurationService);
		const enabled = configurationService.getValue<boolean>(PIXIE_WALK_MODE_SETTING) === true;
		return configurationService.updateValue(PIXIE_WALK_MODE_SETTING, !enabled, ConfigurationTarget.USER);
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.newTimer',
			title: { value: pixieText('command.newTimer'), original: 'New Timer...' },
			category,
			f1: true,
			menu: { id: MenuId.for('PixieSubMenu'), group: '2_walk', order: 2 }
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const quickInputService = accessor.get(IQuickInputService);

		const message = await quickInputService.input({
			prompt: pixieText('walk.timer.message'),
			placeHolder: pixieText('walk.timer.messagePlaceholder')
		});
		if (message === undefined) {
			return;
		}

		const minutes = await quickInputService.input({
			prompt: pixieText('walk.timer.minutes'),
			value: '25',
			validateInput: async value => {
				const n = Number(value);
				return Number.isFinite(n) && n >= 1 && n <= 1440 ? undefined : pixieText('walk.timer.invalid');
			}
		});
		if (minutes === undefined) {
			return;
		}

		startPixieTimer(message.trim(), Number(minutes));
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.walkModeSettings',
			title: { value: pixieText('command.walkModeSettings'), original: 'Walk Mode Settings...' },
			category,
			f1: true,
			menu: { id: MenuId.for('PixieSubMenu'), group: '2_walk', order: 3 }
		});
	}

	run(accessor: ServicesAccessor): Promise<unknown> {
		return accessor.get(ICommandService).executeCommand('workbench.action.openSettings', 'pixie.walkMode');
	}
});

registerAction2(class extends Action2 {
	constructor() {
		super({ id: PIXIE_WALK_MODE_MENU_COMMAND, title: { value: pixieText('walk.status'), original: 'Walk Mode' } });
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const quickInputService = accessor.get(IQuickInputService);
		const commandService = accessor.get(ICommandService);
		const configurationService = accessor.get(IConfigurationService);

		const enabled = configurationService.getValue<boolean>(PIXIE_WALK_MODE_SETTING) === true;
		const items: IQuickPickItem[] = [
			{ id: 'pixie.toggleWalkMode', label: pixieText(enabled ? 'walk.pick.turnOff' : 'walk.pick.turnOn') },
			{ id: 'pixie.newTimer', label: pixieText('walk.pick.timer') },
			{ id: 'pixie.walkModeSettings', label: pixieText('walk.pick.settings') }
		];
		const picked = await quickInputService.pick(items, { placeHolder: pixieText('walk.pick.placeholder') });
		if (picked?.id) {
			await commandService.executeCommand(picked.id);
		}
	}
});

MenuRegistry.appendMenuItem(MenuId.GlobalActivity, {
	title: pixieText('menu.pixie'),
	submenu: MenuId.for('PixieSubMenu'),
	group: '2_configuration',
	order: 9
} satisfies ISubmenuItem);

// Gear menu > Pixie AI. Its commands live in the built-in extension extensions/pixie-ai.
const PixieAISubMenu = MenuId.for('PixieAISubMenu');
const aiItems: [string, Parameters<typeof pixieText>[0], string, number][] = [
	['pixie.ai.openChat', 'ai.menu.open', '1_chat', 1],
	['pixie.ai.newChat', 'ai.menu.new', '1_chat', 2],
	['pixie.ai.connect', 'ai.menu.connect', '2_setup', 1],
	['pixie.ai.permissions', 'ai.menu.permissions', '2_setup', 2],
	['pixie.ai.settings', 'ai.menu.settings', '3_settings', 1],
];
for (const [id, title, group, order] of aiItems) {
	MenuRegistry.appendMenuItem(PixieAISubMenu, { command: { id, title: pixieText(title) }, group, order });
}

MenuRegistry.appendMenuItem(MenuId.GlobalActivity, {
	title: pixieText('menu.ai'),
	submenu: PixieAISubMenu,
	group: '2_configuration',
	order: 10
} satisfies ISubmenuItem);

// }}}

// {{{ First run: open the "Meet Pixie" walkthrough once

const MEET_PIXIE_WALKTHROUGH = 'pixiecode.pixie-ai#meetPixie'; // extensions/pixie-ai/package.json
const MEET_PIXIE_SHOWN_KEY = 'pixie.meetPixie.shown';

class PixieFirstRun implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pixieFirstRun';

	constructor(
		@IStorageService storageService: IStorageService,
		@IConfigurationService configurationService: IConfigurationService,
		@IExtensionService extensionService: IExtensionService,
		@ICommandService commandService: ICommandService,
	) {
		if (storageService.getBoolean(MEET_PIXIE_SHOWN_KEY, StorageScope.APPLICATION, false)) {
			return;
		}
		storageService.store(MEET_PIXIE_SHOWN_KEY, true, StorageScope.APPLICATION, StorageTarget.MACHINE);

		// someone who turned off the welcome page doesn't want it either
		if (configurationService.getValue<string>('workbench.startupEditor') === 'none') {
			return;
		}

		// the walkthrough comes from a built-in extension: wait until it is registered
		extensionService.whenInstalledExtensionsRegistered().then(() =>
			commandService.executeCommand('workbench.action.openWalkthrough', MEET_PIXIE_WALKTHROUGH, false));
	}
}

registerWorkbenchContribution2(PixieFirstRun.ID, PixieFirstRun, WorkbenchPhase.Eventually);

// }}}

registerWorkbenchContribution2(PixieMascot.ID, PixieMascot, WorkbenchPhase.AfterRestored);
registerWorkbenchContribution2(PixieWhatsNew.ID, PixieWhatsNew, WorkbenchPhase.AfterRestored);
registerWorkbenchContribution2(PixieUpdateCheck.ID, PixieUpdateCheck, WorkbenchPhase.Eventually);
registerWorkbenchContribution2(PixieWalkMode.ID, PixieWalkMode, WorkbenchPhase.AfterRestored);
