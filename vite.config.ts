import { defineConfig, type Plugin } from 'vite';
import entries from './data/entries.json';

const SITE = 'https://research.frederickcoleman.com/ai-governance/';
const COUNTRY: Record<string, string> = { GH: 'Ghana', KE: 'Kenya', NG: 'Nigeria', ZA: 'South Africa' };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Static content for crawlers and link previews: schema.org Dataset (for
// Google Dataset Search) plus a plain list of entries, replaced by the app
// on load.
function crawlerSnapshot(): Plugin {
  return {
    name: 'crawler-snapshot',
    transformIndexHtml(html) {
      const modified = entries.reduce((m, e) => (e.lastVerified > m ? e.lastVerified : m), '');
      const ld = {
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: 'African AI Governance Tracker',
        description:
          'Laws, bills, regulations, supervisory guidance, strategies and regulators that shape how financial institutions use AI and personal data in Ghana, Kenya, Nigeria and South Africa. Each entry has a source link, status and last verified date.',
        url: SITE,
        image: `${SITE}og-image.png`,
        creator: { '@type': 'Person', name: 'Frederick R. Coleman', url: 'https://research.frederickcoleman.com/' },
        license: 'https://creativecommons.org/licenses/by/4.0/',
        isAccessibleForFree: true,
        dateModified: modified,
        spatialCoverage: Object.values(COUNTRY).map((name) => ({ '@type': 'Place', name })),
        keywords: ['AI governance', 'artificial intelligence regulation', 'data protection law', 'cybersecurity law', 'financial regulation', 'Africa', ...Object.values(COUNTRY)],
        distribution: [
          { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://raw.githubusercontent.com/FreddyDVO/african-ai-governance-tracker/main/data/entries.json' },
        ],
      };
      const list = entries
        .map((e) => `<li><a href="#${e.id}">${esc(e.title)}</a> (${COUNTRY[e.country]}). ${esc(e.summary)}</li>`)
        .join('');
      return html
        .replace('</head>', `    <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>\n  </head>`)
        .replace(
          '<div id="app"></div>',
          `<div id="app"><h1>African AI Governance Tracker</h1><p>${esc(ld.description)}</p><p>Data last verified ${modified}.</p><ul>${list}</ul></div>`,
        );
    },
  };
}

// Served at research.frederickcoleman.com/ai-governance/ through a rewrite in
// the Praxium Vercel project, so assets must live under the same prefix.
export default defineConfig({
  base: '/ai-governance/',
  build: { outDir: 'dist/ai-governance', emptyOutDir: true },
  plugins: [crawlerSnapshot()],
});
