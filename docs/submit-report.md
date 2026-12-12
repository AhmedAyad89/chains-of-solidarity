# Submit report page

Step 2D implements the controlled `/submit` route. The page uses the frozen shared `CreateEventRequest`, `MetadataResponse`, and `EventDetail` types and calls the shared `getMetadata()` and `createEvent()` functions without changing their signatures. No form framework or new dependency was added.

## Files

- `frontend/src/pages/SubmitReportPage.tsx`: route state, metadata lifecycle, controlled form sections, submission, and success confirmation.
- `frontend/src/components/submit/reportForm.ts`: form-state contracts, frozen source/trust options, validation, request construction, and FastAPI issue mapping.
- `frontend/src/components/submit/SourceRow.tsx`: controlled dynamic source row with the frozen labels.
- `frontend/src/components/submit/FieldErrors.tsx`: inline accessible error text.
- `frontend/src/components/submit/reportForm.test.ts`: dependency-free behavioral checks for the pure submission logic. Its records are explicitly synthetic and are never sent to an API or database.

The page `<main>` has `tabIndex={-1}` so the existing skip link can move focus to it.

## State and metadata behavior

`ReportFormState` lives in `SubmitReportPage`, above all loading, error, form, and confirmation render branches. Text and coordinate inputs are controlled strings; categories are a string array; the trust rating is a controlled `TrustRating | ""`; and source rows contain a local React `key` that is never included in the request. The initial source is a supporting `local_report` row. Add/remove operations preserve the other rows, and the final row cannot be removed.

Metadata is fetched on mount and whenever the retry attempt changes. The page has distinct loading, error, and ready states. Effects use an active-request guard so an obsolete response cannot overwrite a newer attempt. Retrying changes only the metadata request state: it does **not** recreate or reset the report form. The error panel explicitly tells the user that entered values have been kept.

Countries and categories come from metadata. Source types also come from metadata but are reordered against the frozen contract, with frozen labels and this order:

1. Report by locals
2. Local news citation
3. International court finding
4. UN body
5. Human-rights organization
6. Other journalism
7. Primary document
8. Other source

The immediate-publish/trusted-local-network notice remains visible during metadata loading, metadata failure, editing, and success.

## Client validation

Submitting runs `validateReportForm` before any API request. The form uses `noValidate` so the same messages and preserved-state behavior apply consistently. Checks include:

- Required event title, summary, start date, country, locality, latitude, longitude, at least one category, trust rating, evidence rationale, and at least one source.
- Required source/publisher and report/article title for every source.
- Real ISO `YYYY-MM-DD` dates, including optional publication/end dates when supplied; the event end cannot precede its start.
- Finite numeric coordinates, with latitude limited to `-90..90` and longitude to `-180..180`.
- Supplied citation URLs must be parseable HTTP or HTTPS URLs with a hostname and no whitespace. Blank URLs remain valid for unpublished local reports.
- `Verified` additionally requires at least two supporting source rows; the backend still enforces distinct-source and all other structural rules.

Errors appear beside their fields and in a focused error summary. Any edit clears the previous validation set, which also prevents server row-index errors from becoming attached to the wrong row after source removal. Values are not cleared.

## Exact request mapping

`toCreateEventRequest` constructs `CreateEventRequest` directly. It trims required text, finds the canonical country name from the selected country code, converts coordinates with `Number`, copies category IDs, and maps fields as follows:

| Controlled form value | Request value |
| --- | --- |
| `title`, `summary`, `locality`, `trustRationale` | Trimmed `title`, `summary`, `locality`, `trust_rationale` |
| `occurredStart` | `occurred_start` |
| Blank/nonblank `occurredEnd` | `occurred_end: null` / trimmed ISO date |
| Selected `countryCode` | Canonical `country_code` and metadata-derived `country_name` |
| Blank/nonblank `region` | `region: null` / trimmed text |
| `latitude`, `longitude` strings | Finite numbers |
| `categoryIds` | `category_ids` |
| `trustRating` | `trust_rating` |
| Source `publisher`, `title` | Trimmed source `publisher`, `title` |
| Source `sourceType` | `source_type` |
| Source `stance` | `stance` (`supports` or `disputes`) |
| Blank/nonblank source `url` | `url: null` / trimmed URL |
| Blank/nonblank source `publicationDate` | `publication_date: null` / trimmed ISO date |
| Blank/nonblank source `section` | `section: null` / trimmed text |

The local source-row `key` is not serialized. All optional blank values are explicitly normalized to `null`, as accepted by the shared request type.

## Pending and server-error behavior

A synchronous ref lock is set before awaiting `createEvent`, closing the gap before React applies pending state. The pending state also disables the submit button and the form fieldset and changes the button label to `Publishing…`; this prevents duplicate submissions. A mounted-component guard avoids setting page state after the route unmounts.

FastAPI issues are mapped without resetting the form:

- `body.<event-field>` maps to the corresponding event field.
- `body.sources.<index>.<field>` maps to that exact source row and field.
- `body.sources.<index>` maps to the row's general errors.
- A deeper source issue maps to the row's general errors with its nested path retained.
- Root model errors (for example, duplicate-source or Verified structural errors), unknown top-level paths, and out-of-range source indexes remain in the global error list with useful location text.
- An `ApiError` without validation issues, including a network failure, is shown globally using its shared-client message.

The form values remain intact after every failure. Errors are announced by the focused summary and repeated at the relevant control where a mapping exists.

## Success flow

A successful `createEvent` response is stored as `EventDetail`; there is no automatic navigation, map movement, or camera call. The confirmation replaces only the form and focuses its `Report published` heading.

- **View on map** is an ordinary React Router link to `/?event=<encoded-new-id>`. Homepage detail loading and any subsequent camera focus happen only after this explicit activation.
- **Submit another event** creates a fresh controlled form, clears errors and the confirmation, retains the already loaded metadata, and returns focus to the page heading.

## Verification performed

No development server was used to submit an event, and **no test record was written to `backend/chains.db` or any other persistent database**. Final browser/API integration remains the Step 4 integration owner's work.

### Focused pure-logic checks

From `frontend/`, the existing Vite-transitive `esbuild` binary bundled the test module without installing anything:

```sh
./node_modules/.bin/esbuild src/components/submit/reportForm.test.ts --bundle --platform=node --format=esm --alias:@=./src --outfile=/private/var/folders/p_/3klf6mq95jnf__mdxwxgm1880000gn/T/opencode/submit-report-form-checks.mjs
node /private/var/folders/p_/3klf6mq95jnf__mdxwxgm1880000gn/T/opencode/submit-report-form-checks.mjs
```

Result:

```text
Submission form checks passed: validation, normalization, request shape, source ordering, and FastAPI error mapping.
```

The assertions cover valid/invalid required state, null normalization and trimming, the exact nested request object, finite and ranged coordinates, invalid calendar dates and date order, rejected URL schemes and whitespace, Verified with only one supporting source, all frozen source labels in local-first order, top-level field errors, nested source field and row errors, root errors, unknown nested paths, and out-of-range source indexes.

### Production build

Executed from `frontend/`:

```sh
npm run build
```

Final result: TypeScript project checking and Vite 6.4.6 production build passed, with 1,674 modules transformed. No shared frontend, package, backend, map, drawer, homepage, router, or root-plan files were edited by this workstream.
