import type {
  CreateEventRequest,
  EventDetail,
  EventListResponse,
  FilterState,
  MetadataResponse,
} from "@/types/events";

export type ValidationIssue = {
  loc: (string | number)[];
  msg: string;
  type: string;
  input?: unknown;
  ctx?: Record<string, unknown>;
  url?: string;
};

export class ApiError extends Error {
  readonly status: number;
  readonly issues: ValidationIssue[];
  readonly detail?: unknown;

  constructor(
    message: string,
    status: number,
    issues: ValidationIssue[] = [],
    detail?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
    this.detail = detail;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidationIssue(value: unknown): value is ValidationIssue {
  return (
    isRecord(value) &&
    Array.isArray(value.loc) &&
    typeof value.msg === "string" &&
    typeof value.type === "string"
  );
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;

  try {
    const headers = new Headers(init?.headers);
    headers.set("Accept", "application/json");
    response = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError(
      "Unable to reach the local API. Check that the backend is running.",
      0,
    );
  }

  const body: unknown = await response.json().catch(() => null);
  const detail = isRecord(body) ? body.detail : undefined;

  if (!response.ok) {
    const issues = Array.isArray(detail)
      ? detail.filter(isValidationIssue)
      : [];
    const message =
      typeof detail === "string"
        ? detail
        : issues.length > 0
          ? "The request contains invalid fields."
          : `Request failed with HTTP status ${response.status}.`;

    throw new ApiError(message, response.status, issues, detail);
  }

  if (body === null) {
    throw new ApiError(
      "The API returned an empty or invalid JSON response.",
      response.status,
    );
  }

  return body as T;
}

export function getMetadata(): Promise<MetadataResponse> {
  return request<MetadataResponse>("/api/metadata");
}

export function getEvents(filters: FilterState): Promise<EventListResponse> {
  const params = new URLSearchParams();

  for (const categoryId of filters.categoryIds) {
    params.append("category", categoryId);
  }

  if (filters.countryCode) {
    params.set("country", filters.countryCode);
  }

  const query = filters.query.trim();
  if (query) {
    params.set("q", query);
  }

  const search = params.toString();
  return request<EventListResponse>(
    `/api/events${search ? `?${search}` : ""}`,
  );
}

export function getEvent(id: string): Promise<EventDetail> {
  return request<EventDetail>(`/api/events/${encodeURIComponent(id)}`);
}

export function createEvent(input: CreateEventRequest): Promise<EventDetail> {
  return request<EventDetail>("/api/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
