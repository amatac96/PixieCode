// Pixie Code website: English and Spanish. The page is written in English; this
// swaps every element marked data-i18n (text) or data-i18n-html (text with links
// or bold) and the aria-labels marked data-i18n-aria. The first visit follows the
// browser's language; the button in the menu switches and remembers the choice.
// Also used by the phone page (pixie/), whose title key is on <html data-i18n-title>.

(function () {
	'use strict';

	const STRINGS = {
		en: {
			'meta.title': 'Pixie Code · Pixie, your loyal code companion',
			'nav.features': 'Features',
			'nav.download': 'Download',
			'nav.community': 'Community',
			'nav.phone': 'Pixie 📱',
			'nav.lang': 'ES',
			'nav.langLabel': 'Ver en español',

			'hero.badge': 'Free · Open source · Beta',
			'hero.title': 'Pixie, your loyal<br><span>code companion.</span>',
			'hero.lead': 'Everything you love about VS Code, with a little dog who looks after you while you code.',
			'hero.download': 'Download',
			'hero.downloadFor': 'Download for {0}',
			'hero.github': 'View on GitHub',
			'hero.version': 'Version {0} · Windows · macOS · Linux',
			'hero.versionFull': 'Pixie Code {0} · VS Code {1} · Windows · macOS · Linux',
			'hero.editor': 'Pixie Code editor preview',
			'hero.pixie': 'Pixie the dog. Click to play.',
			'hero.play': 'Play with Pixie',
			'play.ball': '🎾 Throw the ball',
			'play.treat': '🦴 Give a treat',
			'play.trick': '✨ Do a trick',
			'play.nap': '💤 Take a nap',
			'play.butterfly': '🦋 Chase the butterfly',
			'play.dance': '💃 Dance',
			'play.hide': '🙈 Hide and seek',

			'say.ballGo': 'Ball! Ball! 🎾',
			'say.ballAgain': 'Again! Again! 🎾',
			'say.treat': 'Yum! A treat 🦴',
			'say.treatHappy': 'Best day ever! 💕',
			'say.paw': 'Paw! 🐾',
			'say.jump': 'Jump!',
			'say.spin': 'Spin!',
			'say.woof': 'Woof! Woof!',
			'say.napStart': 'Just five minutes...',
			'say.napWake': "I'm awake! Let's code.",
			'say.ball': 'Ball! 🎾',
			'say.yum': 'Yum! 🦴',
			'say.butterfly': 'A butterfly! 🦋',
			'say.butterflyMiss': 'So close! 🦋',
			'say.dance': 'Dance time! 🎶',
			'say.hideCount': 'Count to three!',
			'say.hideFound': 'Found me! 🙈',
			'say.pet': 'More pets, please! 💕',

			'phone.title': 'Pixie on your phone',
			'phone.lead': 'Take Pixie with you: play with her on your phone, even offline. Add her to your home screen and she opens like an app.',
			'phone.open': 'Open Pixie',
			'phone.ios': 'Open it in <b>Safari</b>, tap <b>Share</b>, then <b>Add to Home Screen</b>.',
			'phone.android': 'Open it in <b>Chrome</b>, tap the menu <b>⋮</b>, then <b>Install app</b>.',

			'pixie.title': 'Pixie · Play with Pixie',
			'pixie.back': '← Pixie Code',
			'pixie.backLabel': 'Back to the Pixie Code website',
			'pixie.treats': 'Treats today: {0}',
			'pixie.hint': 'Tap Pixie to pet her',
			'pixie.pixie': 'Pixie the dog. Tap to pet her.',
			'pixie.room': "Pixie's room",
			'toy.ball': 'Ball',
			'toy.treat': 'Treat',
			'toy.trick': 'Trick',
			'toy.nap': 'Nap',
			'toy.butterfly': 'Butterfly',
			'toy.dance': 'Dance',
			'toy.hide': 'Hide and seek',

			'features.title': 'Still VS Code. With a soul.',
			'features.lead': "Same editor, layout, shortcuts, terminal, Git and debugger. Pixie's extras are optional and can be turned off.",
			'features.pixie': 'Your companion in the corner of the editor. She naps when you stop typing, cheers when you save and plays with you in pixel art.',
			'features.walkTitle': 'Walk Mode',
			'features.walk': 'Friendly reminders to drink water and take breaks, plus your own timers. Off by default, one click away.',
			'features.ai': 'Chat about your code, find bugs, write tests and let Pixie edit files with your approval. Claude, Claude Code, Gemini or any OpenAI-compatible model.',
			'features.serversTitle': 'Servers',
			'features.servers': 'Save your servers and connect over SSH with one click. Browse and edit their files, upload and download. Like Termius, inside the editor.',
			'features.apiTitle': 'Test API',
			'features.api': 'Test your APIs like with Bruno. Requests are plain files in your project, so they go to Git with your code.',
			'features.privateTitle': 'Free and private',
			'features.private': "No account, no subscription. Microsoft's telemetry is removed. English and Spanish, with more languages to come.",
			'features.pixieTags': 'Pet · Ball · Treats · Tricks · Naps',
			'features.walkTags': 'Water · Breaks · Timers',
			'features.serversTags': 'SSH · Files · Key or password',
			'features.aiTags': 'Chat · Edits · Commands · Your own AI',
			'features.apiTags': 'Environments · {{variables}} · Git-friendly',
			'features.privateTags': 'No account · No telemetry · English / Español',
			'soon.title': 'Coming soon',
			'soon.lead': "Pixie Code is in beta and growing every week. Here is what we're working on:",
			'soon.signed': '🔏 Signed Windows installers',
			'soon.games': '🎾 New games and tricks for Pixie',
			'soon.languages': '🌎 More languages',
			'soon.arm': '💻 Windows and Linux builds for ARM',
			'soon.yours': "💡 Your ideas: tell us what you'd like",
			'soon.more': '✨ …and much more',

			'download.title': 'Download Pixie Code',
			'download.lead': 'The latest version, for every system.',
			'download.leadVersion': 'Version {0}, for every system.',
			'download.leadVersionFull': 'Pixie Code {0} · VS Code {1}, for every system.',
			'download.winSystems': 'Windows 10 and 11, x64',
			'download.winInstaller': 'Installer (.exe)',
			'download.winSystem': 'For all users',
			'download.winZip': 'Portable .zip, Windows only (USB)',
			'download.macSystems': 'Apple Silicon or Intel',
			'download.firstLaunch': 'First launch of a beta build',
			'download.firstLaunchText': 'Beta builds may not be code signed yet, so your system can warn you once:',
			'download.firstWin': '<b>Windows:</b> on "Windows protected your PC", click <b>More info</b>, then <b>Run anyway</b>.',
			'download.firstMac': '<b>macOS:</b> open the app once, then go to <b>System Settings › Privacy &amp; Security</b> and click <b>Open Anyway</b>.',
			'download.firstLinux': '<b>Linux:</b> nothing to do. For the AppImage, make it executable first (<code>chmod +x</code>).',
			'download.extensions': '🧩 <b>Extension store included.</b> More than 20,000 extensions through <a href="https://open-vsx.org">Open VSX</a>: Python, Java, Go, Rust, ESLint, Prettier, GitLens, Docker, Tailwind CSS, Live Server, themes and many more. Search and install them from the Extensions view, just like in VS Code.',

			'community.title': 'Say hi to Pixie',
			'community.lead': 'Questions, ideas and feedback are very welcome.',
			'community.bugTitle': 'Report a bug or share an idea',
			'community.bug': 'Open an issue on GitHub.',
			'community.discord': 'Write to <b>amatacx</b> for questions, suggestions or just to say hi.',
			'community.starTitle': 'Star and contribute',
			'community.star': 'The code is on GitHub under the MIT License. Pull requests welcome.',

			'footer.made': 'Made with love, and lots of walks, by <a href="https://github.com/amatac96">@amatac96</a> and Pixie.',
			'footer.legal': 'The source code is under the <a href="https://github.com/amatac96/PixieCode/blob/main/LICENSE">MIT License</a>. The Pixie Code name and logos are not; see <a href="https://github.com/amatac96/PixieCode/blob/main/TRADEMARKS.md">TRADEMARKS.md</a>. Visual Studio Code is a trademark of Microsoft Corporation. Pixie Code is not affiliated with or endorsed by Microsoft or the VSCodium project.'
		},
		es: {
			'meta.title': 'Pixie Code · Pixie, tu fiel compañera de código',
			'nav.features': 'Funciones',
			'nav.download': 'Descargar',
			'nav.community': 'Comunidad',
			'nav.phone': 'Pixie 📱',
			'nav.lang': 'EN',
			'nav.langLabel': 'View in English',

			'hero.badge': 'Gratis · Código abierto · Beta',
			'hero.title': 'Pixie, tu fiel<br><span>compañera de código.</span>',
			'hero.lead': 'Todo lo que te gusta de VS Code, con una perrita que te cuida mientras programas.',
			'hero.download': 'Descargar',
			'hero.downloadFor': 'Descargar para {0}',
			'hero.github': 'Ver en GitHub',
			'hero.version': 'Versión {0} · Windows · macOS · Linux',
			'hero.versionFull': 'Pixie Code {0} · VS Code {1} · Windows · macOS · Linux',
			'hero.editor': 'Vista previa del editor Pixie Code',
			'hero.pixie': 'Pixie, la perrita. Haz clic para jugar.',
			'hero.play': 'Juega con Pixie',
			'play.ball': '🎾 Lanzar la pelota',
			'play.treat': '🦴 Darle un premio',
			'play.trick': '✨ Hacer un truco',
			'play.nap': '💤 Tomar una siesta',
			'play.butterfly': '🦋 Atrapa la mariposa',
			'play.dance': '💃 Bailar',
			'play.hide': '🙈 Escondidas',

			'say.ballGo': '¡Pelota! ¡Pelota! 🎾',
			'say.ballAgain': '¡Otra vez! ¡Otra vez! 🎾',
			'say.treat': '¡Ñam! Una galletita 🦴',
			'say.treatHappy': '¡El mejor día! 💕',
			'say.paw': '¡Patita! 🐾',
			'say.jump': '¡Salto!',
			'say.spin': '¡Vuelta!',
			'say.woof': '¡Guau! ¡Guau!',
			'say.napStart': 'Solo cinco minutitos...',
			'say.napWake': '¡Ya desperté! A programar.',
			'say.ball': '¡Pelota! 🎾',
			'say.yum': '¡Ñam! 🦴',
			'say.butterfly': '¡Una mariposa! 🦋',
			'say.butterflyMiss': '¡Casi! 🦋',
			'say.dance': '¡A bailar! 🎶',
			'say.hideCount': '¡Cuenta hasta tres!',
			'say.hideFound': '¡Aquí estoy! 🙈',
			'say.pet': '¡Más apapachos, porfa! 💕',

			'phone.title': 'Pixie en tu celular',
			'phone.lead': 'Llévate a Pixie contigo: juega con ella en tu celular, incluso sin internet. Agrégala a tu pantalla de inicio y se abre como una app.',
			'phone.open': 'Abrir a Pixie',
			'phone.ios': 'Ábrela en <b>Safari</b>, toca <b>Compartir</b> y luego <b>Agregar a inicio</b>.',
			'phone.android': 'Ábrela en <b>Chrome</b>, toca el menú <b>⋮</b> y luego <b>Instalar app</b>.',

			'pixie.title': 'Pixie · Juega con Pixie',
			'pixie.back': '← Pixie Code',
			'pixie.backLabel': 'Volver al sitio de Pixie Code',
			'pixie.treats': 'Premios hoy: {0}',
			'pixie.hint': 'Toca a Pixie para acariciarla',
			'pixie.pixie': 'Pixie, la perrita. Tócala para acariciarla.',
			'pixie.room': 'El cuarto de Pixie',
			'toy.ball': 'Pelota',
			'toy.treat': 'Premio',
			'toy.trick': 'Truco',
			'toy.nap': 'Siesta',
			'toy.butterfly': 'Mariposa',
			'toy.dance': 'Bailar',
			'toy.hide': 'Escondidas',

			'features.title': 'Sigue siendo VS Code. Con alma.',
			'features.lead': 'El mismo editor, diseño, atajos, terminal, Git y depurador. Lo extra de Pixie es opcional y se puede apagar.',
			'features.pixie': 'Tu compañera en la esquina del editor. Se duerme cuando dejas de escribir, se alegra cuando guardas y juega contigo en pixel art.',
			'features.walkTitle': 'Modo paseo',
			'features.walk': 'Recordatorios amables para tomar agua y descansar, y tus propios temporizadores. Apagado por defecto, a un clic.',
			'features.ai': 'Platica sobre tu código, encuentra errores, escribe pruebas y deja que Pixie edite archivos con tu aprobación. Claude, Claude Code, Gemini o cualquier modelo compatible con OpenAI.',
			'features.serversTitle': 'Servidores',
			'features.servers': 'Guarda tus servidores y conéctate por SSH con un clic. Explora y edita sus archivos, sube y descarga. Como Termius, dentro del editor.',
			'features.apiTitle': 'Probar API',
			'features.api': 'Prueba tus APIs como con Bruno. Las peticiones son archivos de tu proyecto, así que van a Git con tu código.',
			'features.privateTitle': 'Gratis y privado',
			'features.private': 'Sin cuenta ni suscripción. Sin la telemetría de Microsoft. En inglés y español, con más idiomas por venir.',
			'features.pixieTags': 'Caricias · Pelota · Premios · Trucos · Siestas',
			'features.walkTags': 'Agua · Descansos · Temporizadores',
			'features.serversTags': 'SSH · Archivos · Llave o contraseña',
			'features.aiTags': 'Chat · Ediciones · Comandos · Tu propia IA',
			'features.apiTags': 'Entornos · {{variables}} · Listo para Git',
			'features.privateTags': 'Sin cuenta · Sin telemetría · English / Español',
			'soon.title': 'Próximamente',
			'soon.lead': 'Pixie Code está en beta y crece cada semana. Esto es lo que estamos preparando:',
			'soon.signed': '🔏 Instaladores de Windows firmados',
			'soon.games': '🎾 Nuevos juegos y trucos para Pixie',
			'soon.languages': '🌎 Más idiomas',
			'soon.arm': '💻 Versiones ARM para Windows y Linux',
			'soon.yours': '💡 Tus ideas: cuéntanos qué te gustaría',
			'soon.more': '✨ …y mucho más',

			'download.title': 'Descarga Pixie Code',
			'download.lead': 'La última versión, para todos los sistemas.',
			'download.leadVersion': 'Versión {0}, para todos los sistemas.',
			'download.leadVersionFull': 'Pixie Code {0} · VS Code {1}, para todos los sistemas.',
			'download.winSystems': 'Windows 10 y 11, x64',
			'download.winInstaller': 'Instalador (.exe)',
			'download.winSystem': 'Para todos los usuarios',
			'download.winZip': '.zip portátil, solo Windows (USB)',
			'download.macSystems': 'Apple Silicon o Intel',
			'download.firstLaunch': 'Primera vez que abres una beta',
			'download.firstLaunchText': 'Las versiones beta todavía pueden no estar firmadas, así que tu sistema puede avisarte una vez:',
			'download.firstWin': '<b>Windows:</b> en "Windows protegió su PC", haz clic en <b>Más información</b> y luego en <b>Ejecutar de todas formas</b>.',
			'download.firstMac': '<b>macOS:</b> abre la app una vez, luego ve a <b>Ajustes del Sistema › Privacidad y seguridad</b> y haz clic en <b>Abrir de todas formas</b>.',
			'download.firstLinux': '<b>Linux:</b> no hay que hacer nada. Para el AppImage, primero hazlo ejecutable (<code>chmod +x</code>).',
			'download.extensions': '🧩 <b>Con tienda de extensiones.</b> Más de 20,000 extensiones a través de <a href="https://open-vsx.org">Open VSX</a>: Python, Java, Go, Rust, ESLint, Prettier, GitLens, Docker, Tailwind CSS, Live Server, temas y muchas más. Búscalas e instálalas desde la vista de Extensiones, igual que en VS Code.',

			'community.title': 'Saluda a Pixie',
			'community.lead': 'Las preguntas, ideas y comentarios son muy bienvenidos.',
			'community.bugTitle': 'Reporta un error o comparte una idea',
			'community.bug': 'Abre un issue en GitHub.',
			'community.discord': 'Escribe a <b>amatacx</b> con preguntas, sugerencias o solo para saludar.',
			'community.starTitle': 'Dale una estrella y colabora',
			'community.star': 'El código está en GitHub con licencia MIT. Los pull requests son bienvenidos.',

			'footer.made': 'Hecho con cariño, y muchos paseos, por <a href="https://github.com/amatac96">@amatac96</a> y Pixie.',
			'footer.legal': 'El código fuente tiene <a href="https://github.com/amatac96/PixieCode/blob/main/LICENSE">licencia MIT</a>. El nombre y los logos de Pixie Code no; consulta <a href="https://github.com/amatac96/PixieCode/blob/main/TRADEMARKS.md">TRADEMARKS.md</a>. Visual Studio Code es una marca de Microsoft Corporation. Pixie Code no está afiliado a Microsoft ni al proyecto VSCodium, ni cuenta con su respaldo.'
		}
	};

	const STORAGE_KEY = 'pixie-code-language';
	const listeners = [];

	function saved() {
		try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
	}

	let lang = saved() || (/^es\b/i.test(navigator.language || '') ? 'es' : 'en');
	if (!STRINGS[lang]) { lang = 'en'; }

	function t(key, ...args) {
		const text = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
		return text.replace(/\{(\d+)\}/g, (match, index) => args[Number(index)] ?? match);
	}

	function apply() {
		document.documentElement.lang = lang;
		document.title = t(document.documentElement.dataset.i18nTitle || 'meta.title');
		for (const element of document.querySelectorAll('[data-i18n]')) {
			element.textContent = t(element.dataset.i18n);
		}
		for (const element of document.querySelectorAll('[data-i18n-html]')) {
			element.innerHTML = t(element.dataset.i18nHtml);
		}
		for (const element of document.querySelectorAll('[data-i18n-aria]')) {
			element.setAttribute('aria-label', t(element.dataset.i18nAria));
		}
		const toggle = document.getElementById('lang-toggle');
		if (toggle) {
			toggle.textContent = t('nav.lang');
			toggle.title = t('nav.langLabel');
			toggle.setAttribute('aria-label', t('nav.langLabel'));
		}
		for (const listener of listeners) { listener(lang); }
	}

	function setLanguage(next) {
		lang = next;
		try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode: not remembered */ }
		apply();
	}

	window.pixieI18n = {
		t,
		get lang() { return lang; },
		onChange(listener) { listeners.push(listener); }
	};

	document.addEventListener('DOMContentLoaded', () => {
		document.getElementById('lang-toggle')?.addEventListener('click', () => setLanguage(lang === 'es' ? 'en' : 'es'));
		apply();
	});
}());
