// Fails the build if any entry is missing what the tracker promises:
// a source link, a known status, and a last verified date.
import { readFileSync } from 'node:fs';

const entries = JSON.parse(readFileSync(new URL('../data/entries.json', import.meta.url), 'utf8'));
const COUNTRIES = ['GH', 'KE', 'NG', 'ZA'];
const KINDS = ['law', 'bill', 'regulation', 'guidance', 'strategy', 'report', 'regulator'];
const TOPICS = ['ai', 'data_protection', 'cybersecurity', 'financial_regulation'];
const STATUSES = ['in_force', 'adopted', 'published', 'consultation', 'consultation_closed', 'draft', 'bill_pending', 'stalled', 'under_development', 'withdrawn', 'active'];
const errors = [];
const ids = new Set();
const today = new Date().toISOString().slice(0, 10);

for (const [i, e] of entries.entries()) {
  const at = `${e.id ?? `#${i}`}`;
  const need = (cond, msg) => { if (!cond) errors.push(`${at}: ${msg}`); };
  need(typeof e.id === 'string' && /^[a-z]{2}-[a-z0-9-]+$/.test(e.id), 'id must look like gh-some-slug');
  need(!ids.has(e.id), 'duplicate id');
  ids.add(e.id);
  need(COUNTRIES.includes(e.country), `unknown country ${e.country}`);
  need(e.id?.startsWith(e.country?.toLowerCase() + '-'), 'id prefix must match country');
  need(KINDS.includes(e.kind), `unknown kind ${e.kind}`);
  need(STATUSES.includes(e.status), `unknown status ${e.status}`);
  need(e.kind === 'regulator' ? e.status === 'active' : e.status !== 'active', 'only regulators use status active');
  need(Array.isArray(e.topics) && e.topics.length && e.topics.every((t) => TOPICS.includes(t)), 'topics invalid');
  for (const f of ['title', 'issuer', 'summary', 'financeRelevance']) need(typeof e[f] === 'string' && e[f].trim(), `missing ${f}`);
  need(/^\d{4}-\d{2}-\d{2}$/.test(e.lastVerified ?? ''), 'lastVerified must be YYYY-MM-DD');
  need((e.lastVerified ?? '') <= today, 'lastVerified is in the future');
  if (e.date !== undefined) need(/^\d{4}(-\d{2}(-\d{2})?)?$/.test(e.date), 'date must be YYYY, YYYY-MM or YYYY-MM-DD');
  if (e.kind !== 'regulator') need(e.date && e.dateLabel, 'non-regulator entries need date and dateLabel');
  need(Array.isArray(e.sources) && e.sources.length > 0, 'needs at least one source');
  for (const s of e.sources ?? []) {
    need(/^https:\/\//.test(s.url), `source must be https: ${s.url}`);
    need(['primary', 'secondary'].includes(s.kind), `source kind invalid: ${s.label}`);
    need(s.label?.trim(), 'source label missing');
  }
  if ((e.sources ?? []).every((s) => s.kind === 'secondary')) need(e.note, 'secondary-only entries need a note saying what is unconfirmed');
  const text = JSON.stringify(e);
  need(!/[^\x00-\x7F]/.test(text), 'non-ASCII character (keep copy plain ASCII)');
}
for (const e of entries) {
  if (e.regulator && !ids.has(e.regulator)) errors.push(`${e.id}: regulator ${e.regulator} not found`);
}

if (errors.length) {
  console.error(`entries.json: ${errors.length} problem(s)\n` + errors.map((x) => `  - ${x}`).join('\n'));
  process.exit(1);
}
console.log(`entries.json OK: ${entries.length} entries`);
