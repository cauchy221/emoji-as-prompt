import { appendFileSync } from 'node:fs';

// Adds POST /api/results to the dev server: each finished task or questionnaire
// becomes one line in study/results.jsonl.
export function saveResults() {
  return {
    name: 'save-results',
    configureServer(server) {
      server.middlewares.use('/api/results', async (req, res) => {
        let body = '';
        for await (const chunk of req) body += chunk;
        appendFileSync('study/results.jsonl', body + '\n');
        res.end('{}');
      });
    },
  };
}
