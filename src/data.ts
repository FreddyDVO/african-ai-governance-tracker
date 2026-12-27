import bundled from '../data/entries.json';
import type { Entry } from './types';

// Accept the project URL with or without a trailing /rest/v1/ copied from the dashboard.
export const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
export const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/**
 * data/entries.json is the source of truth and ships in the bundle, so the
 * site works with no backend. When Supabase is configured, its copy (seeded
 * from the same file) is used instead, which lets a correction go live
 * without a redeploy. Any failure falls back to the bundled copy.
 */
export async function loadEntries(): Promise<{ entries: Entry[]; origin: 'bundled' | 'supabase' }> {
  if (url && key) {
    try {
      const res = await fetch(`${url}/rest/v1/governance_entries?select=*`, {
        // New sb_publishable_ keys go in apikey only; legacy anon JWTs also need Authorization.
        headers: key.startsWith('eyJ') ? { apikey: key, Authorization: `Bearer ${key}` } : { apikey: key },
      });
      if (res.ok) {
        const rows = (await res.json()) as Array<Record<string, unknown>>;
        if (rows.length) return { entries: rows.map(fromRow), origin: 'supabase' };
      }
    } catch {
      // fall through to bundled data
    }
  }
  return { entries: bundled as Entry[], origin: 'bundled' };
}

export function fromRow(r: Record<string, unknown>): Entry {
  return {
    id: r.id as string,
    country: r.country as Entry['country'],
    kind: r.kind as Entry['kind'],
    title: r.title as string,
    topics: r.topics as Entry['topics'],
    status: r.status as Entry['status'],
    date: (r.date_text as string | null) ?? undefined,
    dateLabel: (r.date_label as string | null) ?? undefined,
    issuer: r.issuer as string,
    regulator: (r.regulator_id as string | null) ?? undefined,
    summary: r.summary as string,
    financeRelevance: r.finance_relevance as string,
    // jsonb reorders keys; keep the file's order so exports diff cleanly.
    sources: (r.sources as Entry['sources']).map(({ label, url, kind }) => ({ label, url, kind })),
    lastVerified: r.last_verified as string,
    note: (r.note as string | null) ?? undefined,
  };
}
