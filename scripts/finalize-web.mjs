import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const dist = new URL('../dist/', import.meta.url);
const htmlPath = new URL('index.html', dist);
let html = await readFile(htmlPath, 'utf8');
const tags = `
    <link rel="stylesheet" href="/maplibre.css" />
    <link rel="manifest" href="/manifest.json" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/neybor-180.png" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Neybor" />
    <meta name="theme-color" content="#ffffff" />`;
html = html.replace('</head>', tags + '\n  </head>')
  .replace('width=device-width, initial-scale=1, shrink-to-fit=no', 'width=device-width, initial-scale=1, viewport-fit=cover');
const scripts = [...html.matchAll(/(?:src|href)="(\/_expo\/static\/[^"]+)"/g)].map((match) => match[1]);
html = html.replace('</body>', `<script>
  if ('serviceWorker' in navigator) window.addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').catch(function () {});
  });
</script>\n</body>`);
await writeFile(htmlPath, html);
await copyFile(new URL('../node_modules/maplibre-gl/dist/maplibre-gl.css', import.meta.url), new URL('maplibre.css', dist));
await copyFile(new URL('../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs', import.meta.url), new URL('maplibre-worker.mjs', dist));
const workerPath = new URL('sw.js', dist);
let worker = await readFile(workerPath, 'utf8');
const version = createHash('sha256').update(html).update(worker).digest('hex').slice(0, 12);
worker = worker.replace('neybor-shell-v1', 'neybor-shell-' + version)
  .replace("'/icons/neybor-512.png'", "'/icons/neybor-512.png', '/maplibre.css', '/maplibre-worker.mjs', " + scripts.map(JSON.stringify).join(', '));
await writeFile(workerPath, worker);
