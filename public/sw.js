importScripts('/uv/uv.bundle.js');
importScripts('/uv/uv.config.js');
importScripts('/uv/uv.sw.js');
importScripts('/baremux/worker.js');

const uv = new UVServiceWorker();

const STATIC_CACHE = 'uv-static-v1';
const CACHE_ASSETS = [
    '/uv/uv.bundle.js',
    '/uv/uv.config.js',
    '/uv/uv.sw.js',
    '/baremux/index.js',
    '/baremux/worker.js'
];

self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(STATIC_CACHE).then((cache) => cache.addAll(CACHE_ASSETS))
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        Promise.all([
            clients.claim(),
            // Clean up old caches
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== STATIC_CACHE) {
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
        ])
    );
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);
    
    // Feature: Block problematic Ad/Analytics domains
    const blockedDomains = [
        'doubleclick.net',
        'googlesyndication.com',
        'googletagmanager.com',
        'google-analytics.com',
        'pagead2.googlesyndication.com'
    ];
    
    if (blockedDomains.some(domain => url.hostname.includes(domain))) {
        event.respondWith(new Response('', {
            status: 200,
            headers: { 'Content-Type': 'application/javascript' }
        }));
        return;
    }

    // Feature: Bypass proxy for specific game resources
    if (url.pathname.includes('.unity3d') || 
        url.pathname.includes('.wasm') ||
        url.pathname.includes('.pck') || 
        url.pathname.includes('.data') ||
        url.pathname.includes('/games/')) {
            if (!url.pathname.startsWith(self.__uv$config.prefix)) {
                 event.respondWith(fetch(event.request));
                 return;
            }
    }

    // UV Handler
    if (url.pathname.startsWith(self.__uv$config.prefix)) {
        event.respondWith(
            uv.fetch(event)
        );
        return;
    }

    // Fallback
    event.respondWith(fetch(event.request));
});
