const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(cors());

const ROOT_DIR = __dirname;
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const VIEWS_DIR = path.join(ROOT_DIR, 'views');

const STATIC_OPTIONS = {
    extensions: ['html'],
    maxAge: process.env.VERCEL ? '0' : '1h'
};

// Serve static assets from public, views, and root without shadowing API/health routes
if (fs.existsSync(PUBLIC_DIR)) {
    app.use(express.static(PUBLIC_DIR, STATIC_OPTIONS));
}
if (fs.existsSync(VIEWS_DIR)) {
    app.use(express.static(VIEWS_DIR, STATIC_OPTIONS));
}
app.use(express.static(ROOT_DIR, {
    ...STATIC_OPTIONS,
    index: false
}));

function resolvePortalEntry() {
    const candidates = [
        path.join(VIEWS_DIR, 'index.html'),
        path.join(PUBLIC_DIR, 'index.html'),
        path.join(ROOT_DIR, 'index.html')
    ];
    return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

function sendPortalEntry(req, res, next) {
    const entryPath = resolvePortalEntry();
    if (!entryPath) {
        return res.status(404).send('Portal entry HTML not found');
    }
    return res.sendFile(entryPath, (err) => {
        if (err) {
            next(err);
        }
    });
}

app.get('/health', (req, res) => {
    res.status(200).json({
        ok: true,
        entryFound: Boolean(resolvePortalEntry()),
        runtime: process.env.VERCEL ? 'vercel-serverless' : 'node'
    });
});

app.get('/', sendPortalEntry);

// SPA / nested route fallback (skip static assets with file extensions)
app.get('*', (req, res, next) => {
    if (path.extname(req.path)) {
        return res.status(404).send('Asset not found');
    }
    return sendPortalEntry(req, res, next);
});

app.use((err, req, res, next) => {
    console.error('Portal server error:', err);
    if (res.headersSent) {
        return next(err);
    }
    return res.status(500).send('Internal Server Error');
});

if (require.main === module && !process.env.VERCEL) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Frontend UI Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;