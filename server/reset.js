// `npm run reset-db`: deletes every report and session and recreates the demo
// accounts. Stop the server first.

const fs = require('node:fs');
const { openDatabase, DEFAULT_DB_PATH } = require('./db');

const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
for (const suffix of ['', '-wal', '-shm']) {
  fs.rmSync(dbPath + suffix, { force: true });
}
openDatabase(dbPath).close();
console.log(`Reset ${dbPath}: no reports, demo accounts recreated.`);
