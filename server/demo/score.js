// Scores the AI (and the keyword rules) against a labelled set of reports,
// without touching the database. Used to tune the AI prompt honestly:
//
//   tune against the calibration set:  npm run ai-score
//   check the demo/test set at the end: npm run ai-score -- server/demo/reports.json
//
// Needs OLLAMA_URL, e.g. OLLAMA_URL=http://100.81.171.199:11434 npm run ai-score
// Never tune the prompt against reports.json: it is the test set, and tuning
// on it would make the accuracy numbers meaningless.

const fs = require('node:fs');
const path = require('node:path');
const { ollamaClientFromEnv } = require('../ai/ollama');
const { createAiClassifier } = require('../triage/ai');
const { decide } = require('../triage/queue');
const { severityRank } = require('../../app/js/shared');

const PHOTOS_DIR = path.join(__dirname, 'photos');

async function main() {
  const file = process.argv[2] || path.join(__dirname, 'calibration.json');
  const reports = JSON.parse(fs.readFileSync(file, 'utf8'));
  const client = ollamaClientFromEnv();
  if (!client.configured) {
    console.error('Set OLLAMA_URL first, e.g. OLLAMA_URL=http://100.81.171.199:11434 npm run ai-score');
    process.exit(1);
  }
  await client.warmUp();
  const classify = createAiClassifier({ client, timeoutMs: client.timeoutMs });

  const tally = () => ({ category: 0, severity: 0, both: 0, tooHigh: 0, tooLow: 0 });
  const ai = tally();
  const rules = tally();
  const misses = [];
  let fallbacks = 0;

  const score = (t, category, severity, r) => {
    const c = category === r.expected_category;
    const s = severity === r.expected_severity;
    t.category += c;
    t.severity += s;
    t.both += c && s;
    const diff = severityRank(severity) - severityRank(r.expected_severity);
    if (diff > 0) t.tooHigh++;
    if (diff < 0) t.tooLow++;
    return c && s;
  };

  for (const [i, r] of reports.entries()) {
    const photoPath = r.photo && path.join(PHOTOS_DIR, r.photo);
    const report = { ...r, photo: photoPath && fs.existsSync(photoPath) ? fs.readFileSync(photoPath) : null };
    const result = await classify(report);
    if (result.by !== 'ai') fallbacks++;
    const final = decide(result, report); // includes the safety floor
    const x = result.extras || {};
    score(rules, x.rules_category, x.rules_severity, r);
    if (!score(ai, final.category, final.severity, r)) {
      misses.push(`  #${i + 1} got ${final.category}/${final.severity}, expected ${r.expected_category}/${r.expected_severity}: ${r.description.slice(0, 70)}`);
    }
  }

  const n = reports.length;
  const pct = v => `${v}/${n} (${Math.round((v / n) * 100)}%)`;
  const line = (name, t) => console.log(`${name} category ${pct(t.category)}, severity ${pct(t.severity)}, both ${pct(t.both)}` +
    `  | severity too high ${t.tooHigh}, too low ${t.tooLow}`);
  console.log(`\n${path.basename(file)}: ${n} reports, model ${client.model}${fallbacks ? `, ${fallbacks} fell back to rules` : ''}`);
  line('AI (final):', ai);
  line('Rules:     ', rules);
  if (misses.length) console.log(`AI misses:\n${misses.join('\n')}`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
