# African AI Governance Tracker

A public, searchable list of the laws, bills, regulations, supervisory guidance,
strategies and regulators that shape how financial institutions use AI and
personal data in **Ghana, Kenya, Nigeria and South Africa**.

Every entry has a source link, a status, and a "last verified" date.

Live: https://research.frederickcoleman.com/ai-governance/

## Scope

Version 1 covers national instruments and regulators in four countries, on four
topics: AI, data protection, cybersecurity, and financial regulation where it
touches AI or data.

Out of scope, on purpose:

- AI vendors and products.
- Any rating, ranking or assessment of a bank, vendor or other company.

## Data

`data/entries.json` is the source of truth. Each entry:

| Field | Meaning |
|---|---|
| `id` | Stable slug, prefixed with the country code. Used as the page anchor. |
| `country` | `GH`, `KE`, `NG`, `ZA` |
| `kind` | `law`, `bill`, `regulation`, `guidance`, `strategy`, `report`, `regulator` |
| `status` | See status definitions on the site |
| `date`, `dateLabel` | Key date (`YYYY`, `YYYY-MM` or `YYYY-MM-DD`) and what it marks |
| `sources[]` | `label`, `url`, `kind` (`primary` = issuer or official legal text, `secondary` = press, law firm or tracker) |
| `lastVerified` | Date the status and source were last checked by hand |
| `note` | What is still unconfirmed. Required when every source is secondary. |

`npm run validate` enforces these rules and runs before every build.

## Updating an entry

1. Edit `data/entries.json`, set `lastVerified` to today.
2. `npm run validate`
3. Commit. Vercel redeploys.
4. If Supabase is in use: `npm run seed`, then paste `supabase/seed.sql` into the
   Supabase SQL editor.

## Admin page: editing and removing entries

Open [/ai-governance/#admin](https://research.frederickcoleman.com/ai-governance/#admin),
sign in, and use the buttons next to each entry:

- **Edit** changes everything except `id` and `country`. The form applies the
  same rules as `npm run validate`.
- **Remove** takes the entry off the public list and moves it to Removed, where
  **Restore** puts it back.

Both survive a re-run of `supabase/seed.sql`: removed entries stay removed, and
entries edited here are skipped. To let the file win again for one entry, set
its `edited_at` to null in the Supabase Table Editor first.

The admin page changes the database only. The bundled copy, which crawlers read
and visitors see if Supabase is down, still has the old text. To bring it up to
date, press **Download entries.json** on the admin page and commit the file as
`data/entries.json`.

Sign in with your Fellowship Finder admin email and password. Both sites share
one Supabase project and one admin list (`public.fellowship_admins`), so an
admin added or removed there is added or removed here too.

One-time setup: run `supabase/admin.sql` in the Supabase SQL editor, before
using a newer `supabase/seed.sql`. The Fellowship Finder's admin setup must be
done first.

## Checking links

`npm run check-links` lists sources that no longer answer. Government sites
often block bots, so treat a failure as "check by hand".

## Stack

Vite and TypeScript, no runtime dependencies, no third-party scripts or fonts.
Page visits are counted with Vercel Web Analytics, served from the site's own
domain: no cookies, and only the page path is sent, never searches or filters.
The numbers are in the **Praxium** Vercel project (Analytics tab, page
`/ai-governance`), because that project serves the domain. See `src/analytics.ts`.
Built under the base path `/ai-governance/` and served on
research.frederickcoleman.com through a rewrite from the main site.

Supabase is optional. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
the site uses the bundled JSON. With them, it reads the `governance_entries` table, which
is read-only for the public (`supabase/schema.sql`), and falls back to the
bundled copy on any error. A listed admin can edit, remove and restore entries
(`supabase/admin.sql`).

```
npm install
npm run dev
```

## Licence

Code: MIT. Data: CC BY 4.0. See `LICENSE` and `CITATION.cff`.

Not legal advice. An independent academic project; it does not represent the
views of any employer or institution.
