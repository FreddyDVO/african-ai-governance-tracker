import './style.css';
import { loadEntries } from './data';
import { COUNTRIES, KINDS, STATUSES, TOPICS } from './types';
import type { CountryCode, Entry, Kind, Status, Topic } from './types';

type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean | undefined> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children) if (c) el.append(c);
  return el;
}

interface Filters {
  q: string;
  country: CountryCode | '';
  topic: Topic | '';
  kind: Kind | '';
  status: Status | '';
}

const app = document.getElementById('app')!;
let all: Entry[] = [];
const byId = new Map<string, Entry>();

function readFilters(): Filters {
  const p = new URLSearchParams(location.search);
  const pick = <T extends string>(name: string, allowed: Record<string, unknown>): T | '' => {
    const v = p.get(name) ?? '';
    return (v in allowed ? v : '') as T | '';
  };
  return {
    q: p.get('q') ?? '',
    country: pick<CountryCode>('country', COUNTRIES),
    topic: pick<Topic>('topic', TOPICS),
    kind: pick<Kind>('kind', KINDS),
    status: pick<Status>('status', STATUSES),
  };
}

function writeFilters(f: Filters) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  const qs = p.toString();
  history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
}

function matches(e: Entry, f: Filters): boolean {
  if (f.country && e.country !== f.country) return false;
  if (f.topic && !e.topics.includes(f.topic)) return false;
  if (f.kind && e.kind !== f.kind) return false;
  if (f.status && e.status !== f.status) return false;
  if (f.q) {
    const hay = [e.title, e.issuer, e.summary, e.financeRelevance, e.note ?? '', COUNTRIES[e.country]]
      .join(' ')
      .toLowerCase();
    return f.q
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .every((w) => hay.includes(w));
  }
  return true;
}

const KIND_ORDER: Kind[] = ['law', 'regulation', 'bill', 'guidance', 'strategy', 'report', 'regulator'];

function sortEntries(list: Entry[]): Entry[] {
  return [...list].sort(
    (a, b) =>
      a.country.localeCompare(b.country) ||
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      (b.date ?? '').localeCompare(a.date ?? '') ||
      a.title.localeCompare(b.title),
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(d: string): string {
  const [y, m, day] = d.split('-');
  if (!m) return y;
  const mon = MONTHS[Number(m) - 1];
  return day ? `${Number(day)} ${mon} ${y}` : `${mon} ${y}`;
}

function select<T extends string>(name: string, label: string, options: Record<T, string>, value: string) {
  const s = h('select', { name, id: `f-${name}` }, h('option', { value: '' }, `All`));
  for (const [k, v] of Object.entries(options) as [T, string][]) {
    s.append(h('option', { value: k, selected: k === value }, v));
  }
  return h('label', { class: 'field', for: `f-${name}` }, h('span', {}, label), s);
}

function statusPill(s: Status) {
  const st = STATUSES[s];
  return h('span', { class: `pill tone-${st.tone}`, title: st.help }, st.label);
}

function card(e: Entry) {
  const reg = e.regulator ? byId.get(e.regulator) : undefined;
  const primaryCount = e.sources.filter((s) => s.kind === 'primary').length;
  return h(
    'article',
    { class: 'card', id: e.id },
    h(
      'header',
      {},
      h(
        'div',
        { class: 'meta' },
        h('span', { class: 'country' }, COUNTRIES[e.country]),
        h('span', { class: 'kind' }, KINDS[e.kind]),
        statusPill(e.status),
      ),
      h('h2', {}, h('a', { href: `#${e.id}`, class: 'anchor' }, e.title)),
      h(
        'p',
        { class: 'sub' },
        e.issuer,
        e.date ? ` | ${e.dateLabel ?? 'Date'}: ${fmtDate(e.date)}` : '',
      ),
    ),
    h('p', {}, e.summary),
    h('p', { class: 'finance' }, h('strong', {}, 'Finance relevance. '), e.financeRelevance),
    reg && reg.id !== e.id
      ? h('p', { class: 'reg' }, 'Regulator: ', h('a', { href: `#${reg.id}` }, reg.title))
      : null,
    e.note ? h('p', { class: 'note' }, h('strong', {}, 'Caveat. '), e.note) : null,
    h(
      'footer',
      {},
      h(
        'ul',
        { class: 'sources' },
        ...e.sources.map((s) =>
          h(
            'li',
            {},
            h('span', { class: `src src-${s.kind}` }, s.kind === 'primary' ? 'Primary' : 'Secondary'),
            h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.label),
          ),
        ),
      ),
      h(
        'p',
        { class: 'verified' },
        `Last verified ${fmtDate(e.lastVerified)}`,
        primaryCount === 0 ? ' | No primary source located yet' : '',
      ),
    ),
  );
}

function toCsv(list: Entry[]): string {
  const cols = ['id', 'country', 'kind', 'title', 'status', 'date', 'date_label', 'issuer', 'regulator', 'topics', 'summary', 'finance_relevance', 'note', 'sources', 'last_verified'];
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = list.map((e) =>
    [
      e.id,
      COUNTRIES[e.country],
      KINDS[e.kind],
      e.title,
      STATUSES[e.status].label,
      e.date ?? '',
      e.dateLabel ?? '',
      e.issuer,
      e.regulator ?? '',
      e.topics.map((t) => TOPICS[t]).join('; '),
      e.summary,
      e.financeRelevance,
      e.note ?? '',
      e.sources.map((s) => `${s.label} [${s.kind}] ${s.url}`).join(' | '),
      e.lastVerified,
    ]
      .map(esc)
      .join(','),
  );
  return [cols.join(','), ...rows].join('\n') + '\n';
}

function download(name: string, body: string, type: string) {
  const a = h('a', { href: URL.createObjectURL(new Blob([body], { type })), download: name });
  document.body.append(a);
  a.click();
  a.remove();
}

function render(origin: string) {
  const f = readFilters();
  const results = h('section', { class: 'results', 'aria-live': 'polite' });
  const count = h('p', { class: 'count' });

  const search = h('input', {
    type: 'search',
    id: 'f-q',
    placeholder: 'Search titles, issuers, summaries',
    value: f.q,
    autocomplete: 'off',
  });

  const form = h(
    'form',
    { class: 'filters', role: 'search' },
    h('label', { class: 'field grow', for: 'f-q' }, h('span', {}, 'Search'), search),
    select('country', 'Country', COUNTRIES, f.country),
    select('topic', 'Topic', TOPICS, f.topic),
    select('kind', 'Type', KINDS, f.kind),
    select('status', 'Status', Object.fromEntries(Object.entries(STATUSES).map(([k, v]) => [k, v.label])) as Record<Status, string>, f.status),
  );

  let visible: Entry[] = [];
  const update = () => {
    const fd = new FormData(form);
    const nf: Filters = {
      q: search.value.trim(),
      country: (fd.get('country') as CountryCode) || '',
      topic: (fd.get('topic') as Topic) || '',
      kind: (fd.get('kind') as Kind) || '',
      status: (fd.get('status') as Status) || '',
    };
    writeFilters(nf);
    visible = sortEntries(all.filter((e) => matches(e, nf)));
    results.replaceChildren(
      ...(visible.length
        ? visible.map(card)
        : [h('p', { class: 'empty' }, 'Nothing matches those filters.')]),
    );
    count.textContent = `${visible.length} of ${all.length} entries`;
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', (ev) => ev.preventDefault());

  const reset = h('button', { type: 'button', class: 'link' }, 'Clear filters');
  reset.addEventListener('click', () => {
    form.reset();
    search.value = '';
    for (const s of form.querySelectorAll('select')) s.value = '';
    update();
  });

  const csvBtn = h('button', { type: 'button' }, 'Download CSV');
  csvBtn.addEventListener('click', () => download('african-ai-governance-tracker.csv', toCsv(visible), 'text/csv'));
  const jsonBtn = h('button', { type: 'button' }, 'Download JSON');
  jsonBtn.addEventListener('click', () =>
    download('african-ai-governance-tracker.json', JSON.stringify(visible, null, 2) + '\n', 'application/json'),
  );

  const latest = all.reduce((m, e) => (e.lastVerified > m ? e.lastVerified : m), '');
  const year = latest.slice(0, 4);

  app.replaceChildren(
    h(
      'header',
      { class: 'top' },
      h('p', { class: 'eyebrow' }, 'Research project | Frederick R. Coleman'),
      h('h1', {}, 'African AI Governance Tracker'),
      h(
        'p',
        { class: 'lede' },
        'Laws, rules, strategies and regulators that shape how financial institutions use AI and personal data in Ghana, Kenya, Nigeria and South Africa. Every entry links to its source and shows its status and the date it was last checked.',
      ),
      h('p', { class: 'stamp' }, `Data last verified ${latest ? fmtDate(latest) : 'n/a'}`),
    ),
    form,
    h('div', { class: 'bar' }, count, h('div', { class: 'actions' }, reset, csvBtn, jsonBtn)),
    results,
    h(
      'section',
      { class: 'about', id: 'method' },
      h('h2', {}, 'Method'),
      h(
        'p',
        {},
        'Scope for version 1: national laws, bills, regulations, supervisory guidance, strategies and regulators that bear on AI, personal data or cybersecurity in the financial sector of the four countries. The tracker describes instruments and institutions. It does not rate, rank or assess any bank, vendor or other company.',
      ),
      h(
        'p',
        {},
        'Sources are marked Primary when they come from the issuer or an official legal text repository, and Secondary when they come from the press, a law firm or another tracker. A Secondary-only entry is flagged, and its caveat says what is still unconfirmed.',
      ),
      h(
        'p',
        {},
        '"Last verified" is the date the status and source were last checked by hand. Status can change faster than this page, so check the source before relying on an entry.',
      ),
      h('h3', {}, 'Status definitions'),
      h(
        'dl',
        { class: 'defs' },
        ...Object.values(STATUSES).flatMap((s) => [h('dt', {}, s.label), h('dd', {}, s.help)]),
      ),
      h('h2', {}, 'How to cite'),
      h(
        'p',
        { class: 'cite' },
        `Coleman, Frederick R. (${year}). African AI Governance Tracker [Data set]. https://research.frederickcoleman.com/ai-governance/. Accessed on the date you used it.`,
      ),
      h(
        'p',
        {},
        'Link to a single entry with its anchor, for example ',
        h('code', {}, '/ai-governance/#za-popia'),
        '. Data is released under CC BY 4.0.',
      ),
      h('h2', {}, 'Corrections'),
      h(
        'p',
        {},
        'Found a status that changed or a better primary source? Send the entry name and the source link through the contact details on ',
        h('a', { href: 'https://research.frederickcoleman.com/' }, 'research.frederickcoleman.com'),
        '.',
      ),
      h(
        'p',
        { class: 'disclaimer' },
        'Not legal advice. This is an independent academic project and does not represent the views of any employer or institution.',
      ),
    ),
    h('footer', { class: 'foot' }, `(c) ${new Date().getFullYear()} Frederick R. Coleman | Data source: ${origin}`),
  );

  update();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

app.replaceChildren(h('p', { class: 'loading' }, 'Loading entries...'));
loadEntries().then(({ entries, origin }) => {
  all = entries;
  for (const e of entries) byId.set(e.id, e);
  render(origin === 'supabase' ? 'live database' : 'bundled snapshot');
});
