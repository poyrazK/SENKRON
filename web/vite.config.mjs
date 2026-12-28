import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

// The calculation files live one folder up and are used exactly as they are. They are classic scripts that set globals,
// and worker.js loads its neighbours by name, so they are copied next to each other instead of being bundled.
const repo = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const CALC = ['campus-map.js', 'model.js', 'timetable.js', 'engine.js', 'crowd.js', 'pdf.js', 'pool.js'];
const OLD = ['index.html', 'app.js', ...CALC, 'worker.js'];            // the old page: the comparisons in tools/ read it
const read = f => readFileSync(resolve(repo, f), 'utf8');
const safe = js => js.replace(/<\/script/gi, '<\\/script');

const calc = single => ({
  name: 'calc',
  enforce: 'post',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const [, dir, file] = /^\/(calc|old)\/([\w.-]*)(?:\?.*)?$/.exec(req.url || '') || [];
      const name = file || 'index.html';
      if (!dir || !(dir === 'calc' ? [...CALC, 'worker.js'] : OLD).includes(name)) return next();
      res.setHeader('Content-Type', name.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8');
      res.end(read(name));
    });
  },
  transformIndexHtml: {
    order: 'post',
    handler: () => single ? [] : CALC.map(f => ({ tag: 'script', attrs: { src: `./calc/${f}`, defer: true }, injectTo: 'head-prepend' })),
  },
  generateBundle(_, bundle) {
    if (!single) {
      for (const f of [...CALC, 'worker.js']) this.emitFile({ type: 'asset', fileName: `calc/${f}`, source: read(f) });
      for (const f of OLD) this.emitFile({ type: 'asset', fileName: `old/${f}`, source: read(f) });
      return;
    }
    // One file that opens with a double click: everything goes into the page itself
    const page = bundle['index.html'];
    let html = String(page.source), code = '', style = '';
    for (const [name, part] of Object.entries(bundle)) {
      if (part.type === 'chunk') { code += part.code.replace(/__VITE_PRELOAD__\w*/g, 'void 0'); delete bundle[name]; }
      else if (name.endsWith('.css')) { style += part.source; delete bundle[name]; }
    }
    html = html.replace(/\s*<script type="module"[^>]*src=[^>]*><\/script>/g, '').replace(/\s*<link rel="(?:stylesheet|modulepreload)"[^>]*>/g, '');
    const scripts = CALC.map(f => `<script data-calc>${safe(read(f))}</script>`).join('\n') + `\n<script type="text/plain" data-calc-worker>${safe(read('worker.js'))}</script>`;
    html = html.replace('</head>', () => `<style>${style}</style>\n</head>`).replace('</body>', () => `${scripts}\n<script type="module">${safe(code)}</script>\n</body>`);
    page.source = html; page.fileName = 'kampus-nabzi.html';
  },
});

// On the dev server the site opens in day colours. What we build still follows the device of the visitor
const day = { name: 'day', apply: 'serve', transformIndexHtml: html => html.replace('<html lang="tr">', '<html lang="tr" data-theme="light">') };

export default defineConfig(({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    define: { __LOOKS__: JSON.stringify(!single) },
    plugins: [calc(single), day],
    server: { port: 5180, strictPort: true },
    build: { outDir: single ? 'dist-single' : 'dist', target: 'es2023', cssTarget: ['chrome123', 'safari17.5', 'firefox120'], assetsInlineLimit: single ? 1e8 : 0, cssCodeSplit: false, modulePreload: false, chunkSizeWarningLimit: 5000, rollupOptions: { output: { codeSplitting: single ? false : { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } } },
  };
});
