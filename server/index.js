// Starts CampusFix: `npm start`, then open http://localhost:3000
//
// Settings (environment variables):
//   PORT           port to listen on (default 3000)
//   DB_PATH        SQLite file (default data/campusfix.db)
//   OLLAMA_URL     the AI server, e.g. http://100.81.171.199:11434 (not set = keyword rules only)
//   OLLAMA_MODEL   default gemma3:12b
//   AI_TIMEOUT_MS  default 20000

const { openDatabase, DEFAULT_DB_PATH } = require('./db');
const { createApp } = require('./app');
const { ollamaClientFromEnv } = require('./ai/ollama');

const port = Number(process.env.PORT) || 3000;
const db = openDatabase(process.env.DB_PATH || DEFAULT_DB_PATH);
const aiClient = ollamaClientFromEnv();

// Load the model now, so the first report on stage is not the slow one.
aiClient.warmUp();

createApp({ db, aiClient }).listen(port, () => {
  console.log(`CampusFix is running at http://localhost:${port}`);
  console.log('Demo accounts: alex, jordan (reporters); sam, eli, casey, taylor, jamie, quinn');
  console.log('(technicians, one per team); dana (dispatcher); morgan (manager). Password: campusfix');
});
