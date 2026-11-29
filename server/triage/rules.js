// Keyword rules: the fallback classifier when the AI is not available, and
// the severity floor, which also applies to the AI's answer (an AI that says
// "routine" for "sparks from the outlet" is raised to Emergency).
//
// Patterns match at the start of a word, so "leak" also matches "leaking".

const { CATEGORIES, CATEGORY_LABELS, SEVERITY_LABELS, severityRank } = require('../../app/js/shared');

// [pattern, weight] per category. The category with the highest total wins.
const CATEGORY_KEYWORDS = {
  electrical: [
    ['outlet', 2], ['socket', 2], ['wir(e|es|ing)\\b', 2], ['breaker', 2], ['electric', 2],
    ['spark', 2], ['fuse', 2], ['power', 1], ['lights?\\b', 1], ['lamp', 1], ['bulb', 1],
    ['switch', 1], ['flicker', 1], ['panel', 1],
  ],
  plumbing: [
    ['leak', 2], ['drip', 2], ['pipe', 2], ['toilet', 2], ['sink', 2], ['faucet', 2],
    ['drain', 2], ['clog', 2], ['urinal', 2], ['shower', 2], ['sewage', 2], ['water', 1],
    ['flood', 1], ['overflow', 1], ['fountain', 1],
  ],
  hvac: [
    ['hvac', 3], ['thermostat', 3], ['air ?condition', 3], ['heat', 2], ['a/?c\\b', 2],
    ['too (hot|cold|warm)', 2], ['freezing', 2], ['temperature', 2], ['vent', 1],
  ],
  structural: [
    ['crack', 2], ['door', 2], ['window', 2], ['roof', 2], ['stair', 2], ['handrail', 2],
    ['railing', 2], ['hinge', 2], ['floor tile', 2], ['sidewalk', 2], ['pothole', 2],
    ['ceiling', 1], ['wall', 1], ['hole', 1], ['tile', 1], ['lock', 1], ['step', 1],
  ],
  custodial: [
    ['vomit', 3], ['paper towel', 3], ['toilet paper', 3], ['trash', 2], ['garbage', 2],
    ['spill', 2], ['dirty', 2], ['mess', 2], ['soap', 2], ['litter', 2], ['recycl', 2],
    ['clean', 1], ['stain', 1], ['smell', 1], ['odor', 1],
  ],
  safety: [
    ['carbon monoxide', 4], ['gas\\b', 3], ['smoke', 3], ['fire', 3], ['extinguisher', 3],
    ['exit sign', 3], ['alarm', 2], ['injur', 2], ['hazard', 2], ['broken glass', 2],
    ['shatter', 2], ['unsafe', 2], ['danger', 2],
  ],
};

// Words that always mean Emergency, whatever else the report says.
const EMERGENCY_TERMS = [
  'gas\\b', 'smoke', 'fire\\b(?!\\s*(extinguisher|exit|drill|door))', 'spark', 'carbon monoxide',
  'flood', 'sewage', 'exposed wir', 'live wire', 'burning', 'electrocut', 'shock', 'injur',
  'bleed', 'collaps',
];

// Water near anything electrical is also an Emergency.
const WATER_TERMS = ['water', 'leak', 'drip', 'wet', 'flood'];
const ELECTRIC_TERMS = ['outlet', 'socket', 'wir(e|es|ing)\\b', 'electric', 'breaker', 'power strip', 'panel'];

// Words that make a report Urgent when the rules are classifying it.
const URGENT_TERMS = [
  'leak', 'no heat', 'no power', 'power outage', 'outage', 'no water', 'broken glass', 'shatter',
  'broken lock', "(won'?t|can'?t|cannot|doesn'?t|does not|will not) lock", 'elevator', 'stuck',
  'freezing', 'too cold', 'hazard', 'unsafe', 'danger',
];

const wordRegex = pattern => new RegExp(`\\b${pattern}`, 'i');

// The text each pattern matched, e.g. "leaking" for "leak".
function findTerms(text, patterns) {
  const found = [];
  for (const pattern of patterns) {
    const match = text.match(wordRegex(pattern));
    if (match) found.push(match[0].toLowerCase());
  }
  return found;
}

const quoteList = words => words.map(w => `“${w}”`).join(', ');

// The lowest severity this report may have, and why. { severity, reason }
// or null when no safety rule applies.
function severityFloor(text) {
  const emergency = findTerms(text, EMERGENCY_TERMS);
  if (emergency.length) {
    return { severity: 'emergency', reason: `Safety rule: ${quoteList(emergency)} always means Emergency.` };
  }
  const water = findTerms(text, WATER_TERMS);
  const electric = findTerms(text, ELECTRIC_TERMS);
  if (water.length && electric.length) {
    return {
      severity: 'emergency',
      reason: `Safety rule: water (${quoteList(water)}) near electrical (${quoteList(electric)}) always means Emergency.`,
    };
  }
  return null;
}

// Classifies a report by keywords. Returns the same shape the AI will:
// { category, severity, confidence, reason, by, ambiguous }.
// confidence is null: keyword matches are not a probability.
function classifyByRules(report) {
  const text = `${report.description} ${report.room || ''}`;

  const scores = CATEGORIES.filter(c => CATEGORY_KEYWORDS[c]).map(category => {
    const terms = [];
    let score = 0;
    for (const [pattern, weight] of CATEGORY_KEYWORDS[category]) {
      const match = text.match(wordRegex(pattern));
      if (match) {
        score += weight;
        terms.push(match[0].toLowerCase());
      }
    }
    return { category, score, terms };
  }).sort((a, b) => b.score - a.score);

  const [best, second] = scores;
  const matched = best.score > 0;
  const ambiguous = matched && second.score === best.score;
  const category = matched ? best.category : 'other';

  const floor = severityFloor(text);
  const urgent = findTerms(text, URGENT_TERMS);
  const severity = floor ? floor.severity : urgent.length ? 'urgent' : 'routine';

  const parts = [];
  if (!matched) {
    parts.push('No category keywords matched.');
  } else if (ambiguous) {
    parts.push(`Keywords fit both ${CATEGORY_LABELS[best.category]} (${quoteList(best.terms)}) and ` +
      `${CATEGORY_LABELS[second.category]} (${quoteList(second.terms)}).`);
  } else {
    parts.push(`Matched ${quoteList(best.terms)} for ${CATEGORY_LABELS[category]}.`);
  }
  if (floor) parts.push(floor.reason);
  else if (urgent.length) parts.push(`${quoteList(urgent)} makes it ${SEVERITY_LABELS.urgent}.`);

  return { category, severity, confidence: null, reason: parts.join(' '), by: 'rules', ambiguous };
}

const higherSeverity = (a, b) => (severityRank(a) >= severityRank(b) ? a : b);

module.exports = { classifyByRules, severityFloor, higherSeverity };
