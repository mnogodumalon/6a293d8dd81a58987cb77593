// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Beitragsplanung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    inhalt?: string;
    veroeffentlichungsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    kanaele?: string;
    format?: LookupValue;
    status?: LookupValue;
    hashtags?: string;
    anmerkungen?: string;
    medien?: string;
  };
}

export interface Kanaele {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kanalname?: string;
    plattform?: LookupValue;
    zielgruppe?: string;
    verantwortlich_vorname?: string;
    verantwortlich_nachname?: string;
  };
}

export const APP_IDS = {
  BEITRAGSPLANUNG: '6a293d80ecf328cb2f2d70f6',
  KANAELE: '6a293d7da97df956f42598ca',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'beitragsplanung': {
    format: [{ key: "bild", label: "Bild" }, { key: "video", label: "Video" }, { key: "story", label: "Story" }, { key: "reel", label: "Reel" }, { key: "karussell", label: "Karussell" }, { key: "text", label: "Text" }, { key: "link", label: "Link" }, { key: "sonstige", label: "Sonstige" }],
    status: [{ key: "idee", label: "Idee" }, { key: "in_bearbeitung", label: "In Bearbeitung" }, { key: "bereit", label: "Bereit zur Veröffentlichung" }, { key: "veroeffentlicht", label: "Veröffentlicht" }, { key: "archiviert", label: "Archiviert" }],
  },
  'kanaele': {
    plattform: [{ key: "instagram", label: "Instagram" }, { key: "facebook", label: "Facebook" }, { key: "linkedin", label: "LinkedIn" }, { key: "tiktok", label: "TikTok" }, { key: "x_twitter", label: "X (Twitter)" }, { key: "youtube", label: "YouTube" }, { key: "pinterest", label: "Pinterest" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'beitragsplanung': {
    'titel': 'string/text',
    'inhalt': 'string/textarea',
    'veroeffentlichungsdatum': 'date/datetimeminute',
    'kanaele': 'multipleapplookup/select',
    'format': 'lookup/select',
    'status': 'lookup/select',
    'hashtags': 'string/text',
    'anmerkungen': 'string/textarea',
    'medien': 'file',
  },
  'kanaele': {
    'kanalname': 'string/text',
    'plattform': 'lookup/select',
    'zielgruppe': 'string/textarea',
    'verantwortlich_vorname': 'string/text',
    'verantwortlich_nachname': 'string/text',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateBeitragsplanung = StripLookup<Beitragsplanung['fields']>;
export type CreateKanaele = StripLookup<Kanaele['fields']>;