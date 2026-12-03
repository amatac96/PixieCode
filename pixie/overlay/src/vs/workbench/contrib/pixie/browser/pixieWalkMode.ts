/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// Pixie Code: Walk Mode. Friendly reminders to drink water and take breaks, plus the
// user's own repeating reminders and one-off timers. Off by default. Pixie says the
// reminder in a speech bubble; when she is hidden, a notification is shown instead.

import { Disposable, MutableDisposable, toDisposable } from '../../../../base/common/lifecycle.js';
import Severity from '../../../../base/common/severity.js';
import { ConfigurationTarget, IConfigurationService } from '../../../../platform/configuration/common/configuration.js';
import { INotificationService } from '../../../../platform/notification/common/notification.js';
import { IWorkbenchContribution } from '../../../common/contributions.js';
import { IStatusbarEntryAccessor, IStatusbarService, StatusbarAlignment } from '../../../services/statusbar/browser/statusbar.js';
import { pixieText } from '../common/pixieStrings.js';
import { pixieSay } from './pixieMascot.js';

export const PIXIE_WALK_MODE_SETTING = 'pixie.walkMode.enabled';
export const PIXIE_WALK_MODE_MENU_COMMAND = 'pixie.walkMode.menu';

const MINUTE = 60 * 1000;
const SNOOZE_MS = 5 * MINUTE;

interface IReminder {
	readonly id: string;
	readonly message: string;
	readonly everyMs: number | undefined; // undefined: one-off timer
	nextAt: number;
	showing: boolean;
}

interface ICustomTimerSetting {
	readonly message?: string;
	readonly minutes?: number;
}

let activeWalkMode: PixieWalkMode | undefined;

/** Starts a one-off timer. Used by the "New Timer" command. Works even when Walk Mode is off. */
export function startPixieTimer(message: string, minutes: number): void {
	activeWalkMode?.addTimer(message, minutes);
}

export class PixieWalkMode extends Disposable implements IWorkbenchContribution {

	static readonly ID = 'workbench.contrib.pixieWalkMode';

	private reminders: IReminder[] = [];
	private readonly timers: IReminder[] = [];
	private readonly statusEntry = this._register(new MutableDisposable<IStatusbarEntryAccessor>());
	private enabled = false;

	constructor(
		@IConfigurationService private readonly configurationService: IConfigurationService,
		@INotificationService private readonly notificationService: INotificationService,
		@IStatusbarService private readonly statusbarService: IStatusbarService,
	) {
		super();
		activeWalkMode = this;
		this._register(toDisposable(() => { if (activeWalkMode === this) { activeWalkMode = undefined; } }));

		this.readSettings(false);
		this._register(this.configurationService.onDidChangeConfiguration(e => {
			if (e.affectsConfiguration('pixie.walkMode')) {
				this.readSettings(e.affectsConfiguration(PIXIE_WALK_MODE_SETTING));
			}
		}));

		const tick = setInterval(() => this.tick(), 15 * 1000);
		this._register(toDisposable(() => clearInterval(tick)));
	}

	private readSettings(announce: boolean): void {
		const wasEnabled = this.enabled;
		this.enabled = this.configurationService.getValue<boolean>(PIXIE_WALK_MODE_SETTING) === true;

		const wanted: { id: string; message: string; minutes: number }[] = [];
		if (this.configurationService.getValue<boolean>('pixie.walkMode.water.enabled') !== false) {
			wanted.push({ id: 'water', message: pixieText('walk.water'), minutes: this.minutes('pixie.walkMode.water.minutes', 45) });
		}
		if (this.configurationService.getValue<boolean>('pixie.walkMode.break.enabled') !== false) {
			wanted.push({ id: 'break', message: pixieText('walk.break'), minutes: this.minutes('pixie.walkMode.break.minutes', 60) });
		}
		const custom = this.configurationService.getValue<ICustomTimerSetting[]>('pixie.walkMode.reminders');
		if (Array.isArray(custom)) {
			custom.forEach((timer, index) => {
				const minutes = Number(timer?.minutes);
				if (typeof timer?.message === 'string' && timer.message.trim() && minutes >= 1) {
					wanted.push({ id: `custom-${index}`, message: timer.message.trim(), minutes: Math.min(minutes, 1440) });
				}
			});
		}

		// Keep the countdown of reminders that did not change, restart the others
		const now = Date.now();
		this.reminders = wanted.map(w => {
			const existing = this.reminders.find(r => r.id === w.id && r.message === w.message && r.everyMs === w.minutes * MINUTE);
			return existing && wasEnabled ? existing : { id: w.id, message: w.message, everyMs: w.minutes * MINUTE, nextAt: now + w.minutes * MINUTE, showing: false };
		});

		if (announce && this.enabled !== wasEnabled) {
			this.tell(pixieText(this.enabled ? 'walk.on' : 'walk.off'));
		}

		this.updateStatus();
	}

	private minutes(setting: string, fallback: number): number {
		const value = Number(this.configurationService.getValue(setting));
		return value >= 1 ? Math.min(value, 1440) : fallback;
	}

	addTimer(message: string, minutes: number): void {
		this.timers.push({ id: `timer-${Date.now()}`, message: message || pixieText('walk.timer.default'), everyMs: undefined, nextAt: Date.now() + minutes * MINUTE, showing: false });
		this.tell(pixieText('walk.timer.set', minutes));
		this.updateStatus();
	}

	private tick(): void {
		const now = Date.now();
		const due = [...(this.enabled ? this.reminders : []), ...this.timers].filter(r => !r.showing && r.nextAt <= now);
		for (const reminder of due) {
			this.remind(reminder);
		}
		this.updateStatus();
	}

	private async remind(reminder: IReminder): Promise<void> {
		reminder.showing = true;
		const choice = await this.ask(reminder.message);
		reminder.showing = false;

		if (reminder.everyMs === undefined) {
			// one-off timer: snooze or forget
			const index = this.timers.indexOf(reminder);
			if (choice === 'later') {
				reminder.nextAt = Date.now() + SNOOZE_MS;
			} else if (index >= 0) {
				this.timers.splice(index, 1);
			}
		} else {
			reminder.nextAt = Date.now() + (choice === 'later' ? SNOOZE_MS : reminder.everyMs);
		}
		this.updateStatus();
	}

	/** Shows a reminder and resolves with 'done', 'later' or undefined (closed). */
	private ask(message: string): Promise<string | undefined> {
		const actions = [
			{ id: 'done', label: pixieText('walk.done'), primary: true },
			{ id: 'later', label: pixieText('walk.later') }
		];

		const answer = pixieSay(message, { actions });
		if (answer) {
			return answer;
		}

		return new Promise(resolve => {
			const handle = this.notificationService.prompt(Severity.Info, message,
				actions.map(action => ({ label: action.label, run: () => resolve(action.id) })),
				{ onCancel: () => resolve(undefined), sticky: true });
			const listener = handle.onDidClose(() => { listener.dispose(); resolve(undefined); });
		});
	}

	private tell(message: string): void {
		if (!pixieSay(message, { timeout: 4500 })) {
			this.notificationService.info(message);
		}
	}

	private updateStatus(): void {
		const upcoming = [...(this.enabled ? this.reminders : []), ...this.timers].filter(r => !r.showing);
		if (!this.enabled && !this.timers.length) {
			this.statusEntry.clear();
			return;
		}

		const next = upcoming.length ? Math.min(...upcoming.map(r => r.nextAt)) : undefined;
		const minutesLeft = next === undefined ? undefined : Math.max(0, Math.ceil((next - Date.now()) / MINUTE));
		const text = minutesLeft === undefined ? '🐾' : `🐾 ${minutesLeft}m`;
		const tooltip = minutesLeft === undefined ? pixieText('walk.status') : `${pixieText('walk.status')}: ${pixieText('walk.status.next', minutesLeft)}`;

		const entry = {
			name: pixieText('walk.status'),
			text,
			ariaLabel: tooltip,
			tooltip,
			command: PIXIE_WALK_MODE_MENU_COMMAND
		};

		if (this.statusEntry.value) {
			this.statusEntry.value.update(entry);
		} else {
			this.statusEntry.value = this.statusbarService.addEntry(entry, 'pixie.walkMode', StatusbarAlignment.RIGHT, -100);
		}
	}

	setEnabled(enabled: boolean): Promise<void> {
		return this.configurationService.updateValue(PIXIE_WALK_MODE_SETTING, enabled, ConfigurationTarget.USER);
	}
}
