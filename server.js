const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());
app.use(cors());

// Static files from root, public, and views
app.use(express.static(__dirname));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.static(path.join(__dirname, 'views')));

function sendPortalEntry(req, res) {
    const viewsPath = path.join(__dirname, 'views', 'index.html');
    const publicPath = path.join(__dirname, 'public', 'index.html');
    const rootPath = path.join(__dirname, 'index.html');

    if (fs.existsSync(viewsPath)) {
        return res.sendFile(viewsPath);
    }
    if (fs.existsSync(publicPath)) {
        return res.sendFile(publicPath);
    }
    if (fs.existsSync(rootPath)) {
        return res.sendFile(rootPath);
    }
    return res.status(404).send('Portal entry HTML not found');
}

app.get('/', sendPortalEntry);

// SPA / nested route fallback (skip static assets with file extensions)
app.get('*', (req, res, next) => {
    if (path.extname(req.path)) {
        return next();
    }
    return sendPortalEntry(req, res);
});

if (require.main === module) {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Frontend UI Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;