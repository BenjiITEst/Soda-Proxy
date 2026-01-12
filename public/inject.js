// Script to inject into proxied pages to prevent external navigation
// This ensures all links stay within the iframe

(function() {
    'use strict';
    
    // [AURA PATCH] Safe atob to prevent game crashes
    const originalAtob = window.atob;
    window.atob = function (str) {
        try {
            return originalAtob(str);
        } catch (e) {
            // Attempt to fix padding
            try {
                return originalAtob(str + '='.repeat((4 - str.length % 4) % 4));
            } catch (e2) {
                console.warn('[Aura] Suppressed atob error:', e);
                return ''; 
            }
        }
    };
    
    // Intercept all clicks on links
    document.addEventListener('click', function(e) {
        let target = e.target;
        
        // Find the closest anchor tag
        while (target && target.tagName !== 'A') {
            target = target.parentElement;
        }
        
        if (target && target.tagName === 'A') {
            const href = target.getAttribute('href');
            
            // If link has target="_blank" or similar, set to _self
            if (target.hasAttribute('target')) {
                target.target = '_self';
            }
            
            // Prevent opening in new window
            if (href && (href.startsWith('http') || href.startsWith('//'))) {
                // Let the proxy handle it normally, but ensure it stays in same frame
                target.target = '_self';
            }
        }
    }, true);
    
    // Override window.open to prevent popups
    const originalOpen = window.open;
    window.open = function(url, name, features) {
        // Instead of opening a new window, navigate in the current frame
        if (url) {
            window.location.href = url;
        }
        // Return a dummy window object that mimics a real window to prevent crashes
        return {
            close: () => {},
            focus: () => {},
            blur: () => {},
            postMessage: () => {},
            addEventListener:() => {},
            removeEventListener: () => {},
            closed: false,
            location: window.location,
            document: window.document,
            // Proxied games might check for these
            opener: window,
            parent: window
        };
    };
    
    // Prevent forms from opening in new windows
    document.addEventListener('submit', function(e) {
        const form = e.target;
        if (form && form.tagName === 'FORM') {
            if (form.hasAttribute('target')) {
                form.target = '_self';
            }
        }
    }, true);
    
    // MutationObserver removed for performance. 
    // Event delegation (above) handles dynamic links sufficiently without crashing web games.
    
    console.log('Aura Proxy: Link interception active');
})();
