export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function asHttpError(error: unknown): HttpError {
  return error instanceof HttpError
    ? error
    : new HttpError(500, 'internal_error', 'Internal server error.');
}

export function commitUnknown(): HttpError {
  return new HttpError(503, 'commit_unknown',
    'Mutation outcome is unknown. Retry with the original operation ID (if supplied), method, target and payload.');
}
