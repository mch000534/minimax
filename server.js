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

// Fallback to index.html for SPA (though not strictly needed here as we serve static files)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'minimax_studio.html'));
});

app.listen(PORT, HOST, () => {
    console.log(`Server is running on http://${HOST}:${PORT}`);
    console.log(`Proxy endpoint: http://${HOST}:${PORT}/api/minimax -> https://api.minimax.io/v1`);
});
