// Builds the Express app: the JSON API under /api, and the browser app from
// the app/ folder for everything else.

const path = require('node:path');
const express = require('express');
const { loadUser } = require('./auth');
const { apiRouter } = require('./routes');
const { createTriageQueue } = require('./triage/queue');
const { createAiClassifier } = require('./triage/ai');
const { createOllamaClient } = require('./ai/ollama');
const { createAiSettings } = require('./ai/settings');
const { createEvents } = require('./events');

const APP_DIR = path.join(__dirname, '..', 'app');

// aiClient: the Ollama client (ai/ollama.js). Without one there is no AI and
// the keyword rules do all the triage; tests pass a fake one.
// triage: the background triage queue; one using the AI classifier (with the
// rules as fallback) is created if none is given. Kept on app.locals for tests.
function createApp({ db, aiClient = createOllamaClient(), triage, events = createEvents() }) {
  const aiSettings = createAiSettings(db);
  if (!triage) {
    const classify = createAiClassifier({
      client: aiClient, isEnabled: aiSettings.isEnabled, timeoutMs: aiClient.timeoutMs,
    });
    triage = createTriageQueue(db, { classify, onChange: events.changed });
  }
  const app = express();
  app.disable('x-powered-by');
  app.locals.triage = triage;
  app.locals.events = events;

  // Photos come in as base64 inside the JSON body, so allow a few MB.
  app.use('/api', express.json({ limit: '3mb' }));
  app.use('/api', loadUser(db));
  app.use('/api', apiRouter(db, triage, { client: aiClient, settings: aiSettings }, events));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

  app.use(express.static(APP_DIR));

  // Turn errors into JSON the browser can show, without leaking details.
  app.use((error, req, res, next) => {
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'That upload is too large. Try a smaller photo.' });
    }
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'The request could not be read.' });
    }
    console.error(error);
    res.status(500).json({ error: 'Something went wrong on the server. Try again.' });
  });

  return app;
}

module.exports = { createApp };
