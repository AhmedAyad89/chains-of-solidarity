import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CheckCircle2, Info, Loader2, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { ErrorPanel } from "@/components/feedback/ErrorPanel";
import { LoadingPanel } from "@/components/feedback/LoadingPanel";
import { FieldErrors } from "@/components/submit/FieldErrors";
import { SourceRow } from "@/components/submit/SourceRow";
import {
  TRUST_RATING_OPTIONS,
  createEmptySubmissionErrors,
  createInitialReportForm,
  createSourceRow,
  hasSubmissionErrors,
  mapServerValidationIssues,
  orderSourceTypes,
  toCreateEventRequest,
  validateReportForm,
  type ReportFormState,
  type SourceFormState,
} from "@/components/submit/reportForm";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, createEvent, getMetadata } from "@/lib/api";
import type { EventDetail, MetadataResponse } from "@/types/events";

function joinDescribedBy(...ids: Array<string | number | false | undefined>) {
  return ids.filter(Boolean).join(" ") || undefined;
}

function unknownErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "An unexpected error occurred. Please try again.";
}

export default function SubmitReportPage() {
  const [metadata, setMetadata] = useState<MetadataResponse | null>(null);
  const [metadataStatus, setMetadataStatus] = useState<
    "loading" | "ready" | "error"
  >("loading");
  const [metadataError, setMetadataError] = useState("");
  const [metadataAttempt, setMetadataAttempt] = useState(0);

  const [form, setForm] = useState<ReportFormState>(createInitialReportForm);
  const [errors, setErrors] = useState(createEmptySubmissionErrors);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdEvent, setCreatedEvent] = useState<EventDetail | null>(null);
  const [errorFocusVersion, setErrorFocusVersion] = useState(0);

  const submissionLock = useRef(false);
  const isMounted = useRef(true);
  const successHeadingRef = useRef<HTMLHeadingElement>(null);
  const pageHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setMetadataStatus("loading");
    setMetadataError("");

    getMetadata()
      .then((response) => {
        if (!active) {
          return;
        }
        setMetadata(response);
        setMetadataStatus("ready");
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        setMetadataError(unknownErrorMessage(error));
        setMetadataStatus("error");
      });

    return () => {
      active = false;
    };
  }, [metadataAttempt]);

  useEffect(() => {
    if (createdEvent) {
      successHeadingRef.current?.focus();
    }
  }, [createdEvent]);

  useEffect(() => {
    if (errorFocusVersion > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [errorFocusVersion]);

  const sourceTypes = useMemo(
    () => (metadata ? orderSourceTypes(metadata.source_types) : []),
    [metadata],
  );
  const hasErrors = hasSubmissionErrors(errors);

  function clearErrors() {
    setErrors(createEmptySubmissionErrors());
  }

  function updateField<K extends keyof ReportFormState>(
    field: K,
    value: ReportFormState[K],
  ) {
    clearErrors();
    setForm((current) => ({ ...current, [field]: value }));
  }

  function toggleCategory(categoryId: string, checked: boolean) {
    clearErrors();
    setForm((current) => ({
      ...current,
      categoryIds: checked
        ? [...current.categoryIds, categoryId]
        : current.categoryIds.filter((id) => id !== categoryId),
    }));
  }

  function updateSource(key: string, patch: Partial<SourceFormState>) {
    clearErrors();
    setForm((current) => ({
      ...current,
      sources: current.sources.map((source) =>
        source.key === key ? { ...source, ...patch } : source,
      ),
    }));
  }

  function removeSource(key: string) {
    clearErrors();
    setForm((current) => {
      if (current.sources.length <= 1) {
        return current;
      }
      return {
        ...current,
        sources: current.sources.filter((source) => source.key !== key),
      };
    });
  }

  function addSource() {
    clearErrors();
    setForm((current) => ({
      ...current,
      sources: [...current.sources, createSourceRow()],
    }));
  }

  function focusErrors() {
    setErrorFocusVersion((version) => version + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!metadata || submissionLock.current) {
      return;
    }

    const validationErrors = validateReportForm(form, metadata.countries);
    if (hasSubmissionErrors(validationErrors)) {
      setErrors(validationErrors);
      focusErrors();
      return;
    }

    const request = toCreateEventRequest(form, metadata.countries);
    submissionLock.current = true;
    setIsSubmitting(true);
    setErrors(createEmptySubmissionErrors());

    try {
      const created = await createEvent(request);
      if (isMounted.current) {
        setCreatedEvent(created);
      }
    } catch (error: unknown) {
      if (!isMounted.current) {
        return;
      }

      if (error instanceof ApiError) {
        const serverErrors = mapServerValidationIssues(
          error.issues,
          form.sources.length,
        );
        if (error.issues.length === 0) {
          serverErrors.global.push(error.message);
        }
        setErrors(serverErrors);
      } else {
        const unexpectedErrors = createEmptySubmissionErrors();
        unexpectedErrors.global.push(unknownErrorMessage(error));
        setErrors(unexpectedErrors);
      }
      focusErrors();
    } finally {
      submissionLock.current = false;
      if (isMounted.current) {
        setIsSubmitting(false);
      }
    }
  }

  function handleSubmitAnother() {
    setForm(createInitialReportForm());
    setErrors(createEmptySubmissionErrors());
    setCreatedEvent(null);
    setIsSubmitting(false);
    submissionLock.current = false;
    window.requestAnimationFrame(() => pageHeadingRef.current?.focus());
  }

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="page-shell page-section outline-none"
    >
      <div className="max-w-3xl">
        <p className="eyebrow">Contribute to the documented record</p>
        <h1
          ref={pageHeadingRef}
          tabIndex={-1}
          className="display-heading mt-3 text-balance text-4xl outline-none sm:text-5xl"
        >
          Submit an event report
        </h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">
          Reports must describe a documented event and include at least one
          source. Local reports and local news citations are welcome alongside
          institutional and primary sources.
        </p>
      </div>

      <aside
        aria-label="Immediate publication notice"
        className="mt-6 flex max-w-3xl gap-3 rounded-lg border border-primary/25 bg-secondary/60 p-4 text-sm leading-6"
      >
        <Info className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Publishes immediately.</strong> This
          unauthenticated local demo form is only for trusted local networks.
          Do not expose it to untrusted networks.
        </p>
      </aside>

      {metadataStatus === "loading" ? (
        <LoadingPanel
          className="mt-8"
          message="Loading countries, categories, and source types…"
        />
      ) : null}

      {metadataStatus === "error" ? (
        <ErrorPanel
          className="mt-8"
          title="Could not load form reference data"
          message={`${metadataError} Your entered report values have been kept.`}
          onRetry={() => setMetadataAttempt((attempt) => attempt + 1)}
          retryLabel="Retry loading metadata"
        />
      ) : null}

      {metadataStatus === "ready" && metadata && createdEvent ? (
        <section
          className="panel mt-8 max-w-3xl border-primary/40 bg-secondary/40"
          aria-labelledby="submission-success-title"
        >
          <CheckCircle2
            className="h-8 w-8 text-primary"
            aria-hidden="true"
          />
          <h2
            id="submission-success-title"
            ref={successHeadingRef}
            tabIndex={-1}
            className="display-heading mt-4 text-2xl outline-none"
          >
            Report published
          </h2>
          <p className="mt-3 leading-7 text-muted-foreground">
            <strong className="font-semibold text-foreground">
              {createdEvent.title}
            </strong>{" "}
            is now part of the documented record. Stay on this page to submit
            another report, or explicitly open the new event on the map.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              to={`/?event=${encodeURIComponent(createdEvent.id)}`}
              className={buttonVariants({ size: "lg" })}
            >
              View on map
            </Link>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleSubmitAnother}
            >
              Submit another event
            </Button>
          </div>
        </section>
      ) : null}

      {metadataStatus === "ready" && metadata && !createdEvent ? (
        <form
          className="mt-8 max-w-4xl"
          noValidate
          aria-busy={isSubmitting}
          onSubmit={handleSubmit}
        >
          <p className="mb-5 text-sm text-muted-foreground">
            Required fields are marked with <span aria-hidden="true">*</span>.
          </p>

          {hasErrors ? (
            <Alert
              ref={errorSummaryRef}
              tabIndex={-1}
              variant="destructive"
              className="error-panel mb-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <AlertTitle>The report could not be published</AlertTitle>
              <AlertDescription>
                <p>
                  Review the highlighted fields and any messages below. Your
                  entered values have been preserved.
                </p>
                {errors.global.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5">
                    {errors.global.map((message, index) => (
                      <li key={`${index}-${message}`}>{message}</li>
                    ))}
                  </ul>
                ) : null}
              </AlertDescription>
            </Alert>
          ) : null}

          <fieldset disabled={isSubmitting} className="min-w-0 space-y-6">
            <section className="panel" aria-labelledby="event-details-title">
              <h2 id="event-details-title" className="text-xl font-semibold">
                Event details
              </h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Describe the event factually and include the date or date range
                on which it occurred.
              </p>

              <div className="mt-6">
                <Label htmlFor="event-title">
                  Event title <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="event-title"
                  value={form.title}
                  onChange={(event) => updateField("title", event.target.value)}
                  required
                  autoComplete="off"
                  className="mt-2"
                  aria-invalid={Boolean(errors.event.title?.length)}
                  aria-describedby={joinDescribedBy(
                    errors.event.title?.length && "event-title-error",
                  )}
                />
                <FieldErrors id="event-title-error" messages={errors.event.title} />
              </div>

              <div className="mt-5">
                <Label htmlFor="event-summary">
                  Event summary <span aria-hidden="true">*</span>
                </Label>
                <Textarea
                  id="event-summary"
                  value={form.summary}
                  onChange={(event) =>
                    updateField("summary", event.target.value)
                  }
                  required
                  rows={6}
                  className="mt-2"
                  aria-invalid={Boolean(errors.event.summary?.length)}
                  aria-describedby={joinDescribedBy(
                    errors.event.summary?.length && "event-summary-error",
                  )}
                />
                <FieldErrors
                  id="event-summary-error"
                  messages={errors.event.summary}
                />
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="occurred-start">
                    Event start date <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="occurred-start"
                    type="date"
                    value={form.occurredStart}
                    onChange={(event) =>
                      updateField("occurredStart", event.target.value)
                    }
                    required
                    className="mt-2"
                    aria-invalid={Boolean(errors.event.occurred_start?.length)}
                    aria-describedby={joinDescribedBy(
                      errors.event.occurred_start?.length &&
                        "occurred-start-error",
                    )}
                  />
                  <FieldErrors
                    id="occurred-start-error"
                    messages={errors.event.occurred_start}
                  />
                </div>
                <div>
                  <Label htmlFor="occurred-end">Event end date, optional</Label>
                  <Input
                    id="occurred-end"
                    type="date"
                    value={form.occurredEnd}
                    onChange={(event) =>
                      updateField("occurredEnd", event.target.value)
                    }
                    className="mt-2"
                    aria-invalid={Boolean(errors.event.occurred_end?.length)}
                    aria-describedby={joinDescribedBy(
                      errors.event.occurred_end?.length && "occurred-end-error",
                    )}
                  />
                  <FieldErrors
                    id="occurred-end-error"
                    messages={errors.event.occurred_end}
                  />
                </div>
              </div>
            </section>

            <section className="panel" aria-labelledby="location-title">
              <h2 id="location-title" className="text-xl font-semibold">
                Location
              </h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="country">
                    Country <span aria-hidden="true">*</span>
                  </Label>
                  <Select
                    value={form.countryCode}
                    onValueChange={(countryCode) =>
                      updateField("countryCode", countryCode)
                    }
                    disabled={isSubmitting}
                  >
                    <SelectTrigger
                      id="country"
                      className="mt-2"
                      aria-required="true"
                      aria-invalid={Boolean(errors.event.country_code?.length)}
                      aria-describedby={joinDescribedBy(
                        errors.event.country_code?.length && "country-error",
                      )}
                    >
                      <SelectValue placeholder="Select a country" />
                    </SelectTrigger>
                    <SelectContent>
                      {metadata.countries.map((country) => (
                        <SelectItem key={country.code} value={country.code}>
                          {country.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldErrors
                    id="country-error"
                    messages={errors.event.country_code}
                  />
                </div>

                <div>
                  <Label htmlFor="locality">
                    Locality <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="locality"
                    value={form.locality}
                    onChange={(event) =>
                      updateField("locality", event.target.value)
                    }
                    required
                    autoComplete="off"
                    className="mt-2"
                    aria-invalid={Boolean(errors.event.locality?.length)}
                    aria-describedby={joinDescribedBy(
                      errors.event.locality?.length && "locality-error",
                    )}
                  />
                  <FieldErrors
                    id="locality-error"
                    messages={errors.event.locality}
                  />
                </div>
              </div>

              <div className="mt-5">
                <Label htmlFor="region">Region, optional</Label>
                <Input
                  id="region"
                  value={form.region}
                  onChange={(event) => updateField("region", event.target.value)}
                  autoComplete="off"
                  className="mt-2"
                  aria-invalid={Boolean(errors.event.region?.length)}
                  aria-describedby={joinDescribedBy(
                    errors.event.region?.length && "region-error",
                  )}
                />
                <FieldErrors id="region-error" messages={errors.event.region} />
              </div>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <Label htmlFor="latitude">
                    Latitude <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="latitude"
                    type="number"
                    step="any"
                    min={-90}
                    max={90}
                    inputMode="decimal"
                    value={form.latitude}
                    onChange={(event) =>
                      updateField("latitude", event.target.value)
                    }
                    required
                    className="mt-2"
                    placeholder="31.9"
                    aria-invalid={Boolean(errors.event.latitude?.length)}
                    aria-describedby={joinDescribedBy(
                      "latitude-hint",
                      errors.event.latitude?.length && "latitude-error",
                    )}
                  />
                  <p id="latitude-hint" className="mt-2 text-xs text-muted-foreground">
                    Decimal degrees, from -90 to 90.
                  </p>
                  <FieldErrors
                    id="latitude-error"
                    messages={errors.event.latitude}
                  />
                </div>
                <div>
                  <Label htmlFor="longitude">
                    Longitude <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="longitude"
                    type="number"
                    step="any"
                    min={-180}
                    max={180}
                    inputMode="decimal"
                    value={form.longitude}
                    onChange={(event) =>
                      updateField("longitude", event.target.value)
                    }
                    required
                    className="mt-2"
                    placeholder="35.2"
                    aria-invalid={Boolean(errors.event.longitude?.length)}
                    aria-describedby={joinDescribedBy(
                      "longitude-hint",
                      errors.event.longitude?.length && "longitude-error",
                    )}
                  />
                  <p
                    id="longitude-hint"
                    className="mt-2 text-xs text-muted-foreground"
                  >
                    Decimal degrees, from -180 to 180.
                  </p>
                  <FieldErrors
                    id="longitude-error"
                    messages={errors.event.longitude}
                  />
                </div>
              </div>
            </section>

            <section className="panel" aria-labelledby="categories-title">
              <fieldset
                className="min-w-0"
                aria-invalid={Boolean(errors.event.category_ids?.length)}
                aria-describedby={joinDescribedBy(
                  "categories-hint",
                  errors.event.category_ids?.length && "categories-error",
                )}
              >
                <legend id="categories-title" className="text-xl font-semibold">
                  Categories (required)
                </legend>
                <p
                  id="categories-hint"
                  className="mt-2 text-sm leading-6 text-muted-foreground"
                >
                  Select every documented category that applies.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {metadata.categories.map((category) => {
                    const checkboxId = `category-${category.id}`;
                    return (
                      <div
                        key={category.id}
                        className="flex items-center gap-3 rounded-md border bg-background p-3"
                      >
                        <Checkbox
                          id={checkboxId}
                          checked={form.categoryIds.includes(category.id)}
                          onCheckedChange={(checked) =>
                            toggleCategory(category.id, checked === true)
                          }
                          disabled={isSubmitting}
                        />
                        <Label htmlFor={checkboxId} className="cursor-pointer leading-5">
                          {category.label}
                        </Label>
                      </div>
                    );
                  })}
                </div>
                <FieldErrors
                  id="categories-error"
                  messages={errors.event.category_ids}
                />
              </fieldset>
            </section>

            <section className="panel" aria-labelledby="sources-title">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 id="sources-title" className="text-xl font-semibold">
                    Sources
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    Add at least one source. A public URL is optional, so an
                    unpublished report by locals can still be cited with its
                    source name and title.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  onClick={addSource}
                >
                  <Plus aria-hidden="true" />
                  Add source
                </Button>
              </div>

              <div className="mt-6 space-y-5">
                {form.sources.map((source, index) => (
                  <SourceRow
                    key={source.key}
                    source={source}
                    index={index}
                    sourceTypes={sourceTypes}
                    errors={errors.sources[index]}
                    disabled={isSubmitting}
                    canRemove={form.sources.length > 1}
                    onChange={(patch) => updateSource(source.key, patch)}
                    onRemove={() => removeSource(source.key)}
                  />
                ))}
              </div>
            </section>

            <section className="panel" aria-labelledby="trust-title">
              <fieldset
                className="min-w-0"
                aria-invalid={Boolean(errors.event.trust_rating?.length)}
                aria-describedby={joinDescribedBy(
                  "trust-hint",
                  errors.event.trust_rating?.length && "trust-rating-error",
                )}
              >
                <legend id="trust-title" className="text-xl font-semibold">
                  Trust rating (required)
                </legend>
                <p
                  id="trust-hint"
                  className="mt-2 text-sm leading-6 text-muted-foreground"
                >
                  Ratings are earned by methodology, not by source type alone.
                </p>
                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {TRUST_RATING_OPTIONS.map((rating) => {
                    const radioId = `trust-${rating.id}`;
                    return (
                      <div
                        key={rating.id}
                        className="rounded-md border bg-background p-4 has-[:checked]:border-primary has-[:checked]:bg-secondary/50"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            id={radioId}
                            type="radio"
                            name="trust-rating"
                            value={rating.id}
                            checked={form.trustRating === rating.id}
                            onChange={() => updateField("trustRating", rating.id)}
                            required
                            className="h-4 w-4 shrink-0 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                          />
                          <Label htmlFor={radioId} className="cursor-pointer">
                            {rating.label}
                          </Label>
                        </div>
                        <p className="mt-2 pl-7 text-sm leading-6 text-muted-foreground">
                          {rating.definition}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <FieldErrors
                  id="trust-rating-error"
                  messages={errors.event.trust_rating}
                />
              </fieldset>

              <div className="mt-6">
                <Label htmlFor="trust-rationale">
                  Evidence rationale <span aria-hidden="true">*</span>
                </Label>
                <Textarea
                  id="trust-rationale"
                  value={form.trustRationale}
                  onChange={(event) =>
                    updateField("trustRationale", event.target.value)
                  }
                  required
                  rows={5}
                  className="mt-2"
                  aria-invalid={Boolean(errors.event.trust_rationale?.length)}
                  aria-describedby={joinDescribedBy(
                    "trust-rationale-hint",
                    errors.event.trust_rationale?.length &&
                      "trust-rationale-error",
                  )}
                />
                <p
                  id="trust-rationale-hint"
                  className="mt-2 text-sm leading-6 text-muted-foreground"
                >
                  Explain how the attached sources support this rating, including
                  source independence, consistency, or conflicting accounts.
                </p>
                <FieldErrors
                  id="trust-rationale-error"
                  messages={errors.event.trust_rationale}
                />
              </div>
            </section>

            <div className="rounded-lg border bg-muted/60 p-5">
              <p className="text-sm leading-6 text-muted-foreground">
                Submitting publishes this report immediately on the local map.
                Confirm the source citations and evidence rationale before
                continuing.
              </p>
              <Button
                type="submit"
                size="lg"
                className="mt-4 w-full sm:w-auto"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                {isSubmitting ? "Publishing…" : "Publish event report"}
              </Button>
            </div>
          </fieldset>
        </form>
      ) : null}
    </main>
  );
}
