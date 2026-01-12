import express from 'express';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import helmet from 'helmet';
import wisp from 'wisp-server-node';
import { uvPath } from '@titaniumnetwork-dev/ultraviolet';
import { epoxyPath } from '@mercuryworkshop/epoxy-transport';
import { libcurlPath } from '@mercuryworkshop/libcurl-transport';
import { baremuxPath } from '@mercuryworkshop/bare-mux/node';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import cluster from 'node:cluster';
import { availableParallelism } from 'node:os';

dotenv.config();

const __dirname = fileURLToPath(new URL('.', import.meta.url));
const PORT = process.env.PORT || 8081;

// Global cache for IP info
let cachedIpInfo = null;
let lastIpFetch = 0;
const IP_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// Clustering implementation
if (cluster.isPrimary) {
    const numCPUs = availableParallelism();
    console.log(`Primary ${process.pid} is running`);
    console.log(`Forking ${numCPUs} workers...`);

    // Fork workers.
    for (let i = 0; i < numCPUs; i++) {
        cluster.fork();
    }

    cluster.on('exit', (worker, code, signal) => {
        console.log(`worker ${worker.process.pid} died. Restarting...`);
        cluster.fork();
    });
} else {
    // Worker sharing the TCP connection
    const app = express();

    // Request logging for debugging 404s (Worker ID included)
    app.use((req, res, next) => {
        console.log(`[Worker ${process.pid}] [${new Date().toISOString()}] ${req.method} ${req.url}`);
        next();
    });

    const server = createServer(app);

    // Optimizations: Compression and Security
    app.use(compression());
    app.use(helmet({
        contentSecurityPolicy: false,
        crossOriginEmbedderPolicy: { policy: "require-corp" },
        crossOriginOpenerPolicy: { policy: "same-origin" },
        frameguard: false
    }));

    // JSON parsing
    app.use(express.json());

    // API endpoint to check current IP (with manual caching)
    app.get('/api/ip', async (req, res) => {
        const now = Date.now();
        // Simple in-memory cache per worker (sufficient for this use case)
        if (cachedIpInfo && (now - lastIpFetch < IP_CACHE_TTL)) {
            return res.json(cachedIpInfo);
        }

        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            
            const ipInfo = await fetch(`https://ipapi.co/${data.ip}/json/`);
            const info = await ipInfo.json();
            
            cachedIpInfo = {
                ip: data.ip,
                country: info.country_name,
                city: info.city,
                isp: info.org,
                masked: false,
                timestamp: now
            };
            lastIpFetch = now;
            
            res.json(cachedIpInfo);
        } catch (error) {
            console.error('[Worker ' + process.pid + '] IP Fetch Failed:', error.message);
            // Fallback mock data to prevent 500 error
            res.json({
                ip: '127.0.0.1',
                country: 'Unknown',
                city: 'Unknown',
                isp: 'Hidden',
                masked: true,
                timestamp: Date.now()
            });
        }
    });

    app.get('/api/proxy-status', (req, res) => {
        res.json({
            enabled: false,
            message: 'Para ocultar tu IP real, necesitas configurar un proxy externo o VPN',
            recommendation: 'Considera usar servicios como ProtonVPN, NordVPN, o configurar Tor'
        });
    });

    // Static files with different caching strategies
    const proxyStaticOptions = {
        maxAge: '7d',
        setHeaders: (res, path) => {
            if (path.endsWith('.js') || path.endsWith('.mjs')) {
                res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
            }
            if (path.endsWith('.wasm')) {
                res.setHeader('Content-Type', 'application/wasm');
            }
            res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
            res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        }
    };

    console.log(`[Worker ${process.pid}] Mounting UV/Epoxy/Libcurl/BareMux endpoints`);
    console.log(`[Debug] uvPath: ${uvPath}`);
    console.log(`[Debug] epoxyPath: ${epoxyPath}`);
    console.log(`[Debug] baremuxPath: ${baremuxPath}`);
    
    // [CRITICAL FIX] Serve custom config instead of default from node_modules
    app.get('/uv/uv.config.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(__dirname, '../public/uv/uv.config.js'), res);
    });

    app.use('/uv/', express.static(uvPath, proxyStaticOptions));
    app.use('/scramjet/', express.static(join(__dirname, '../public/scramjet'), proxyStaticOptions));
    app.use('/epoxy/', express.static(epoxyPath, proxyStaticOptions));
    app.use('/libcurl/', express.static(libcurlPath, proxyStaticOptions));
    app.use('/baremux/', express.static(baremuxPath, proxyStaticOptions));

    // Helper to serve file safely
    const serveFile = (path, res) => {
        res.sendFile(path, (err) => {
            if (err) {
                console.error(`Failed to serve ${path}:`, err);
                if (!res.headersSent) res.status(404).send('Not Found');
            }
        });
    };

    // Fallback: Serve UV files from root if requested there (common issue)
    app.get('/uv.bundle.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript'); 
        serveFile(join(uvPath, 'uv.bundle.js'), res);
    });
    app.get('/uv.handler.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(uvPath, 'uv.handler.js'), res);
    });
    app.get('/uv.client.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(uvPath, 'uv.client.js'), res);
    });
    app.get('/uv.config.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(__dirname, '../public/uv/uv.config.js'), res);
    });
    app.get('/uv.sw.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(uvPath, 'uv.sw.js'), res);
    });

    // Fallback: Explicitly serve BareMux files
    app.get('/baremux/worker.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(baremuxPath, 'worker.js'), res);
    });
    app.get('/baremux/index.js', (req, res) => {
        res.setHeader('Content-Type', 'application/javascript');
        serveFile(join(baremuxPath, 'index.js'), res);
    });

    const publicPath = join(__dirname, '../public');
    app.use(express.static(publicPath, {
        maxAge: '1h',
        setHeaders: (res, path) => {
            if (path.endsWith('.mjs')) res.setHeader('Content-Type', 'application/javascript');
            if (path.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm');
            res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
            res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
        }
    }));

    app.get('/', (req, res) => {
        res.sendFile(join(__dirname, '../public/index.html'));
    });

    // Fallback
    app.use((req, res, next) => {
        if (req.path.startsWith('/service/')) {
            // console.log(`[PROXY FAIL] Client requested ${req.url} directly from server. Service Worker likely failed.`);
            return res.status(404).send('Service Worker Bypass Detected - Proxy Inactive');
        }
        if (req.path.startsWith('/bare/')) {
            // console.log(`[BARE FAIL] Client requested ${req.url}. Bare Server not mounted (using Wisp).`);
            return res.status(501).send('Bare Server Not Implemented - Use Wisp');
        }
        if (req.path.startsWith('/api/')) return next();
        
        // Don't log or 404 for obvious missing assets like favicons
        if (req.path === '/favicon.ico') return res.status(204).end();

        console.log(`[404] ${req.method} ${req.url}`);
        res.status(404).sendFile(join(__dirname, '../public/index.html'));
    });

    // Wisp protocol upgrade
    server.on('upgrade', (req, socket, head) => {
        if (req.url.startsWith('/w/')) {
            wisp.routeRequest(req, socket, head);
        } else {
            socket.end();
        }
    });

    // Global Error Handling to prevent crashes
    process.on('uncaughtException', (err) => {
        console.error(`[Worker ${process.pid}] Uncaught Exception:`, err);
    });

    process.on('unhandledRejection', (reason, promise) => {
        console.error(`[Worker ${process.pid}] Unhandled Rejection:`, reason);
    });

    server.listen(PORT, () => {
        console.log(`Worker ${process.pid} started on port ${PORT}`);
    });
}
