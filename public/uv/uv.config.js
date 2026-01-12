/* global __uv$config */
self.__uv$config = {
    prefix: '/service/',
    bare: '/bare/',
    encodeUrl: Ultraviolet.codec.plain.encode,
    decodeUrl: Ultraviolet.codec.plain.decode,
    handler: '/uv/uv.handler.js',
    bundle: '/uv/uv.bundle.js',
    config: '/uv/uv.config.js',
    sw: '/uv/uv.sw.js',
};

// [AURA PATCH] Polyfill atob to prevent InvalidCharacterError crashes in games
if (typeof window !== 'undefined') {
    const originalAtob = window.atob;
    window.atob = function (str) {
        try {
            return originalAtob(str);
        } catch (e) {
            // Attempt to fix padding
            try {
                return originalAtob(str + '='.repeat((4 - str.length % 4) % 4));
            } catch (e2) {
                console.warn('[Aura] Suppressed atob error (uv.config):', e);
                return '';
            }
        }
    };
}
