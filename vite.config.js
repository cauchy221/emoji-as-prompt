import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { restyle } from './server/restyle.js';
import { studyApi } from './study/api.js';

// Adds POST /api/restyle to the dev server. Claude is called from here,
// so the API key stays on your computer and never reaches the browser.
function restyleApi() {
  return {
    name: 'restyle-api',
    configureServer(server) {
      server.middlewares.use('/api/restyle', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        try {
          let body = '';
          for await (const chunk of req) body += chunk;
          res.end(JSON.stringify(await restyle(JSON.parse(body))));
        } catch (error) {
          console.error(error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: error.message }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), restyleApi(), studyApi()],
  server: {
    // Lets people open the study through an ngrok link.
    allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev'],
    // Files the server must never hand out: Vite's defaults, plus study results (they hold names) and PDFs.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '*.jsonl', '*.pdf'] },
  },
});
