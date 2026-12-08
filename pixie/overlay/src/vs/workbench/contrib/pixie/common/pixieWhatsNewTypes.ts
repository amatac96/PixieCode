/*---------------------------------------------------------------------------------------------
 *  Copyright (c) The Pixie Code contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// The shape of pixie/whats-new.json, which prepare_pixie.sh turns into pixieWhatsNewData.ts.

export interface IPixieReleaseNotes {
	readonly new: readonly string[];
	readonly improved: readonly string[];
	readonly fixed: readonly string[];
}

export interface IPixieRelease {
	readonly version: string;
	/** yyyy-mm-dd */
	readonly date: string;
	readonly en: IPixieReleaseNotes;
	readonly es: IPixieReleaseNotes;
}
