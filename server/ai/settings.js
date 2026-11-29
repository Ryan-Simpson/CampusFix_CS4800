// The AI on/off switch. A manager can turn the AI off (for example, to show
// the keyword rules on stage) without restarting. Saved in the database, so
// it stays the same after a restart. On by default.

function createAiSettings(db) {
  const get = db.prepare("SELECT value FROM settings WHERE key = 'ai_enabled'");
  const set = db.prepare(`INSERT INTO settings (key, value) VALUES ('ai_enabled', ?)
                          ON CONFLICT(key) DO UPDATE SET value = excluded.value`);
  return {
    isEnabled: () => (get.get()?.value ?? '1') === '1',
    setEnabled: enabled => { set.run(enabled ? '1' : '0'); },
  };
}

module.exports = { createAiSettings };
