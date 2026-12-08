import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const app = express();
const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_ROOT = path.resolve(__dirname);
const SITE_ROOT = path.join(APP_ROOT, 'site');
const DIST_ROOT = path.join(APP_ROOT, 'dist');

// Marketing site root
app.get('/', (req, res) => {
  res.sendFile(path.join(SITE_ROOT, 'index.html'));
});

// Site static assets
app.use('/assets', express.static(path.join(SITE_ROOT, 'assets')));
app.use('/styles.css', express.static(path.join(SITE_ROOT, 'styles.css')));
app.use('/calculator.js', express.static(path.join(SITE_ROOT, 'calculator.js')));
app.use('/hero-three.js', express.static(path.join(SITE_ROOT, 'hero-three.js')));
app.use('/sitemap.xml', express.static(path.join(SITE_ROOT, 'sitemap.xml')));
app.use('/robots.txt', express.static(path.join(SITE_ROOT, 'robots.txt')));

// SPA mounted at /app
app.use('/app', express.static(DIST_ROOT, { index: 'index.html' }));
app.get('/app/*', (req, res) => {
  res.sendFile(path.join(DIST_ROOT, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`WayBill server listening on http://localhost:${PORT}`);
});

export default app;
