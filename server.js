const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 8080;
const HOST = '0.0.0.0';

// Enable CORS for all routes
app.use(cors());

// Serve static files from the current directory
app.use(express.static(__dirname));

// Proxy endpoint for Minimax API
app.use('/api/minimax', createProxyMiddleware({
    target: 'https://api.minimax.io/v1',
    changeOrigin: true,
    pathRewrite: {
        '^/api/minimax': '', // remove /api/minimax from the path
    },
    onProxyRes: function (proxyRes, req, res) {
        // Add CORS headers to the response from the target
        proxyRes.headers['Access-Control-Allow-Origin'] = '*';
    }
}));

// Generic proxy for custom OpenAI-compatible APIs (browser CORS workaround).
// Client sends the full target URL in X-Target-URL; body/auth forwarded as-is.
app.all('/api/custom-proxy', express.raw({ type: '*/*', limit: '20mb' }), async (req, res) => {
    const target = req.get('X-Target-URL');
    if (!target || !/^https?:\/\//i.test(target)) {
        return res.status(400).json({ error: 'Missing or invalid X-Target-URL header' });
    }
    try {
        const headers = {};
        if (req.get('authorization')) headers['Authorization'] = req.get('authorization');
        if (req.get('content-type')) headers['Content-Type'] = req.get('content-type');
        const upstream = await fetch(target, {
            method: req.method,
            headers,
            body: ['GET', 'HEAD'].includes(req.method) ? undefined : req.body,
        });
        res.status(upstream.status);
        const ct = upstream.headers.get('content-type');
        if (ct) res.set('Content-Type', ct);
        res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (e) {
        res.status(502).json({ error: 'Proxy request failed: ' + e.message });
    }
});

// Fallback to index.html for SPA (though not strictly needed here as we serve static files)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'minimax_studio.html'));
});

app.listen(PORT, HOST, () => {
    console.log(`Server is running on http://${HOST}:${PORT}`);
    console.log(`Proxy endpoint: http://${HOST}:${PORT}/api/minimax -> https://api.minimax.io/v1`);
});
