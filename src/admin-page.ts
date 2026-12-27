import bundled from '../data/entries.json';
import { adminConfigured, loadAllEntries, saveEntry, setPublished, signIn, signOut } from './admin';
import type { AdminEntry, Session } from './admin';
import { download, h } from './dom';
import type { Child } from './dom';
import { entryForm } from './entry-form';
import { COUNTRIES, KINDS } from './types';
import type { Entry } from './types';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** The session lives in memory only: leaving or reloading the page signs you out here. */
export function renderAdmin(app: HTMLElement) {
  const page = (...children: Child[]) =>
    app.replaceChildren(
      h(
        'header',
        { class: 'top' },
        h('h1', {}, 'Tracker admin'),
        h('p', { class: 'stamp' }, h('a', { href: '#' }, 'Back to the tracker')),
      ),
      ...children.filter((c): c is Node | string => Boolean(c)),
    );

  if (!adminConfigured) {
    page(h('p', {}, "Supabase isn't connected to this build, so there's no database to update."));
    return;
  }
  showSignIn(page);
}

type Page = (...children: Child[]) => void;

function showSignIn(page: Page, notice?: string) {
  const email = h('input', { type: 'email', id: 'a-email', autocomplete: 'username', required: true });
  const password = h('input', { type: 'password', id: 'a-password', autocomplete: 'current-password', required: true });
  const button = h('button', { type: 'submit', class: 'primary' }, 'Sign in');
  const error = h('p', { class: 'alert', role: 'alert', hidden: !notice }, notice);
  const form = h(
    'form',
    { class: 'panel narrow' },
    h('h2', {}, 'Sign in'),
    h('label', { class: 'field', for: 'a-email' }, h('span', {}, 'Email'), email),
    h('label', { class: 'field', for: 'a-password' }, h('span', {}, 'Password'), password),
    error,
    button,
  );
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    button.disabled = true;
    error.hidden = true;
    try {
      const session = await signIn(email.value.trim(), password.value);
      const entries = await loadAllEntries(session);
      // The person may have left for the public page while this was loading.
      if (form.isConnected) showEntries(page, session, entries);
    } catch (e) {
      error.textContent = message(e);
      error.hidden = false;
    } finally {
      password.value = '';
      button.disabled = false;
    }
  });
  page(form);
}

function showEntries(page: Page, session: Session, entries: AdminEntry[]) {
  const search = h('input', { type: 'search', id: 'a-q', placeholder: 'Title, issuer, country or id', autocomplete: 'off' });
  const status = h('div', { role: 'status' });
  const lists = h('div');
  let busy = false;

  const change = async (e: AdminEntry, published: boolean) => {
    if (busy) return;
    if (Date.now() > session.expiresAt) {
      showSignIn(page, 'Your session expired. Sign in again.');
      return;
    }
    busy = true;
    status.replaceChildren();
    draw();
    try {
      await setPublished(session, e.id, published);
      e.published = published;
      const undo = h('button', { type: 'button', class: 'link' }, 'Undo');
      undo.addEventListener('click', () => change(e, !published));
      status.replaceChildren(h('p', { class: 'success' }, `${published ? 'Restored' : 'Removed'} ${e.title}. `, undo));
    } catch (err) {
      status.replaceChildren(
        h('p', { class: 'alert' }, `${e.title} was not ${published ? 'restored' : 'removed'}. ${message(err)}`),
      );
    } finally {
      busy = false;
      draw();
    }
  };

  const row = (e: AdminEntry) => {
    const action = e.published ? 'Remove' : 'Restore';
    const button = h(
      'button',
      { type: 'button', class: e.published ? 'remove' : undefined, 'aria-label': `${action} ${e.title}`, disabled: busy },
      action,
    );
    button.addEventListener('click', () => change(e, !e.published));
    const edit = h('button', { type: 'button', 'aria-label': `Edit ${e.title}`, disabled: busy }, 'Edit');
    edit.addEventListener('click', () => openForm(e));
    return h(
      'li',
      {},
      h('div', {}, h('strong', {}, e.title), h('div', { class: 'sub' }, `${COUNTRIES[e.country]} | ${KINDS[e.kind]} | ${e.issuer}`)),
      h('div', { class: 'actions' }, edit, button),
    );
  };

  const section = (label: string, list: AdminEntry[], empty: string) => [
    h('h3', {}, `${label} (${list.length})`),
    list.length
      ? h('ul', { class: 'entries' }, ...list.map(row))
      : h('p', { class: 'sub' }, search.value.trim() ? 'Nothing matches.' : empty),
  ];

  function draw() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = entries
      .filter((e) => {
        const hay = `${e.title} ${e.issuer} ${COUNTRIES[e.country]} ${e.id}`.toLowerCase();
        return words.every((w) => hay.includes(w));
      })
      .sort((a, b) => a.country.localeCompare(b.country) || a.title.localeCompare(b.title));
    lists.replaceChildren(
      ...section('On the site', shown.filter((e) => e.published), 'No entries.'),
      ...section('Removed', shown.filter((e) => !e.published), 'No removed entries.'),
    );
  }
  search.addEventListener('input', draw);

  function openForm(e: AdminEntry) {
    const form = entryForm(e, entries, {
      cancel: showList,
      save: async (next: Entry) => {
        if (Date.now() > session.expiresAt)
          throw new Error('Your session expired. Copy your changes, then sign out and in again.');
        await saveEntry(session, next);
        entries[entries.indexOf(e)] = { ...next, published: e.published };
        draw();
        status.replaceChildren(h('p', { class: 'success' }, `Saved ${next.title}.`));
        showList();
      },
    });
    status.replaceChildren();
    page(account, form);
    form.querySelector('h2')?.focus();
  }

  const exportBtn = h('button', { type: 'button' }, 'Download entries.json');
  exportBtn.addEventListener('click', () => {
    // Same order as the file in git, so the diff shows only real changes.
    const order = new Map(bundled.map((e, i) => [e.id, i]));
    const at = (e: AdminEntry) => order.get(e.id) ?? order.size;
    const list = entries
      .filter((e) => e.published)
      .sort((a, b) => at(a) - at(b))
      .map(({ published: _, ...e }) => e);
    download('entries.json', JSON.stringify(list, null, 2) + '\n', 'application/json');
  });

  const out = h('button', { type: 'button', class: 'link' }, 'Sign out');
  out.addEventListener('click', async () => {
    await signOut(session);
    showSignIn(page);
  });

  const account = h('div', { class: 'bar' }, h('span', { class: 'count' }, session.email), h('div', { class: 'actions' }, exportBtn, out));
  const list = h(
    'section',
    { class: 'panel' },
    h('h2', {}, 'Edit or remove an entry'),
    h(
      'p',
      {},
      'Edits show on the site on the next page load. Remove takes an entry off the public site. It moves to Removed below, where you can restore it.',
    ),
    h('label', { class: 'field', for: 'a-q' }, h('span', {}, 'Find an entry'), search),
    status,
    lists,
  );
  const showList = () => page(account, list);

  draw();
  showList();
}
