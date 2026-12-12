import { useRef } from "react";
import { ExternalLink } from "lucide-react";

import { ErrorPanel } from "@/components/feedback/ErrorPanel";
import { LoadingPanel } from "@/components/feedback/LoadingPanel";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type {
  EventDetail,
  EventSource,
  TrustRating,
} from "@/types/events";

export type EventDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: EventDetail | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
};

export const TRUST_RATING_DEFINITIONS: Record<TrustRating, string> = {
  verified: "Two independent credible sources.",
  corroborated: "One institutional source or consistent primary accounts.",
  reported: "A single source, visibly flagged.",
  disputed: "Conflicting accounts.",
};

const TRUST_RATING_LABELS: Record<TrustRating, string> = {
  verified: "Verified",
  corroborated: "Corroborated",
  reported: "Reported",
  disputed: "Disputed",
};

const SOURCE_TYPE_LABELS: Record<string, string> = {
  local_report: "Report by locals",
  local_news: "Local news citation",
  international_court: "International court finding",
  un_body: "UN body",
  human_rights_org: "Human-rights organization",
  journalism: "Other journalism",
  primary_document: "Primary document",
  other: "Other source",
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});

const timestampFormatter = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

function formatDate(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

function formatTimestamp(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : timestampFormatter.format(date);
}

function EventDates({
  occurredStart,
  occurredEnd,
}: {
  occurredStart: string;
  occurredEnd: string | null;
}) {
  if (occurredEnd === null || occurredEnd === occurredStart) {
    return <time dateTime={occurredStart}>{formatDate(occurredStart)}</time>;
  }

  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <time dateTime={occurredStart}>{formatDate(occurredStart)}</time>
      <span aria-hidden="true">–</span>
      <span className="sr-only">to</span>
      <time dateTime={occurredEnd}>{formatDate(occurredEnd)}</time>
    </span>
  );
}

function SourceCitation({ source }: { source: EventSource }) {
  const sourceType =
    source.source_type === "other"
      ? null
      : (SOURCE_TYPE_LABELS[source.source_type] ??
        source.source_type.replace(/_/g, " "));
  const citation = [source.publisher, source.title].filter(Boolean).join(", ");

  return (
    <li className="rounded-lg border bg-background p-4">
      {sourceType || source.stance === "disputes" ? (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {sourceType ? <Badge variant="outline">{sourceType}</Badge> : null}
          {source.stance === "disputes" ? (
            <span className="text-xs font-medium text-muted-foreground">
              Disputes the account
            </span>
          ) : null}
        </div>
      ) : null}

      {citation ? (
        <p className="break-words text-sm leading-6">{citation}</p>
      ) : null}

      {source.publication_date || source.section ? (
        <p className="mt-1 text-sm text-muted-foreground">
          {[
            source.publication_date ? formatDate(source.publication_date) : null,
            source.section,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      <div className="mt-2">
        {source.url ? (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1.5 break-all rounded-sm text-sm font-semibold text-primary underline underline-offset-4 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
          >
            {citation ? "Open source" : source.url}
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : (
          <p className="text-sm font-medium text-muted-foreground">
            No public link
          </p>
        )}
      </div>
    </li>
  );
}

function EventDetailContent({ event }: { event: EventDetail }) {
  const location = [event.locality, event.region, event.country_name]
    .filter((part): part is string => Boolean(part))
    .join(", ");

  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Date
          </dt>
          <dd className="mt-1 text-sm leading-6">
            <EventDates
              occurredStart={event.occurred_start}
              occurredEnd={event.occurred_end}
            />
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Location
          </dt>
          <dd className="mt-1 text-sm leading-6">{location}</dd>
        </div>
      </dl>

      <section>
        <h3 className="text-sm font-semibold">Categories</h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {event.categories.map((category) => (
            <li key={category.id}>
              <Badge variant="secondary" title={category.description}>
                {category.label}
              </Badge>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="text-sm font-semibold">Summary</h3>
        <p className="mt-2 whitespace-pre-line break-words text-sm leading-6">
          {event.summary}
        </p>
      </section>

      <section className="rounded-lg border bg-muted/50 p-4">
        <h3 className="text-sm font-semibold">Trust rating</h3>
        <div className="mt-2">
          <Badge variant="outline">
            {TRUST_RATING_LABELS[event.trust_rating]}
          </Badge>
        </div>
        <p className="mt-2 text-sm leading-6">
          {TRUST_RATING_DEFINITIONS[event.trust_rating]}
        </p>
        {event.trust_rationale ? (
          <>
            <h4 className="mt-4 text-sm font-semibold">Evidence rationale</h4>
            <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-muted-foreground">
              {event.trust_rationale}
            </p>
          </>
        ) : null}
      </section>

      <section>
        <h3 className="text-sm font-semibold">Sources</h3>
        {event.sources.length > 0 ? (
          <ul className="mt-3 space-y-3">
            {event.sources.map((source) => (
              <SourceCitation key={source.id} source={source} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">
            No sources attached yet. Treat this report as unconfirmed.
          </p>
        )}
      </section>

      {event.corrections.length > 0 ? (
        <section>
          <h3 className="text-sm font-semibold">Corrections</h3>
          <ol className="mt-3 space-y-3">
            {event.corrections.map((correction) => (
              <li
                key={correction.id}
                className="rounded-lg border-l-2 border-primary bg-muted/50 p-4"
              >
                <p className="whitespace-pre-line break-words text-sm leading-6">
                  {correction.description}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Logged{" "}
                  <time dateTime={correction.created_at}>
                    {formatTimestamp(correction.created_at)}
                  </time>
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

export function EventDrawer({
  open,
  onOpenChange,
  event: eventProp,
  loading: loadingProp,
  error: errorProp,
  onRetry,
}: EventDrawerProps) {
  // Keep the last open-state content while the sheet animates closed, so it
  // doesn't flash "Event unavailable" once the selection is cleared.
  const lastOpenProps = useRef({
    event: eventProp,
    loading: loadingProp,
    error: errorProp,
  });
  if (open) {
    lastOpenProps.current = {
      event: eventProp,
      loading: loadingProp,
      error: errorProp,
    };
  }
  const { event, loading, error } = lastOpenProps.current;

  const hasPopulatedEvent = !loading && error === null && event !== null;

  let content;
  if (loading) {
    content = <LoadingPanel message="Loading event details…" />;
  } else if (error !== null) {
    content = (
      <ErrorPanel
        title="Could not load event"
        message={error}
        onRetry={onRetry}
      />
    );
  } else if (event !== null) {
    content = <EventDetailContent event={event} />;
  } else {
    content = (
      <ErrorPanel
        title="Event unavailable"
        message="No event details are available."
        onRetry={onRetry}
      />
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <SheetHeader className="shrink-0 border-b p-6 pr-14 text-left">
          <SheetTitle className="display-heading break-words text-2xl leading-tight">
            {hasPopulatedEvent ? event.title : "Event details"}
          </SheetTitle>
          <SheetDescription>
            Documented event details, evidence, and source citations.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">{content}</div>
      </SheetContent>
    </Sheet>
  );
}
