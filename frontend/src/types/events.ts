export type TrustRating =
  | "verified"
  | "corroborated"
  | "reported"
  | "disputed";

export type SourceStance = "supports" | "disputes";

export type FilterState = {
  categoryIds: string[];
  countryCode: string | null;
  query: string;
};

export type Category = {
  id: string;
  label: string;
  description?: string;
};

export type CountryOption = {
  code: string;
  name: string;
};

export type SourceTypeOption = {
  id: string;
  label: string;
};

export type MetadataResponse = {
  categories: Category[];
  countries: CountryOption[];
  source_types: SourceTypeOption[];
};

export type EventSummary = {
  id: string;
  title: string;
  occurred_start: string;
  occurred_end: string | null;
  country_code: string;
  country_name: string;
  region: string | null;
  locality: string;
  latitude: number;
  longitude: number;
  categories: Category[];
  trust_rating: TrustRating;
  source_count: number;
};

export type EventSource = {
  id: string;
  publisher: string;
  title: string;
  url: string | null;
  publication_date: string | null;
  source_type: string;
  section: string | null;
  stance: SourceStance;
};

export type EventDetail = EventSummary & {
  summary: string;
  trust_rationale: string;
  status: "published";
  sources: EventSource[];
  corrections: {
    id: string;
    description: string;
    created_at: string;
  }[];
  created_at: string;
  updated_at: string;
};

export type EventStats = {
  event_count: number;
  country_count: number;
  source_count: number;
};

export type EventListResponse = {
  items: EventSummary[];
  stats: EventStats;
};

export type CreateEventRequest = {
  title: string;
  summary: string;
  occurred_start: string;
  occurred_end?: string | null;
  country_code: string;
  country_name: string;
  region?: string | null;
  locality: string;
  latitude: number;
  longitude: number;
  category_ids: string[];
  trust_rating?: TrustRating;
  trust_rationale?: string;
  sources?: {
    publisher?: string;
    title?: string;
    url?: string | null;
    publication_date?: string | null;
    source_type?: string;
    section?: string | null;
    stance?: SourceStance;
  }[];
};
