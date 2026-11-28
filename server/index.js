// Starts CampusFix: `npm start`, then open http://localhost:3000
//
// Settings (environment variables):
//   PORT     port to listen on (default 3000)
//   DB_PATH  SQLite file (default data/campusfix.db)

const { openDatabase, DEFAULT_DB_PATH } = require('./db');
const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const db = openDatabase(process.env.DB_PATH || DEFAULT_DB_PATH);

createApp({ db }).listen(port, () => {
  console.log(`CampusFix is running at http://localhost:${port}`);
  console.log('Demo accounts: alex, jordan (reporters); sam, eli, casey, taylor, jamie, quinn');
  console.log('(technicians, one per team); dana (dispatcher); morgan (manager). Password: campusfix');
});
