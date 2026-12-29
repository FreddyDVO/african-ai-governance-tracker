// Admin-only calls: sign in with Supabase Auth, read every entry (removed or
// not), and edit, remove or restore one. The database decides who is an admin
// (public.fellowship_admins, shared with the Fellowship Finder); this file only carries the signed-in token.
import { markStatsOptOut } from './analytics';
import { fromRow, key, url } from './data';
import type { Entry } from './types';

export const adminConfigured = Boolean(url && key);

export interface Session {
  token: string;
  email: string;
  expiresAt: number;
}

export type AdminEntry = Entry & { published: boolean };

async function errorText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    return j.msg || j.message || j.error_description || j.error || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

const headers = (s: Session, extra: Record<string, string> = {}) => ({
  apikey: key!,
  Authorization: `Bearer ${s.token}`,
  ...extra,
});

export async function signIn(email: string, password: string): Promise<Session> {
  const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key!, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(res.status === 400 ? 'Wrong email or password.' : await errorText(res));
  const j = await res.json();
  const session = { token: j.access_token as string, email, expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000 };
  const ok = await fetch(`${url}/rest/v1/rpc/governance_is_admin`, {
    method: 'POST',
    headers: headers(session, { 'Content-Type': 'application/json' }),
    body: '{}',
  });
  if (!ok.ok) throw new Error(`Couldn't check admin access: ${await errorText(ok)}. Did you run supabase/admin.sql?`);
  if ((await ok.json()) !== true) {
    await signOut(session);
    throw new Error('This account is signed in but is not an admin.');
  }
  markStatsOptOut();
  return session;
}

export async function signOut(s: Session): Promise<void> {
  await fetch(`${url}/auth/v1/logout`, { method: 'POST', headers: headers(s) }).catch(() => undefined);
}

export async function loadAllEntries(s: Session): Promise<AdminEntry[]> {
  const res = await fetch(`${url}/rest/v1/governance_entries?select=*`, { headers: headers(s) });
  if (!res.ok) throw new Error(await errorText(res));
  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows.map((r) => ({ ...fromRow(r), published: r.published as boolean }));
}

async function patch(s: Session, id: string, body: Record<string, unknown>): Promise<void> {
  const res = await fetch(`${url}/rest/v1/governance_entries?id=eq.${encodeURIComponent(id)}&select=id`, {
    method: 'PATCH',
    headers: headers(s, { 'Content-Type': 'application/json', Prefer: 'return=representation' }),
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await errorText(res));
  // Row level security skips rows without an error, so check one came back.
  if (((await res.json()) as unknown[]).length !== 1) throw new Error('No entry was changed. Reload the page and try again.');
}

/** The row stays in the table, so it can be restored and a re-seed doesn't bring it back. */
export const setPublished = (s: Session, id: string, published: boolean) => patch(s, id, { published });

/** edited_at tells seed.sql to leave this row alone. id and country never change. */
export function saveEntry(s: Session, e: Entry): Promise<void> {
  const now = new Date().toISOString();
  return patch(s, e.id, {
    kind: e.kind,
    title: e.title,
    topics: e.topics,
    status: e.status,
    date_text: e.date ?? null,
    date_label: e.dateLabel ?? null,
    issuer: e.issuer,
    regulator_id: e.regulator ?? null,
    summary: e.summary,
    finance_relevance: e.financeRelevance,
    sources: e.sources,
    last_verified: e.lastVerified,
    note: e.note ?? null,
    updated_at: now,
    edited_at: now,
  });
}
