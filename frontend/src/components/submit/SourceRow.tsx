import { Trash2 } from "lucide-react";

import { FieldErrors } from "@/components/submit/FieldErrors";
import type {
  SourceFormState,
  SourceRowErrors,
} from "@/components/submit/reportForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SourceTypeOption } from "@/types/events";

type SourceRowProps = {
  source: SourceFormState;
  index: number;
  sourceTypes: readonly SourceTypeOption[];
  errors?: SourceRowErrors;
  disabled: boolean;
  canRemove: boolean;
  onChange: (patch: Partial<SourceFormState>) => void;
  onRemove: () => void;
};

export function SourceRow({
  source,
  index,
  sourceTypes,
  errors,
  disabled,
  canRemove,
  onChange,
  onRemove,
}: SourceRowProps) {
  const idPrefix = `source-${source.key}`;
  const fieldErrors = errors?.fields ?? {};
  const errorId = (field: string) => `${idPrefix}-${field}-error`;
  const describedBy = (field: string, hasError: boolean) =>
    hasError ? errorId(field) : undefined;

  return (
    <section
      className="min-w-0 rounded-lg border bg-background p-4 sm:p-5"
      aria-labelledby={`${idPrefix}-heading`}
      aria-describedby={
        errors?.general.length ? `${idPrefix}-general-error` : undefined
      }
    >
      <div className="mb-5 flex items-center justify-between gap-4">
        <h3 id={`${idPrefix}-heading`} className="px-1 text-base font-semibold">
          Source {index + 1}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive"
          onClick={onRemove}
          disabled={disabled || !canRemove}
          aria-label={`Remove source ${index + 1}`}
          title={canRemove ? "Remove this source" : "At least one source is required"}
        >
          <Trash2 aria-hidden="true" />
          Remove
        </Button>
      </div>

      <FieldErrors id={`${idPrefix}-general-error`} messages={errors?.general} />

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-type`}>
            Source type <span aria-hidden="true">*</span>
          </Label>
          <Select
            value={source.sourceType}
            onValueChange={(sourceType) => onChange({ sourceType })}
            disabled={disabled}
          >
            <SelectTrigger
              id={`${idPrefix}-type`}
              className="mt-2"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.source_type?.length)}
              aria-describedby={describedBy(
                "type",
                Boolean(fieldErrors.source_type?.length),
              )}
            >
              <SelectValue placeholder="Select a source type" />
            </SelectTrigger>
            <SelectContent>
              {sourceTypes.map((sourceType) => (
                <SelectItem key={sourceType.id} value={sourceType.id}>
                  {sourceType.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldErrors
            id={errorId("type")}
            messages={fieldErrors.source_type}
          />
        </div>

        <div>
          <Label htmlFor={`${idPrefix}-stance`}>
            Supports or disputes the account <span aria-hidden="true">*</span>
          </Label>
          <Select
            value={source.stance}
            onValueChange={(stance) =>
              onChange({ stance: stance as SourceFormState["stance"] })
            }
            disabled={disabled}
          >
            <SelectTrigger
              id={`${idPrefix}-stance`}
              className="mt-2"
              aria-required="true"
              aria-invalid={Boolean(fieldErrors.stance?.length)}
              aria-describedby={describedBy(
                "stance",
                Boolean(fieldErrors.stance?.length),
              )}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="supports">Supports the account</SelectItem>
              <SelectItem value="disputes">Disputes the account</SelectItem>
            </SelectContent>
          </Select>
          <FieldErrors id={errorId("stance")} messages={fieldErrors.stance} />
        </div>
      </div>

      <div className="mt-5">
        <Label htmlFor={`${idPrefix}-publisher`}>
          Source / publisher <span aria-hidden="true">*</span>
        </Label>
        <Input
          id={`${idPrefix}-publisher`}
          value={source.publisher}
          onChange={(event) => onChange({ publisher: event.target.value })}
          required
          autoComplete="off"
          aria-invalid={Boolean(fieldErrors.publisher?.length)}
          aria-describedby={describedBy(
            "publisher",
            Boolean(fieldErrors.publisher?.length),
          )}
          className="mt-2"
          placeholder="Person, community group, newsroom, or institution"
        />
        <FieldErrors
          id={errorId("publisher")}
          messages={fieldErrors.publisher}
        />
      </div>

      <div className="mt-5">
        <Label htmlFor={`${idPrefix}-title`}>
          Report or article title <span aria-hidden="true">*</span>
        </Label>
        <Input
          id={`${idPrefix}-title`}
          value={source.title}
          onChange={(event) => onChange({ title: event.target.value })}
          required
          autoComplete="off"
          aria-invalid={Boolean(fieldErrors.title?.length)}
          aria-describedby={describedBy(
            "title",
            Boolean(fieldErrors.title?.length),
          )}
          className="mt-2"
        />
        <FieldErrors id={errorId("title")} messages={fieldErrors.title} />
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${idPrefix}-url`}>Citation URL, optional</Label>
          <Input
            id={`${idPrefix}-url`}
            type="url"
            inputMode="url"
            value={source.url}
            onChange={(event) => onChange({ url: event.target.value })}
            aria-invalid={Boolean(fieldErrors.url?.length)}
            aria-describedby={describedBy(
              "url",
              Boolean(fieldErrors.url?.length),
            )}
            className="mt-2"
            placeholder="https://example.org/citation"
          />
          <FieldErrors id={errorId("url")} messages={fieldErrors.url} />
        </div>

        <div>
          <Label htmlFor={`${idPrefix}-publication-date`}>
            Publication date, optional
          </Label>
          <Input
            id={`${idPrefix}-publication-date`}
            type="date"
            value={source.publicationDate}
            onChange={(event) =>
              onChange({ publicationDate: event.target.value })
            }
            aria-invalid={Boolean(fieldErrors.publication_date?.length)}
            aria-describedby={describedBy(
              "publication-date",
              Boolean(fieldErrors.publication_date?.length),
            )}
            className="mt-2"
          />
          <FieldErrors
            id={errorId("publication-date")}
            messages={fieldErrors.publication_date}
          />
        </div>
      </div>

      <div className="mt-5">
        <Label htmlFor={`${idPrefix}-section`}>Section or page, optional</Label>
        <Input
          id={`${idPrefix}-section`}
          value={source.section}
          onChange={(event) => onChange({ section: event.target.value })}
          aria-invalid={Boolean(fieldErrors.section?.length)}
          aria-describedby={describedBy(
            "section",
            Boolean(fieldErrors.section?.length),
          )}
          className="mt-2"
          placeholder="For example, page 4 or the relevant section heading"
        />
        <FieldErrors id={errorId("section")} messages={fieldErrors.section} />
      </div>
    </section>
  );
}
