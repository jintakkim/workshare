export type ErrorCode = "INVALID_INPUT" | "NOT_FOUND" | "DUPLICATE" | "DEADLINE_PASSED" | "NOT_ALLOWED" | "CONFLICT";

// Spring answers every failed API call as RFC 9457 problem+json; business errors add their ErrorCode.
export interface ProblemDetail {
  status?: number;
  title?: string;
  detail?: string;
  code?: ErrorCode;
}

const FALLBACK_MESSAGE = "요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.";
const SESSION_EXPIRED_MESSAGE = "다시 로그인해 주세요.";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | undefined;

  constructor(status: number, problem: ProblemDetail | undefined) {
    super(problem?.detail ?? (status === 401 ? SESSION_EXPIRED_MESSAGE : FALLBACK_MESSAGE));
    this.name = "ApiError";
    this.status = status;
    this.code = problem?.code;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

function isProblemDetail(value: unknown): value is ProblemDetail {
  return typeof value === "object" && value !== null;
}

export function toApiError(response: Response, body: unknown): ApiError {
  return new ApiError(response.status, isProblemDetail(body) ? body : undefined);
}

export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGE;
}
