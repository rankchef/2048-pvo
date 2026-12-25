import express from 'express';
import { fileURLToPath } from 'node:url';
import { normalizeUsername, usernameKey } from './public/profile.js';

const app = express();
const scores = new Map();
const maxPlayers = 100;
const displayedPlayers = 10;
let nextOrder = 0;

app.disable('x-powered-by');
app.use((request, response, next) => {
  response.set({
    'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
  });
  next();
});

function rankedScores() {
  return [...scores.values()].sort((a, b) => b.score - a.score || a.order - b.order);
}

function sendLeaderboard(response) {
  const entries = rankedScores().slice(0, displayedPlayers).map(({ username, score }) => ({ username, score }));
  response.set('Cache-Control', 'no-store').json({ entries });
}

app.get('/api/leaderboard', (request, response) => sendLeaderboard(response));

app.post('/api/leaderboard', express.json({ limit: '1kb' }), (request, response) => {
  const username = normalizeUsername(request.body?.username);
  const score = request.body?.score;

  if (!username || !Number.isSafeInteger(score) || score <= 0 || score % 4 !== 0) {
    return response.status(400).json({ error: 'Provide a valid username and a positive game score.' });
  }

  const key = usernameKey(username);
  if (!scores.has(key) || score > scores.get(key).score) {
    scores.set(key, { username, score, order: nextOrder++ });
    if (scores.size > maxPlayers) {
      scores.delete(usernameKey(rankedScores().at(-1).username));
    }
  }

  sendLeaderboard(response);
});

app.get('/healthz', (request, response) => response.json({ status: 'ok' }));
app.use('/api', (request, response) => response.status(404).json({ error: 'Endpoint not found.' }));
app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));

app.use((error, request, response, next) => {
  if (response.headersSent) return next(error);
  if (error.status === 413) return response.status(413).json({ error: 'Request is too large.' });
  if (error.status && error.status < 500) {
    return response.status(error.status).json({ error: 'Invalid request.' });
  }

  console.error(error);
  response.status(500).json({ error: 'Something went wrong.' });
});

const port = Number(process.env.PORT ?? 8080);
const server = app.listen(port, '0.0.0.0', () => {
  console.log(`2048 is listening on port ${server.address().port}`);
});

process.on('SIGTERM', () => server.close());
