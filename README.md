# African AI Governance Tracker

A public, searchable list of the laws, bills, regulations, supervisory guidance,
strategies and regulators that shape how financial institutions use AI and
personal data in **Ghana, Kenya, Nigeria and South Africa**.

Every entry has a source link, a status, and a "last verified" date.

Live (unlisted preview): https://research.frederickcoleman.com/ai-governance/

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

`npm run check-links` lists sources that no longer answer. Government sites
often block bots, so treat a failure as "check by hand".

## Stack

Vite and TypeScript, no runtime dependencies, no third-party scripts or fonts.
Built under the base path `/ai-governance/` and served on
research.frederickcoleman.com through a rewrite from the main site.

Supabase is optional. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
the site uses the bundled JSON. With them, it reads the `entries` table, which
is read-only for the public (`supabase/schema.sql`), and falls back to the
bundled copy on any error.

```
npm install
npm run dev
```

## Licence

Code: MIT. Data: CC BY 4.0. See `LICENSE` and `CITATION.cff`.

Not legal advice. An independent academic project; it does not represent the
views of any employer or institution.
