/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: "Check for Updates..." in the gear menu, always visible.
// When the built-in update service works (release builds with an updateUrl) it
// just runs it. Otherwise (local builds, or updates turned off) it reads the
// latest.json of the PixieCode-versions repo itself and offers the download page.

import { CancellationToken } from '../../../../base/common/cancellation.js';
import { isLinux, isMacintosh } from '../../../../base/common/platform.js';
import { arch } from '../../../../base/common/process.js';
import { URI } from '../../../../base/common/uri.js';
import { Action2, MenuId, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { INotificationService, Severity } from '../../../../platform/notification/common/notification.js';
import { IOpenerService } from '../../../../platform/opener/common/opener.js';
import { IProductService } from '../../../../platform/product/common/productService.js';
import { asText, IRequestService } from '../../../../platform/request/common/request.js';
import { IUpdateService, StateType } from '../../../../platform/update/common/update.js';
import { pixieText } from '../common/pixieStrings.js';

const VERSIONS_URL = 'https://raw.githubusercontent.com/amatac96/PixieCode-versions/refs/heads/main';
const DOWNLOAD_URL = 'https://github.com/amatac96/PixieCode/releases';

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

		const current = productService.version; // build number, used to compare
		const shown = (productService as unknown as { pixieVersion?: string }).pixieVersion ?? current; // what people read
		const base = (productService.updateUrl || VERSIONS_URL).replace(/\/+$/, '');
		const url = `${base}/${latestJsonPath(productService.quality || 'stable', productService.target)}`;
		const downloadUrl = productService.downloadUrl || DOWNLOAD_URL;

		const progress = notificationService.notify({ severity: Severity.Info, message: pixieText('updates.checking'), progress: { infinite: true } });
		try {
			const context = await requestService.request({ type: 'GET', url, timeout: 15000, callSite: 'pixie.checkForUpdates' }, CancellationToken.None);
			const status = context.res.statusCode ?? 0;
			if (status === 404) {
				progress.updateMessage(pixieText('updates.none', shown));
				return;
			}
			if (status < 200 || status >= 300) {
				throw new Error(`HTTP ${status}`);
			}
			const latest = JSON.parse((await asText(context)) || '{}') as { name?: string; productVersion?: string; pixieVersion?: string };
			const latestVersion = latest.name || latest.productVersion;
			if (!latestVersion) {
				throw new Error('latest.json has no version');
			}
			if (compareVersions(latestVersion, current) > 0) {
				progress.close();
				notificationService.prompt(Severity.Info, pixieText('updates.available', latest.pixieVersion && latest.pixieVersion !== shown ? latest.pixieVersion : latestVersion, latest.pixieVersion && latest.pixieVersion !== shown ? shown : current), [{
					label: pixieText('updates.download'),
					run: () => openerService.open(URI.parse(downloadUrl), { openExternal: true })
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
