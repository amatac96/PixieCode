// Pixie Code website: download links and the version line for the latest
// release (picked from the GitHub API, with the releases page as the fallback),
// cards that slide in, and Pixie playing in the editor preview (pixie-games.js).

(function () {
	'use strict';

	const REPO = 'amatac96/PixieCode';
	const i18n = window.pixieI18n || { t: key => key, onChange() { } };
	const t = (key, ...args) => i18n.t(key, ...args);

	// {{{ downloads

	const ASSETS = {
		'win-user': /UserSetup-x64-.*\.exe$/,
		'win-system': /^PixieCodeSetup-x64-.*\.exe$/,
		'win-zip': /-win32-x64-.*\.zip$/,
		'mac-arm': /\.arm64\..*\.dmg$/,
		'mac-intel': /\.x64\..*\.dmg$/,
		'linux-deb': /_amd64\.deb$/,
		'linux-rpm': /\.x86_64\.rpm$/,
		'linux-appimage': /x86_64\.AppImage$/,
		'linux-tar': /-linux-x64-.*\.tar\.gz$/,
	};

	function detectOs() {
		const platform = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '';
		const agent = navigator.userAgent || '';
		if (/win/i.test(platform) || /Windows/.test(agent)) { return 'windows'; }
		if (/mac/i.test(platform) || /Mac OS X/.test(agent)) { return /iPhone|iPad/.test(agent) ? '' : 'mac'; }
		if (/linux/i.test(platform) || /Linux/.test(agent)) { return /Android/.test(agent) ? '' : 'linux'; }
		return '';
	}

	const os = detectOs();
	const heroButton = document.getElementById('hero-download');
	const osNames = { windows: 'Windows', mac: 'macOS', linux: 'Linux' };
	let latestVersion = '';
	let pixieVersion = '';  // from a release titled "Pixie Code 0.2.0 Beta · VS Code 1.143.1"
	let vscodeVersion = '';
	// texts that depend on the system and the version, again whenever the language changes
	function dynamicTexts() {
		heroButton.textContent = os ? t('hero.downloadFor', osNames[os]) : t('hero.download');
		const hero = document.getElementById('hero-version');
		const lead = document.getElementById('download-version');
		if (pixieVersion && vscodeVersion) {
			hero.textContent = t('hero.versionFull', pixieVersion, vscodeVersion);
			lead.textContent = t('download.leadVersionFull', pixieVersion, vscodeVersion);
		} else {
			hero.textContent = latestVersion ? t('hero.version', latestVersion) : 'Windows · macOS · Linux';
			lead.textContent = latestVersion ? t('download.leadVersion', latestVersion) : t('download.lead');
		}
	}
	i18n.onChange(dynamicTexts);
	dynamicTexts();
	if (os) {
		document.querySelector(`.download[data-os="${os}"]`)?.classList.add('mine');
	}

	fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
		.then(response => response.ok ? response.json() : Promise.reject(new Error(String(response.status))))
		.then(release => {
			const assets = release.assets || [];
			const find = key => assets.find(asset => ASSETS[key].test(asset.name));
			for (const link of document.querySelectorAll('[data-asset]')) {
				const asset = find(link.dataset.asset);
				if (asset) {
					link.href = asset.browser_download_url;
				}
			}
			latestVersion = release.tag_name;
			const title = release.name || '';
			const pixie = /Pixie Code (\d+\.\d+\.\d+)/.exec(title);
			const vscode = /VS Code (\d+\.\d+\.\d+)/.exec(title);
			if (pixie && vscode) {
				pixieVersion = pixie[1];
				vscodeVersion = vscode[1];
			}
			dynamicTexts();

			// the big button downloads straight away for your system
			// (browsers don't say Apple Silicon or Intel: most Macs today are Apple Silicon)
			const direct = { windows: 'win-user', mac: 'mac-arm', linux: 'linux-deb' }[os];
			const asset = direct && find(direct);
			if (asset) {
				heroButton.href = asset.browser_download_url;
			}
		})
		.catch(() => { /* no release yet, or offline: the links go to the releases page */ });

	// }}}

	// {{{ cards slide in once as they scroll into view (hidden only when this can show them)

	if ('IntersectionObserver' in window) {
		const observer = new IntersectionObserver(entries => {
			for (const entry of entries) {
				if (entry.isIntersecting) {
					const element = entry.target;
					element.classList.add('visible');
					observer.unobserve(element);
					// once in, hover effects get their own quick transitions back
					setTimeout(() => { element.style.transitionDelay = ''; element.classList.add('revealed'); }, 900);
				}
			}
		}, { threshold: 0.12 });
		document.querySelectorAll('.reveal').forEach((element, index) => {
			element.style.transitionDelay = `${(index % 3) * 80}ms`;
			observer.observe(element);
		});
		document.documentElement.classList.add('reveal-ready');
	}

	// }}}

	// {{{ Pixie in pixel art (the games live in pixie-games.js)

	const stage = document.getElementById('stage');
	const canvas = document.getElementById('pixie');
	if (!window.PIXIE_SPRITES || !window.PixieGames || !stage || !canvas) { return; }

	// a still Pixie in the phone mock-up of the "Pixie on your phone" section
	const phonePixie = document.getElementById('phone-pixie');
	if (phonePixie) {
		window.PixieGames.paintSprite(phonePixie, window.PIXIE_SPRITES.frames.sit, 3, true);
	}

	const buttons = document.querySelectorAll('.play-buttons button');
	const pixie = window.PixieGames.create({ stage, canvas, buttons, t, scale: 3, floor: 8 });

	canvas.addEventListener('click', () => pixie.play('ball'));
	buttons.forEach(button => button.addEventListener('click', () => pixie.play(button.dataset.play)));
	pixie.start(0.62, true);

	// }}}
}());
