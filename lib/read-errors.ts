export const READ_ERRORS = [
  "rate-limited",
  "not-configured",
  "too-large",
  "unsupported-file",
  "scanned-pdf",
  "model-unavailable",
  "incomplete",
  "refused",
  "bad-answer",
  "rejected",
  "bad-request",
  "upload-failed",
] as const;
export type ReadError = (typeof READ_ERRORS)[number];

export interface ApiErrorFacts {
  status: number | undefined;
  code: string | null | undefined;
  message: string;
}

const FILE_PROBLEM = /unsupported image|image format|invalid image|badly formatted|corrupt|could not (?:process|decode)|unsupported file|invalid_file|invalid_image/i;
const SIZE_PROBLEM = /too large|exceeds the (?:maximum|limit)|maximum (?:size|file size)|payload too large/i;

/** Names what went wrong from what the API said, so the person sees the true reason and not a guess. */
export function classifyApiError(facts: ApiErrorFacts): ReadError {
  const text = `${facts.code ?? ""} ${facts.message}`;
  switch (facts.status) {
    case 401:
    case 403:
    case 404:
      return "not-configured";
    case 413:
      return "too-large";
    case 429:
      return facts.code === "insufficient_quota" ? "not-configured" : "rate-limited";
    case 400:
    case 422:
      if (SIZE_PROBLEM.test(text)) return "too-large";
      if (FILE_PROBLEM.test(text)) return "unsupported-file";
      return "rejected";
    default:
      return "model-unavailable";
  }
}
