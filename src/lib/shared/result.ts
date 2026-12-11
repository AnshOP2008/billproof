/** A value or a readable reason it could not be produced. Used instead of throwing at edges. */
export type Result<T> = { readonly ok: true; readonly value: T } | Failure;

export interface Failure {
  readonly ok: false;
  readonly error: string;
}

export function success<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function failure(error: string): Failure {
  return { ok: false, error };
}
