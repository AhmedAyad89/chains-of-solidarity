import {
  deepStrictEqual,
  match,
  ok,
  strictEqual,
} from "node:assert/strict";

import {
  SOURCE_TYPE_OPTIONS,
  createInitialReportForm,
  createSourceRow,
  hasSubmissionErrors,
  mapServerValidationIssues,
  orderSourceTypes,
  toCreateEventRequest,
  validateReportForm,
  type ReportFormState,
} from "@/components/submit/reportForm";
import type { CountryOption } from "@/types/events";
import type { ValidationIssue } from "@/lib/api";

const countries: CountryOption[] = [
  { code: "PS", name: "Occupied Palestinian Territory" },
];

function validForm(): ReportFormState {
  return {
    title: "  Illustrative validation fixture  ",
    summary: "  Synthetic data used only for a local unit check.  ",
    occurredStart: "2026-02-02",
    occurredEnd: "   ",
    countryCode: "PS",
    region: "  ",
    locality: "  Illustrative locality  ",
    latitude: "31.5",
    longitude: "35.2",
    categoryIds: ["demolitions", "forced_displacement"],
    trustRating: "reported",
    trustRationale: "  One synthetic source; no real event is asserted.  ",
    sources: [
      {
        ...createSourceRow(),
        publisher: "  Illustrative local source  ",
        title: "  Illustrative citation  ",
        url: "   ",
        publicationDate: "  ",
        sourceType: "local_report",
        section: "   ",
        stance: "supports",
      },
    ],
  };
}

const valid = validForm();
deepStrictEqual(validateReportForm(valid, countries), {
  event: {},
  sources: {},
  global: [],
});
deepStrictEqual(toCreateEventRequest(valid, countries), {
  title: "Illustrative validation fixture",
  summary: "Synthetic data used only for a local unit check.",
  occurred_start: "2026-02-02",
  occurred_end: null,
  country_code: "PS",
  country_name: "Occupied Palestinian Territory",
  region: null,
  locality: "Illustrative locality",
  latitude: 31.5,
  longitude: 35.2,
  category_ids: ["demolitions", "forced_displacement"],
  trust_rating: "reported",
  trust_rationale: "One synthetic source; no real event is asserted.",
  sources: [
    {
      publisher: "Illustrative local source",
      title: "Illustrative citation",
      url: null,
      publication_date: null,
      source_type: "local_report",
      section: null,
      stance: "supports",
    },
  ],
});

const empty = createInitialReportForm();
const emptyErrors = validateReportForm(empty, countries);
ok(hasSubmissionErrors(emptyErrors));
ok(emptyErrors.event.title);
ok(emptyErrors.event.summary);
ok(emptyErrors.event.occurred_start);
ok(emptyErrors.event.country_code);
ok(emptyErrors.event.locality);
ok(emptyErrors.event.latitude);
ok(emptyErrors.event.longitude);
ok(emptyErrors.event.category_ids);
ok(emptyErrors.event.trust_rating);
ok(emptyErrors.event.trust_rationale);
ok(emptyErrors.sources[0].fields.publisher);
ok(emptyErrors.sources[0].fields.title);

const invalidCoordinates = validForm();
invalidCoordinates.latitude = "Infinity";
invalidCoordinates.longitude = "NaN";
const coordinateErrors = validateReportForm(invalidCoordinates, countries);
match(coordinateErrors.event.latitude?.[0] ?? "", /finite number/);
match(coordinateErrors.event.longitude?.[0] ?? "", /finite number/);
invalidCoordinates.latitude = "90.1";
invalidCoordinates.longitude = "-180.1";
const rangeErrors = validateReportForm(invalidCoordinates, countries);
match(rangeErrors.event.latitude?.[0] ?? "", /between -90 and 90/);
match(rangeErrors.event.longitude?.[0] ?? "", /between -180 and 180/);

const invalidDates = validForm();
invalidDates.occurredStart = "2026-02-02";
invalidDates.occurredEnd = "2026-02-01";
match(
  validateReportForm(invalidDates, countries).event.occurred_end?.[0] ?? "",
  /cannot be earlier/,
);
invalidDates.occurredStart = "2026-02-30";
invalidDates.occurredEnd = "";
match(
  validateReportForm(invalidDates, countries).event.occurred_start?.[0] ?? "",
  /valid date/,
);
invalidDates.occurredStart = "2026-02-02";
invalidDates.sources[0].publicationDate = "2026-13-01";
match(
  validateReportForm(invalidDates, countries).sources[0].fields
    .publication_date?.[0] ?? "",
  /valid date/,
);

for (const invalidUrl of [
  "ftp://example.org/citation",
  "javascript:alert(1)",
  "https://exa mple.org/citation",
  "not-a-url",
]) {
  const invalidSource = validForm();
  invalidSource.sources[0].url = invalidUrl;
  match(
    validateReportForm(invalidSource, countries).sources[0].fields.url?.[0] ??
      "",
    /HTTP or HTTPS/,
  );
}

const verifiedWithOneSource = validForm();
verifiedWithOneSource.trustRating = "verified";
match(
  validateReportForm(verifiedWithOneSource, countries).event.trust_rating?.[0] ??
    "",
  /at least two supporting sources/,
);

const issues: ValidationIssue[] = [
  {
    loc: ["body", "sources", 1, "url"],
    msg: "Invalid source URL",
    type: "value_error",
  },
  {
    loc: ["body", "sources", 0],
    msg: "Invalid source row",
    type: "value_error",
  },
  {
    loc: ["body", "title"],
    msg: "Invalid event title",
    type: "value_error",
  },
  {
    loc: ["body", "sources", 0, "future_nested_field", "detail"],
    msg: "Nested row issue",
    type: "value_error",
  },
  {
    loc: ["body"],
    msg: "Verified requires distinct supporting sources",
    type: "value_error",
  },
  {
    loc: ["body", "country_name"],
    msg: "Country name does not match",
    type: "value_error",
  },
  {
    loc: ["body", "sources", 8, "url"],
    msg: "Out-of-range source issue",
    type: "value_error",
  },
];
const serverErrors = mapServerValidationIssues(issues, 2);
deepStrictEqual(serverErrors.sources[1].fields.url, ["Invalid source URL"]);
deepStrictEqual(serverErrors.sources[0].general, [
  "Invalid source row",
  "future_nested_field.detail: Nested row issue",
]);
deepStrictEqual(serverErrors.event.title, ["Invalid event title"]);
deepStrictEqual(serverErrors.global, [
  "Verified requires distinct supporting sources",
  "country_name: Country name does not match",
  "sources.8.url: Out-of-range source issue",
]);

const reordered = orderSourceTypes([...SOURCE_TYPE_OPTIONS].reverse());
deepStrictEqual(
  reordered.map((option) => option.id),
  SOURCE_TYPE_OPTIONS.map((option) => option.id),
);
deepStrictEqual(
  reordered.map((option) => option.label),
  [
    "Report by locals",
    "Local news citation",
    "International court finding",
    "UN body",
    "Human-rights organization",
    "Other journalism",
    "Primary document",
    "Other source",
  ],
);
strictEqual(reordered[0].id, "local_report");
strictEqual(reordered[1].id, "local_news");

console.log(
  "Submission form checks passed: validation, normalization, request shape, source ordering, and FastAPI error mapping.",
);
