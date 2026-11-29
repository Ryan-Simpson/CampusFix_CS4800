// Builds the Express app: the JSON API under /api, and the browser app from
// the app/ folder for everything else.

const path = require('node:path');
const express = require('express');
const { loadUser } = require('./auth');
const { apiRouter } = require('./routes');
const { createTriageQueue } = require('./triage/queue');

const APP_DIR = path.join(__dirname, '..', 'app');

// triage: the background triage queue; one using the keyword rules is
// created if none is given. It is kept on app.locals.triage for tests.
function createApp({ db, triage = createTriageQueue(db) }) {
  const app = express();
  app.disable('x-powered-by');
  app.locals.triage = triage;

  // Photos come in as base64 inside the JSON body, so allow a few MB.
  app.use('/api', express.json({ limit: '3mb' }));
  app.use('/api', loadUser(db));
  app.use('/api', apiRouter(db, triage));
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
