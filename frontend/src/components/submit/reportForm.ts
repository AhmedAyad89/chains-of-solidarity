import type { ValidationIssue } from "@/lib/api";
import type {
  CountryOption,
  CreateEventRequest,
  TrustRating,
} from "@/types/events";

/** One source = one free-text box: a URL or a plain citation. */
export type SourceFormState = {
  key: string;
  citation: string;
};

export type ReportFormState = {
  title: string;
  summary: string;
  occurredStart: string;
  occurredEnd: string;
  countryCode: string;
  region: string;
  locality: string;
  latitude: string;
  longitude: string;
  categoryIds: string[];
  trustRating: TrustRating;
  trustRationale: string;
  sources: SourceFormState[];
};

export type EventErrorField =
  | "title"
  | "summary"
  | "occurred_start"
  | "occurred_end"
  | "country_code"
  | "region"
  | "locality"
  | "latitude"
  | "longitude"
  | "category_ids"
  | "trust_rating"
  | "trust_rationale";

export type SubmissionErrors = {
  event: Partial<Record<EventErrorField, string[]>>;
  global: string[];
};

export const TRUST_RATING_OPTIONS: readonly {
  id: TrustRating;
  label: string;
  definition: string;
}[] = [
  { id: "reported", label: "Reported", definition: "A single source, visibly flagged." },
  {
    id: "corroborated",
    label: "Corroborated",
    definition: "One institutional source or consistent primary accounts.",
  },
  { id: "verified", label: "Verified", definition: "Two independent credible sources." },
  { id: "disputed", label: "Disputed", definition: "Conflicting accounts." },
];

const EVENT_ERROR_FIELDS = new Set<string>([
  "title",
  "summary",
  "occurred_start",
  "occurred_end",
  "country_code",
  "region",
  "locality",
  "latitude",
  "longitude",
  "category_ids",
  "trust_rating",
  "trust_rationale",
]);

let sourceRowSequence = 0;

export function createSourceRow(): SourceFormState {
  sourceRowSequence += 1;
  return { key: `source-${sourceRowSequence}`, citation: "" };
}

export function createInitialReportForm(): ReportFormState {
  return {
    title: "",
    summary: "",
    occurredStart: "",
    occurredEnd: "",
    countryCode: "",
    region: "",
    locality: "",
    latitude: "",
    longitude: "",
    categoryIds: [],
    trustRating: "reported",
    trustRationale: "",
    sources: [createSourceRow()],
  };
}

export function createEmptySubmissionErrors(): SubmissionErrors {
  return { event: {}, global: [] };
}

export function hasSubmissionErrors(errors: SubmissionErrors): boolean {
  return (
    errors.global.length > 0 ||
    Object.values(errors.event).some((messages) => (messages?.length ?? 0) > 0)
  );
}

function httpUrl(value: string): URL | null {
  if (/\s/.test(value)) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed
      : null;
  } catch {
    return null;
  }
}

function filledCitations(form: ReportFormState): string[] {
  return form.sources
    .map((source) => source.citation.trim())
    .filter((citation) => citation !== "");
}

export function validateReportForm(
  form: ReportFormState,
  countries: readonly CountryOption[],
): SubmissionErrors {
  const errors = createEmptySubmissionErrors();
  const add = (field: EventErrorField, message: string) => {
    errors.event[field] = [...(errors.event[field] ?? []), message];
  };

  if (!form.title.trim()) add("title", "Enter an event title.");
  if (!form.summary.trim()) add("summary", "Enter a short summary.");
  if (!form.occurredStart) add("occurred_start", "Enter the event date.");
  if (form.occurredEnd && form.occurredStart && form.occurredEnd < form.occurredStart) {
    add("occurred_end", "The end date cannot be earlier than the start date.");
  }
  if (!countries.some((country) => country.code === form.countryCode)) {
    add("country_code", "Select a country.");
  }
  if (!form.locality.trim()) add("locality", "Enter a locality.");

  const latitude = Number(form.latitude.trim());
  if (!form.latitude.trim() || !Number.isFinite(latitude) || Math.abs(latitude) > 90) {
    add("latitude", "Enter a latitude between -90 and 90.");
  }
  const longitude = Number(form.longitude.trim());
  if (!form.longitude.trim() || !Number.isFinite(longitude) || Math.abs(longitude) > 180) {
    add("longitude", "Enter a longitude between -180 and 180.");
  }

  if (form.categoryIds.length === 0) {
    add("category_ids", "Select at least one category.");
  }
  if (form.trustRating === "verified" && filledCitations(form).length < 2) {
    add("trust_rating", "Verified needs at least two sources.");
  }

  return errors;
}

function optionalText(value: string): string | null {
  return value.trim() || null;
}

export function toCreateEventRequest(
  form: ReportFormState,
  countries: readonly CountryOption[],
): CreateEventRequest {
  const country = countries.find((option) => option.code === form.countryCode);
  if (!country) {
    throw new Error("A canonical country is required to build the request.");
  }

  return {
    title: form.title.trim(),
    summary: form.summary.trim(),
    occurred_start: form.occurredStart,
    occurred_end: optionalText(form.occurredEnd),
    country_code: country.code,
    country_name: country.name,
    region: optionalText(form.region),
    locality: form.locality.trim(),
    latitude: Number(form.latitude.trim()),
    longitude: Number(form.longitude.trim()),
    category_ids: [...form.categoryIds],
    trust_rating: form.trustRating,
    trust_rationale: form.trustRationale.trim(),
    // A valid http(s) URL becomes a link; anything else is a plain citation.
    sources: filledCitations(form).map((citation) => {
      const url = httpUrl(citation);
      return url
        ? { url: citation, publisher: url.hostname.replace(/^www\./, "") }
        : { title: citation };
    }),
  };
}

export function mapServerValidationIssues(
  issues: readonly ValidationIssue[],
): SubmissionErrors {
  const errors = createEmptySubmissionErrors();

  for (const issue of issues) {
    const location = issue.loc[0] === "body" ? issue.loc.slice(1) : issue.loc;
    const [root] = location;

    if (location.length === 1 && typeof root === "string" && EVENT_ERROR_FIELDS.has(root)) {
      const field = root as EventErrorField;
      errors.event[field] = [...(errors.event[field] ?? []), issue.msg];
    } else if (root === "sources" && typeof location[1] === "number") {
      errors.global.push(`Source ${location[1] + 1}: ${issue.msg}`);
    } else {
      errors.global.push(location.length ? `${location.join(".")}: ${issue.msg}` : issue.msg);
    }
  }

  return errors;
}
