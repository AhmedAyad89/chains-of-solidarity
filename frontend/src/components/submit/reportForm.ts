import type { ValidationIssue } from "@/lib/api";
import type {
  CountryOption,
  CreateEventRequest,
  SourceStance,
  SourceTypeOption,
  TrustRating,
} from "@/types/events";

export type SourceFormState = {
  key: string;
  publisher: string;
  title: string;
  url: string;
  publicationDate: string;
  sourceType: string;
  section: string;
  stance: SourceStance;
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
  trustRating: TrustRating | "";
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

export type SourceErrorField = keyof CreateEventRequest["sources"][number];

export type SourceRowErrors = {
  fields: Partial<Record<SourceErrorField, string[]>>;
  general: string[];
};

export type SubmissionErrors = {
  event: Partial<Record<EventErrorField, string[]>>;
  sources: Record<number, SourceRowErrors>;
  global: string[];
};

export const SOURCE_TYPE_OPTIONS: readonly SourceTypeOption[] = [
  { id: "local_report", label: "Report by locals" },
  { id: "local_news", label: "Local news citation" },
  { id: "international_court", label: "International court finding" },
  { id: "un_body", label: "UN body" },
  { id: "human_rights_org", label: "Human-rights organization" },
  { id: "journalism", label: "Other journalism" },
  { id: "primary_document", label: "Primary document" },
  { id: "other", label: "Other source" },
];

export const TRUST_RATING_OPTIONS: readonly {
  id: TrustRating;
  label: string;
  definition: string;
}[] = [
  {
    id: "verified",
    label: "Verified",
    definition: "Two independent credible sources.",
  },
  {
    id: "corroborated",
    label: "Corroborated",
    definition: "One institutional source or consistent primary accounts.",
  },
  {
    id: "reported",
    label: "Reported",
    definition: "A single source, visibly flagged.",
  },
  {
    id: "disputed",
    label: "Disputed",
    definition: "Conflicting accounts.",
  },
];

const EVENT_ERROR_FIELDS = new Set<EventErrorField>([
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

const SOURCE_ERROR_FIELDS = new Set<SourceErrorField>([
  "publisher",
  "title",
  "url",
  "publication_date",
  "source_type",
  "section",
  "stance",
]);

let sourceRowSequence = 0;

export function createSourceRow(): SourceFormState {
  sourceRowSequence += 1;
  return {
    key: `source-${sourceRowSequence}`,
    publisher: "",
    title: "",
    url: "",
    publicationDate: "",
    sourceType: "local_report",
    section: "",
    stance: "supports",
  };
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
    trustRating: "",
    trustRationale: "",
    sources: [createSourceRow()],
  };
}

export function createEmptySubmissionErrors(): SubmissionErrors {
  return { event: {}, sources: {}, global: [] };
}

export function orderSourceTypes(
  options: readonly SourceTypeOption[],
): SourceTypeOption[] {
  const suppliedIds = new Set(options.map((option) => option.id));
  const frozenIds = new Set(SOURCE_TYPE_OPTIONS.map((option) => option.id));
  const ordered = SOURCE_TYPE_OPTIONS.filter((option) =>
    suppliedIds.has(option.id),
  ).map((option) => ({ ...option }));
  const additional = options
    .filter((option) => !frozenIds.has(option.id))
    .map((option) => ({ ...option }));

  return [...ordered, ...additional];
}

function addEventError(
  errors: SubmissionErrors,
  field: EventErrorField,
  message: string,
) {
  errors.event[field] = [...(errors.event[field] ?? []), message];
}

function getSourceErrors(
  errors: SubmissionErrors,
  index: number,
): SourceRowErrors {
  errors.sources[index] ??= { fields: {}, general: [] };
  return errors.sources[index];
}

function addSourceError(
  errors: SubmissionErrors,
  index: number,
  field: SourceErrorField,
  message: string,
) {
  const sourceErrors = getSourceErrors(errors, index);
  sourceErrors.fields[field] = [
    ...(sourceErrors.fields[field] ?? []),
    message,
  ];
}

export function hasSubmissionErrors(errors: SubmissionErrors): boolean {
  return (
    errors.global.length > 0 ||
    Object.values(errors.event).some((messages) => (messages?.length ?? 0) > 0) ||
    Object.values(errors.sources).some(
      (source) =>
        source.general.length > 0 ||
        Object.values(source.fields).some(
          (messages) => (messages?.length ?? 0) > 0,
        ),
    )
  );
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isHttpUrl(value: string): boolean {
  if (/\s/.test(value)) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

export function validateReportForm(
  form: ReportFormState,
  countries: readonly CountryOption[],
): SubmissionErrors {
  const errors = createEmptySubmissionErrors();

  if (!form.title.trim()) {
    addEventError(errors, "title", "Enter an event title.");
  }
  if (!form.summary.trim()) {
    addEventError(errors, "summary", "Enter a summary of the documented event.");
  }

  const occurredStart = form.occurredStart.trim();
  const occurredEnd = form.occurredEnd.trim();
  if (!occurredStart) {
    addEventError(errors, "occurred_start", "Enter the event start date.");
  } else if (!isValidIsoDate(occurredStart)) {
    addEventError(
      errors,
      "occurred_start",
      "Use a valid date in YYYY-MM-DD format.",
    );
  }
  if (occurredEnd && !isValidIsoDate(occurredEnd)) {
    addEventError(
      errors,
      "occurred_end",
      "Use a valid date in YYYY-MM-DD format.",
    );
  }
  if (
    occurredStart &&
    occurredEnd &&
    isValidIsoDate(occurredStart) &&
    isValidIsoDate(occurredEnd) &&
    occurredEnd < occurredStart
  ) {
    addEventError(
      errors,
      "occurred_end",
      "The end date cannot be earlier than the start date.",
    );
  }

  if (!form.countryCode) {
    addEventError(errors, "country_code", "Select a country.");
  } else if (!countries.some((country) => country.code === form.countryCode)) {
    addEventError(
      errors,
      "country_code",
      "Select a country from the reference list.",
    );
  }
  if (!form.locality.trim()) {
    addEventError(errors, "locality", "Enter a locality.");
  }

  const latitudeText = form.latitude.trim();
  if (!latitudeText) {
    addEventError(errors, "latitude", "Enter a latitude.");
  } else {
    const latitude = Number(latitudeText);
    if (!Number.isFinite(latitude)) {
      addEventError(errors, "latitude", "Latitude must be a finite number.");
    } else if (latitude < -90 || latitude > 90) {
      addEventError(errors, "latitude", "Latitude must be between -90 and 90.");
    }
  }

  const longitudeText = form.longitude.trim();
  if (!longitudeText) {
    addEventError(errors, "longitude", "Enter a longitude.");
  } else {
    const longitude = Number(longitudeText);
    if (!Number.isFinite(longitude)) {
      addEventError(errors, "longitude", "Longitude must be a finite number.");
    } else if (longitude < -180 || longitude > 180) {
      addEventError(
        errors,
        "longitude",
        "Longitude must be between -180 and 180.",
      );
    }
  }

  if (form.categoryIds.length === 0) {
    addEventError(errors, "category_ids", "Select at least one category.");
  }

  if (!form.trustRating) {
    addEventError(errors, "trust_rating", "Select a trust rating.");
  } else if (
    form.trustRating === "verified" &&
    form.sources.filter((source) => source.stance === "supports").length < 2
  ) {
    addEventError(
      errors,
      "trust_rating",
      "Verified requires at least two supporting sources.",
    );
  }
  if (!form.trustRationale.trim()) {
    addEventError(
      errors,
      "trust_rationale",
      "Explain how the evidence supports this trust rating.",
    );
  }

  if (form.sources.length === 0) {
    errors.global.push("Add at least one source.");
  }
  form.sources.forEach((source, index) => {
    if (!source.publisher.trim()) {
      addSourceError(
        errors,
        index,
        "publisher",
        "Enter a source or publisher name.",
      );
    }
    if (!source.title.trim()) {
      addSourceError(
        errors,
        index,
        "title",
        "Enter a report or article title.",
      );
    }
    if (!source.sourceType.trim()) {
      addSourceError(errors, index, "source_type", "Select a source type.");
    }

    const url = source.url.trim();
    if (url && !isHttpUrl(url)) {
      addSourceError(
        errors,
        index,
        "url",
        "Use a valid HTTP or HTTPS URL, or leave this field blank.",
      );
    }
    const publicationDate = source.publicationDate.trim();
    if (publicationDate && !isValidIsoDate(publicationDate)) {
      addSourceError(
        errors,
        index,
        "publication_date",
        "Use a valid date in YYYY-MM-DD format.",
      );
    }
  });

  return errors;
}

function optionalText(value: string): string | null {
  return value.trim() || null;
}

export function toCreateEventRequest(
  form: ReportFormState,
  countries: readonly CountryOption[],
): CreateEventRequest {
  const country = countries.find(
    (option) => option.code === form.countryCode,
  );
  if (!country) {
    throw new Error("A canonical country is required to build the request.");
  }
  if (!form.trustRating) {
    throw new Error("A trust rating is required to build the request.");
  }

  return {
    title: form.title.trim(),
    summary: form.summary.trim(),
    occurred_start: form.occurredStart.trim(),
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
    sources: form.sources.map((source) => ({
      publisher: source.publisher.trim(),
      title: source.title.trim(),
      url: optionalText(source.url),
      publication_date: optionalText(source.publicationDate),
      source_type: source.sourceType.trim(),
      section: optionalText(source.section),
      stance: source.stance,
    })),
  };
}

function issueLocation(issue: ValidationIssue): (string | number)[] {
  return issue.loc[0] === "body" ? issue.loc.slice(1) : issue.loc;
}

function globalIssueMessage(issue: ValidationIssue): string {
  const location = issueLocation(issue);
  if (location.length === 0) {
    return issue.msg;
  }
  return `${location.join(".")}: ${issue.msg}`;
}

export function mapServerValidationIssues(
  issues: readonly ValidationIssue[],
  sourceCount: number,
): SubmissionErrors {
  const errors = createEmptySubmissionErrors();

  for (const issue of issues) {
    const location = issueLocation(issue);
    const [root, second, third] = location;

    if (
      location.length === 1 &&
      typeof root === "string" &&
      EVENT_ERROR_FIELDS.has(root as EventErrorField)
    ) {
      addEventError(errors, root as EventErrorField, issue.msg);
      continue;
    }

    if (root === "sources" && typeof second === "number") {
      const sourceIndex = second;
      if (
        !Number.isInteger(sourceIndex) ||
        sourceIndex < 0 ||
        sourceIndex >= sourceCount
      ) {
        errors.global.push(globalIssueMessage(issue));
        continue;
      }

      if (location.length === 2) {
        getSourceErrors(errors, sourceIndex).general.push(issue.msg);
        continue;
      }

      if (
        location.length === 3 &&
        typeof third === "string" &&
        SOURCE_ERROR_FIELDS.has(third as SourceErrorField)
      ) {
        addSourceError(
          errors,
          sourceIndex,
          third as SourceErrorField,
          issue.msg,
        );
        continue;
      }

      const nestedPath = location.slice(2).join(".");
      getSourceErrors(errors, sourceIndex).general.push(
        nestedPath ? `${nestedPath}: ${issue.msg}` : issue.msg,
      );
      continue;
    }

    errors.global.push(globalIssueMessage(issue));
  }

  return errors;
}
