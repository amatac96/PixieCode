/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: "Check for Updates..." in the gear menu, always visible.
// When the built-in update service works (Windows release builds) it just runs it.
// Where it is off (macOS without an Apple certificate, which can't install updates
// by itself; local builds) Pixie reads the latest.json of the
// PixieCode-versions repo itself, and also checks on its own after starting: a
// notification offers to download the new version.

import { CancellationToken } from '../../../../base/common/cancellation.js';
import { isLinux, isMacintosh } from '../../../../base/common/platform.js';
import { arch } from '../../../../base/common/process.js';
import { URI } from '../../../../base/common/uri.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { mainWindow } from '../../../../base/browser/window.js';
import { IStorageService, StorageScope, StorageTarget } from '../../../../platform/storage/common/storage.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { asText, IRequestService } from '../../../../platform/request/common/request.js';
import { IUpdateService, StateType } from '../../../../platform/update/common/update.js';
import { pixieText } from '../common/pixieStrings.js';

const VERSIONS_URL = 'https://raw.githubusercontent.com/amatac96/PixieCode-versions/refs/heads/main';
const DOWNLOAD_URL = 'https://github.com/amatac96/PixieCode/releases/latest';
export const PIXIE_UPDATES_CHECK_SETTING = 'pixie.updates.check';
const NOTIFIED_KEY = 'pixie.updates.notified';
const FIRST_CHECK_MS = 20 * 1000;
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

/** Same folder layout update_version.sh writes. */
function latestJsonPath(quality: string, target: string | undefined): string {
	const cpu = arch ?? 'x64';
	if (isMacintosh) {
		return `${quality}/darwin/${cpu}/latest.json`;
	}
	if (isLinux) {
		return `${quality}/linux/${cpu}/latest.json`;
	}
	return `${quality}/win32/${cpu}/${target === 'system' ? 'system' : 'user'}/latest.json`;
}

/** 1 when a is newer than b, -1 when older, 0 when equal. */
function compareVersions(a: string, b: string): number {
	const pa = a.split(/[.-]/).map(n => parseInt(n, 10) || 0);
	const pb = b.split(/[.-]/).map(n => parseInt(n, 10) || 0);
	for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
		const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
		if (diff !== 0) {
			return diff > 0 ? 1 : -1;
		}
	}
	return 0;
}

interface ILatest {
	/** build number of the newest release (to compare) */
	readonly version: string;
	/** what people read: the Pixie version, or the build number */
	readonly label: string;
	/** the running version, in the same terms as label */
	readonly currentLabel: string;
	readonly newer: boolean;
}

/** Reads latest.json. Undefined when nothing has been published for this system yet. */
async function fetchLatest(productService: IProductService, requestService: IRequestService): Promise<ILatest | undefined> {
	const current = productService.version; // build number, used to compare
	const shown = (productService as unknown as { pixieVersion?: string }).pixieVersion || current; // what people read
	const base = (productService.updateUrl || VERSIONS_URL).replace(/\/+$/, '');
	const url = `${base}/${latestJsonPath(productService.quality || 'stable', productService.target)}`;

	const context = await requestService.request({ type: 'GET', url, timeout: 15000, callSite: 'pixie.checkForUpdates' }, CancellationToken.None);
	const status = context.res.statusCode ?? 0;
	if (status === 404) {
		return undefined;
	}
	if (status < 200 || status >= 300) {
		throw new Error(`HTTP ${status}`);
	}
	const latest = JSON.parse((await asText(context)) || '{}') as { name?: string; productVersion?: string; pixieVersion?: string };
	const version = latest.name || latest.productVersion;
	if (!version) {
		throw new Error('latest.json has no version');
	}
	// Pixie versions when they differ, otherwise the build numbers
	const usePixie = !!latest.pixieVersion && latest.pixieVersion !== shown;
	return { version, label: usePixie ? latest.pixieVersion! : version, currentLabel: usePixie ? shown : current, newer: compareVersions(version, current) > 0 };
}

function downloadUrl(productService: IProductService): string {
	return productService.downloadUrl ? `${productService.downloadUrl.replace(/\/+$/, '')}/latest` : DOWNLOAD_URL;
}

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'pixie.checkForUpdates',
			title: { value: pixieText('command.checkUpdates'), original: 'Check for Updates...' },
			category: { value: pixieText('command.category'), original: 'Pixie' },
			f1: true,
			// the built-in entry shows itself when the update service is on
			menu: { id: MenuId.GlobalActivity, group: '7_update', order: 1, when: ContextKeyExpr.equals('updateState', StateType.Disabled) }
		});
	}

	async run(accessor: ServicesAccessor): Promise<void> {
		const updateService = accessor.get(IUpdateService);
		const commandService = accessor.get(ICommandService);
		const notificationService = accessor.get(INotificationService);
		const requestService = accessor.get(IRequestService);
		const productService = accessor.get(IProductService);
		const openerService = accessor.get(IOpenerService);

		if (updateService.state.type === StateType.Idle) {
			await commandService.executeCommand('update.checkForUpdate');
			return;
		}

		const shown = (productService as unknown as { pixieVersion?: string }).pixieVersion || productService.version;
		const progress = notificationService.notify({ severity: Severity.Info, message: pixieText('updates.checking'), progress: { infinite: true } });
		try {
			const latest = await fetchLatest(productService, requestService);
			if (!latest) {
				progress.updateMessage(pixieText('updates.none', shown));
			} else if (latest.newer) {
				progress.close();
				notificationService.prompt(Severity.Info, pixieText('updates.available', latest.label, latest.currentLabel), [{
					label: pixieText('updates.download'),
					run: () => openerService.open(URI.parse(downloadUrl(productService)), { openExternal: true })
				}]);
			} else {
				progress.updateMessage(pixieText('updates.latest', shown));
			}
		} catch (error) {
			progress.close();
			notificationService.notify({ severity: Severity.Warning, message: pixieText('updates.error', error instanceof Error ? error.message : String(error)) });
		} finally {
			progress.progress.done();
		}
	}
});

/**
 * Where the built-in updater is off, checks for a new version by itself a little
 * after starting and every few hours, and offers the download (once a day per version).
 */
export class PixieUpdateCheck extends Disposable implements IWorkbenchContribution {
	static readonly ID = 'workbench.contrib.pixieUpdateCheck';

	constructor(
		@IUpdateService private readonly updateService: IUpdateService,
		@IProductService private readonly productService: IProductService,
		@IRequestService private readonly requestService: IRequestService,
		@INotificationService private readonly notificationService: INotificationService,
		@IOpenerService private readonly openerService: IOpenerService,
		@IStorageService private readonly storageService: IStorageService,
		@IConfigurationService private readonly configurationService: IConfigurationService,
	) {
		super();
		const first = mainWindow.setTimeout(() => this.check(), FIRST_CHECK_MS);
		const every = mainWindow.setInterval(() => this.check(), CHECK_EVERY_MS);
		this._register({ dispose: () => { mainWindow.clearTimeout(first); mainWindow.clearInterval(every); } });
	}

	private async check(): Promise<void> {
		// the built-in updater handles it, or the person turned this off
		if (this.updateService.state.type !== StateType.Disabled || this.configurationService.getValue<boolean>(PIXIE_UPDATES_CHECK_SETTING) === false) {
			return;
		}
		let latest: ILatest | undefined;
		try {
			latest = await fetchLatest(this.productService, this.requestService);
		} catch {
			return; // offline: try again later, quietly
		}
		if (!latest?.newer) {
			return;
		}
		const today = new Date().toDateString();
		const mark = `${latest.version}|${today}`;
		if (this.storageService.get(NOTIFIED_KEY, StorageScope.APPLICATION) === mark) {
			return;
		}
		this.storageService.store(NOTIFIED_KEY, mark, StorageScope.APPLICATION, StorageTarget.MACHINE);
		this.notificationService.prompt(Severity.Info, pixieText('updates.available', latest.label, latest.currentLabel), [{
			label: pixieText('updates.download'),
			run: () => this.openerService.open(URI.parse(downloadUrl(this.productService)), { openExternal: true })
		}]);
	}
}
