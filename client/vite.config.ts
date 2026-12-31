import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function newYear2027MetadataPlugin(): Plugin {
  return {
    name: 'new-year-2027-metadata-html',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const indexPath = path.join(distDir, 'index.html');
      if (!fs.existsSync(indexPath)) return;

      const title = 'Happy New Year 2027 | Pamilerin Ajagbe';
      const description =
        'A special New Year celebration and heartfelt message from Pamilerin Ajagbe. Wishing you an extraordinary 2027.';
      const url = 'https://japarmysholly.dev/new-year-2027';
      const ogImage = 'https://japarmysholly.dev/og-new-year-2027.jpg';

      let html = fs.readFileSync(indexPath, 'utf-8');

      html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
      html = html.replace(
        /<meta\s+name="description"[\s\S]*?\/>/i,
        `<meta name="description" content="${description}" />`
      );
      html = html.replace(
        /<meta\s+property="og:url"[\s\S]*?\/>/i,
        `<meta property="og:url" content="${url}" />`
      );
      html = html.replace(
        /<meta\s+property="og:title"[\s\S]*?\/>/i,
        `<meta property="og:title" content="${title}" />`
      );
      html = html.replace(
        /<meta\s+property="og:description"[\s\S]*?\/>/i,
        `<meta property="og:description" content="${description}" />`
      );
      html = html.replace(
        /<meta\s+property="og:image"[\s\S]*?\/>/i,
        `<meta property="og:image" content="${ogImage}" />\n    <meta property="og:image:type" content="image/jpeg" />\n    <meta property="og:image:width" content="1200" />\n    <meta property="og:image:height" content="630" />\n    <meta property="og:image:alt" content="Happy New Year 2027 greeting from Pamilerin Ajagbe" />`
      );
      html = html.replace(
        /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
        `<meta name="twitter:title" content="${title}" />`
      );
      html = html.replace(
        /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
        `<meta name="twitter:description" content="${description}" />\n    <meta name="twitter:image" content="${ogImage}" />\n    <meta name="theme-color" content="#050508" />`
      );

      const routeDir = path.join(distDir, 'new-year-2027');
      fs.mkdirSync(routeDir, { recursive: true });
      fs.writeFileSync(path.join(routeDir, 'index.html'), html, 'utf-8');
    },
  };
}

export default defineConfig({
  plugins: [react(), newYear2027MetadataPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      '/sholly-api': {
        target: 'http://127.0.0.1:8100',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/sholly-api/, ''),
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
