import type { AdminEntry } from './admin';
import { h } from './dom';
import { COUNTRIES, KINDS, STATUSES, TOPICS } from './types';
import type { Entry, Kind, Source, Status, Topic } from './types';

/** Copy stays plain ASCII. Fix what word processors change; validation flags the rest. */
const ascii = (s: string) =>
  s
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2010-\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .trim();

const isDay = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

/** Same rules as scripts/validate.mjs, so an exported entries.json still builds. */
export function validateEntry(e: Entry): string[] {
  const errors: string[] = [];
  const need = (ok: unknown, message: string) => {
    if (!ok) errors.push(message);
  };
  need(e.title, 'Title is blank.');
  need(e.issuer, 'Issuer is blank.');
  need(e.summary, 'Summary is blank.');
  need(e.financeRelevance, 'Finance relevance is blank.');
  need(e.topics.length, 'Pick at least one topic.');
  need((e.kind === 'regulator') === (e.status === 'active'), 'Regulators use the status Active, and nothing else does.');
  need(isDay(e.lastVerified), 'Last verified needs a date.');
  need(e.lastVerified <= new Date().toISOString().slice(0, 10), 'Last verified is in the future.');
  if (e.date) need(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(e.date), 'Key date must be YYYY, YYYY-MM or YYYY-MM-DD.');
  if (e.kind !== 'regulator') need(e.date && e.dateLabel, 'Key date and what it marks are both needed.');
  need(e.sources.length, 'Add at least one source.');
  for (const s of e.sources) {
    need(s.label, 'Every source needs a label.');
    need(/^https:\/\/\S+$/.test(s.url), `Source links must start with https:// and have no spaces (${s.label || 'no label'}).`);
  }
  if (e.sources.length && e.sources.every((s) => s.kind === 'secondary'))
    need(e.note, 'Every source is secondary, so the caveat must say what is unconfirmed.');
  const odd = JSON.stringify(e).match(/[^\x00-\x7F]/g);
  need(!odd, `Use plain ASCII text. Found: ${[...new Set(odd ?? [])].join(' ')}`);
  return errors;
}

const options = (record: Record<string, string>, value: string) =>
  Object.entries(record).map(([k, v]) => h('option', { value: k, selected: k === value }, v));

export function entryForm(
  e: AdminEntry,
  entries: AdminEntry[],
  on: { save: (next: Entry) => Promise<void>; cancel: () => void },
): HTMLFormElement {
  const wrap = (label: string, control: HTMLElement, wide = false, hint?: string) =>
    h('label', { class: wide ? 'field wide' : 'field' }, h('span', {}, label), control, hint && h('small', {}, hint));
  const input = (name: string, value = '', type = 'text') => h('input', { name, type, value });
  const area = (name: string, value = '') => h('textarea', { name, rows: '3' }, value);
  const select = (name: string, record: Record<string, string>, value = '') => h('select', { name }, ...options(record, value));

  const regulators = Object.fromEntries(
    entries
      .filter((r) => r.kind === 'regulator' && r.id !== e.id)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((r) => [r.id, `${COUNTRIES[r.country]}: ${r.title}`]),
  );
  const statuses = Object.fromEntries(Object.entries(STATUSES).map(([k, v]) => [k, v.label]));

  const sources = h('div', { class: 'source-rows' });
  const addSource = (s: Source) => {
    const remove = h('button', { type: 'button', class: 'remove', 'aria-label': `Delete source ${s.label}` }, 'Delete');
    const row = h(
      'div',
      { class: 'source-row' },
      wrap('Label', input('source-label', s.label)),
      wrap('Link', input('source-url', s.url, 'url')),
      wrap('Kind', select('source-kind', { primary: 'Primary', secondary: 'Secondary' }, s.kind)),
      remove,
    );
    remove.addEventListener('click', () => row.remove());
    sources.append(row);
    return row;
  };
  e.sources.forEach(addSource);
  const add = h('button', { type: 'button' }, 'Add a source');
  add.addEventListener('click', () => addSource({ label: '', url: '', kind: 'primary' }).querySelector('input')?.focus());

  const error = h('div', { class: 'alert', role: 'alert', hidden: true });
  const save = h('button', { type: 'submit', class: 'primary' }, 'Save changes');
  const cancel = h('button', { type: 'button', class: 'link' }, 'Cancel');
  cancel.addEventListener('click', on.cancel);

  const form = h(
    'form',
    { class: 'panel', novalidate: true },
    h('h2', { tabindex: '-1' }, `Edit ${e.title}`),
    !e.published && h('p', {}, 'This entry is removed. Saving does not put it back on the site.'),
    h(
      'div',
      { class: 'form-grid' },
      wrap('Title', input('title', e.title), true),
      wrap('Type', select('kind', KINDS, e.kind)),
      wrap('Status', select('status', statuses, e.status)),
      wrap('Issuer', input('issuer', e.issuer)),
      wrap('Regulator', select('regulator', { '': 'None', ...regulators }, e.regulator)),
      wrap('Key date', input('date', e.date), false, 'YYYY, YYYY-MM or YYYY-MM-DD'),
      wrap('What the date marks', input('dateLabel', e.dateLabel)),
      h(
        'fieldset',
        { class: 'field wide' },
        h('legend', {}, 'Topics'),
        ...Object.entries(TOPICS).map(([k, v]) =>
          h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'topics', value: k, checked: e.topics.includes(k as Topic) }), v),
        ),
      ),
      wrap('Summary', area('summary', e.summary), true),
      wrap('Finance relevance', area('financeRelevance', e.financeRelevance), true),
      wrap('Caveat', area('note', e.note), true, 'What is still unconfirmed. Needed when every source is secondary.'),
      wrap('Last verified', input('lastVerified', e.lastVerified, 'date'), false, 'Change it when you have checked the source again.'),
    ),
    h('h3', {}, 'Sources'),
    sources,
    add,
    error,
    h('div', { class: 'actions form-actions' }, save, cancel),
  );

  const fail = (messages: string[]) => {
    error.replaceChildren(messages.length === 1 ? messages[0] : h('ul', {}, ...messages.map((m) => h('li', {}, m))));
    error.hidden = false;
  };

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    error.hidden = true;
    const fd = new FormData(form);
    const text = (name: string) => ascii(String(fd.get(name) ?? ''));
    const urls = fd.getAll('source-url').map(String);
    const kinds = fd.getAll('source-kind').map(String);
    const next: Entry = {
      id: e.id,
      country: e.country,
      kind: text('kind') as Kind,
      title: text('title'),
      topics: fd.getAll('topics') as Topic[],
      status: text('status') as Status,
      date: text('date') || undefined,
      dateLabel: text('dateLabel') || undefined,
      issuer: text('issuer'),
      regulator: text('regulator') || undefined,
      summary: text('summary'),
      financeRelevance: text('financeRelevance'),
      sources: fd.getAll('source-label').map((l, i) => ({
        label: ascii(String(l)),
        url: urls[i].trim(),
        kind: kinds[i] as Source['kind'],
      })),
      lastVerified: text('lastVerified'),
      note: text('note') || undefined,
    };
    const problems = validateEntry(next);
    if (problems.length) return fail(problems);
    save.disabled = cancel.disabled = true;
    try {
      await on.save(next);
    } catch (err) {
      fail([`Nothing was saved. ${err instanceof Error ? err.message : String(err)}`]);
    } finally {
      save.disabled = cancel.disabled = false;
    }
  });
  return form;
}
