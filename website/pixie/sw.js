// Pixie on your phone: service worker. Keeps the page and everything it needs in
// a cache so Pixie works offline, serving from the cache first and the network
// when something is missing. Change CACHE whenever any of these files change
// (including ../i18n.js, ../pixie-games.js and the sprites) so phones pick it up.

const CACHE = 'pixie-v1';
const FILES = [
	'./',
	'./index.html',
	'./pixie.css',
	'./pixie.js',
	'./manifest.webmanifest',
	'./icon-192.png',
	'./icon-512.png',
	'./apple-touch-icon.png',
	'../i18n.js',
	'../pixie-games.js',
	'../assets/pixie-sprites.js',
];

self.addEventListener('install', event => {
	event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
	event.waitUntil(
		caches.keys()
			.then(keys => Promise.all(keys.filter(key => key.startsWith('pixie-') && key !== CACHE).map(key => caches.delete(key))))
			.then(() => self.clients.claim())
	);
});

self.addEventListener('fetch', event => {
	const request = event.request;
	if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) { return; }
	event.respondWith(
		caches.match(request, { ignoreSearch: true }).then(cached => cached || fetch(request).then(response => {
			if (response.ok && response.type === 'basic') {
				const copy = response.clone();
				caches.open(CACHE).then(cache => cache.put(request, copy));
			}
			return response;
		}).catch(() => request.mode === 'navigate' ? caches.match('./') : Response.error()))
	);
});
