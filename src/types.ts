export type CountryCode = 'GH' | 'KE' | 'NG' | 'ZA';
export type Kind = 'law' | 'bill' | 'regulation' | 'guidance' | 'strategy' | 'report' | 'regulator';
export type Topic = 'ai' | 'data_protection' | 'cybersecurity' | 'financial_regulation';
export type Status =
  | 'in_force'
  | 'adopted'
  | 'published'
  | 'consultation'
  | 'consultation_closed'
  | 'draft'
  | 'bill_pending'
  | 'stalled'
  | 'under_development'
  | 'withdrawn'
  | 'active';

export interface Source {
  label: string;
  url: string;
  /** primary = issuer's own site or official legal text; secondary = press, law firm or tracker. */
  kind: 'primary' | 'secondary';
}

export interface Entry {
  id: string;
  country: CountryCode;
  kind: Kind;
  title: string;
  topics: Topic[];
  status: Status;
  /** YYYY, YYYY-MM or YYYY-MM-DD */
  date?: string;
  dateLabel?: string;
  issuer: string;
  /** id of a regulator entry */
  regulator?: string;
  summary: string;
  financeRelevance: string;
  sources: Source[];
  /** YYYY-MM-DD */
  lastVerified: string;
  note?: string;
}

export const COUNTRIES: Record<CountryCode, string> = {
  GH: 'Ghana',
  KE: 'Kenya',
  NG: 'Nigeria',
  ZA: 'South Africa',
};

export const KINDS: Record<Kind, string> = {
  law: 'Law',
  bill: 'Bill',
  regulation: 'Regulation or directive',
  guidance: 'Guidance or discussion paper',
  strategy: 'Strategy or policy',
  report: 'Report',
  regulator: 'Regulator',
};

export const TOPICS: Record<Topic, string> = {
  ai: 'AI',
  data_protection: 'Data protection',
  cybersecurity: 'Cybersecurity',
  financial_regulation: 'Financial regulation',
};

export const STATUSES: Record<Status, { label: string; tone: 'binding' | 'soft' | 'pending' | 'dead' | 'neutral'; help: string }> = {
  in_force: { label: 'In force', tone: 'binding', help: 'Binding and currently applies.' },
  adopted: { label: 'Adopted', tone: 'soft', help: 'Formally adopted. Binding only if the instrument says so; strategies are not.' },
  published: { label: 'Published', tone: 'neutral', help: 'A report or study. Not binding.' },
  consultation: { label: 'Open for comment', tone: 'pending', help: 'Draft or discussion paper with an open comment period.' },
  consultation_closed: { label: 'Comment closed', tone: 'pending', help: 'Comment period ended; final text not yet issued.' },
  draft: { label: 'Draft', tone: 'pending', help: 'Draft text exists but has not been adopted.' },
  bill_pending: { label: 'Bill pending', tone: 'pending', help: 'Before the legislature, not yet law.' },
  stalled: { label: 'Stalled', tone: 'dead', help: 'Rejected at committee or otherwise not moving.' },
  under_development: { label: 'Announced', tone: 'pending', help: 'Announced by the issuer; no draft text published.' },
  withdrawn: { label: 'Withdrawn', tone: 'dead', help: 'Formally withdrawn by the issuer.' },
  active: { label: 'Active', tone: 'neutral', help: 'Regulator currently operating.' },
};
