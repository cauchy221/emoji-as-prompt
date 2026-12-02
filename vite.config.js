import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { restyle } from './server/restyle.js';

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

export default defineConfig(({ mode }) => {
  // ANTHROPIC_API_KEY comes from your shell, or from a .env file (see .env.example).
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ANTHROPIC_'));
  return { plugins: [react(), restyleApi()] };
});
