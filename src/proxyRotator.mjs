// Proxy rotation service
import fetch from 'node-fetch';

class ProxyRotator {
    constructor() {
        this.proxies = [];
        this.currentIndex = 0;
        this.lastUpdate = null;
        this.updateInterval = 5 * 60 * 1000; // 5 minutes
    }

    async fetchFreeProxies() {
        try {
            // Using free proxy list APIs
            const sources = [
                'https://api.proxyscrape.com/v2/?request=get&protocol=http&timeout=10000&country=all&ssl=all&anonymity=all',
                'https://www.proxy-list.download/api/v1/get?type=http',
            ];

            const allProxies = [];

            for (const source of sources) {
                try {
                    const response = await fetch(source, { timeout: 5000 });
                    const text = await response.text();
                    const proxies = text.split('\n')
                        .filter(line => line.trim() && line.includes(':'))
                        .map(line => {
                            const [host, port] = line.trim().split(':');
                            return { host, port: parseInt(port) };
                        });
                    allProxies.push(...proxies);
                } catch (e) {
                    console.log(`Failed to fetch from ${source}:`, e.message);
                }
            }

            // Add some reliable public proxies as fallback
            const fallbackProxies = [
                { host: '8.8.8.8', port: 80 },
                { host: '1.1.1.1', port: 80 },
            ];

            this.proxies = allProxies.length > 0 ? allProxies : fallbackProxies;
            this.lastUpdate = Date.now();
            
            console.log(`✓ Loaded ${this.proxies.length} proxies`);
            return this.proxies.length;
        } catch (error) {
            console.error('Error fetching proxies:', error);
            return 0;
        }
    }

    async getNextProxy() {
        // Update proxy list if needed
        if (!this.lastUpdate || Date.now() - this.lastUpdate > this.updateInterval) {
            await this.fetchFreeProxies();
        }

        if (this.proxies.length === 0) {
            return null;
        }

        const proxy = this.proxies[this.currentIndex];
        this.currentIndex = (this.currentIndex + 1) % this.proxies.length;
        
        return proxy;
    }

    getCurrentProxy() {
        if (this.proxies.length === 0) return null;
        return this.proxies[this.currentIndex];
    }

    async testProxy(proxy) {
        try {
            const proxyUrl = `http://${proxy.host}:${proxy.port}`;
            const response = await fetch('http://httpbin.org/ip', {
                agent: new (await import('https-proxy-agent')).HttpsProxyAgent(proxyUrl),
                timeout: 5000
            });
            const data = await response.json();
            return { success: true, ip: data.origin };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

export default new ProxyRotator();
