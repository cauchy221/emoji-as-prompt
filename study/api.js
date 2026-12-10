import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const FILE = 'study/results.jsonl';

const save = (record) => appendFileSync(FILE, JSON.stringify(record) + '\n');
const saved = () => (existsSync(FILE) ? readFileSync(FILE, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : []);

async function readJson(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

// Adds the study's two endpoints to the dev server. Both write to study/results.jsonl.
//   POST /api/start    { name, first } → { participant }
//                      Numbers people in the order they start. first is the method their link starts with.
//   POST /api/results  One finished task, questionnaire, or feedback.
export function studyApi() {
  return {
    name: 'study-api',
    configureServer(server) {
      server.middlewares.use('/api/start', async (req, res) => {
        const person = await readJson(req);
        // Counting and saving happen together, so two people starting at once get different numbers.
        const participant = saved().filter((r) => r.kind === 'start').length + 1;
        save({ participant, kind: 'start', ...person, time: new Date().toISOString() });
        res.end(JSON.stringify({ participant }));
      });
      server.middlewares.use('/api/results', async (req, res) => {
        save(await readJson(req));
        res.end('{}');
      });
    },
  };
}
