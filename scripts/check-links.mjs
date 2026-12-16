// Reports source links that no longer answer. Government sites are often slow
// or block bots, so a failure means "check by hand", not "the source is gone".
import { readFileSync } from 'node:fs';

const entries = JSON.parse(readFileSync(new URL('../data/entries.json', import.meta.url), 'utf8'));
const links = entries.flatMap((e) => e.sources.map((s) => ({ id: e.id, url: s.url })));
const bad = [];
await Promise.all(
  links.map(async ({ id, url }) => {
    try {
      const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (link check)' } });
      if (res.status >= 400) bad.push(`${res.status} ${id} ${url}`);
    } catch (err) {
      bad.push(`ERR ${id} ${url} (${err.name})`);
    }
  }),
);
console.log(`${links.length - bad.length}/${links.length} links answered`);
if (bad.length) console.log(bad.sort().join('\n'));
