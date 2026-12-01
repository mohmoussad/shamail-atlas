export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class DataCorruptionError extends Error {
  readonly filePath: string;
  readonly details?: unknown;

  constructor(filePath: string, message: string, details?: unknown) {
    super(message);
    this.name = "DataCorruptionError";
    this.filePath = filePath;
    this.details = details;
  }
}

export class NotFoundError extends ApiError {
  constructor(message: string) {
    super(404, "NOT_FOUND", message);
  }
}

export class ConflictError extends ApiError {
  constructor(code: string, message: string, details?: unknown) {
    super(409, code, message, details);
  }
}

export class ValidationError extends ApiError {
  constructor(message: string, details?: unknown, code = "VALIDATION_ERROR") {
    super(400, code, message, details);
  }
}
