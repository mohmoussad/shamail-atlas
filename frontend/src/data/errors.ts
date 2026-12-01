import type { ValidationIssue } from "@shamail/shared";

/**
 * Transport-neutral error used by both providers. ErrorAlert reads codes and
 * validation details from this type without importing the API client.
 */
export class DataRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    message: string,
    status = 0,
    code = "REQUEST_FAILED",
    details?: unknown,
  ) {
    super(message);
    this.name = "DataRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof DataRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function getErrorIssues(error: unknown): ValidationIssue[] {
  if (!(error instanceof DataRequestError)) return [];
  if (!Array.isArray(error.details)) return [];
  return error.details.filter(
    (issue): issue is ValidationIssue =>
      typeof issue === "object" &&
      issue !== null &&
      "message" in issue &&
      typeof (issue as ValidationIssue).message === "string",
  );
}
