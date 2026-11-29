export function ErrorText({ error }: { error: unknown }) {
  return error ? <p className="error" role="alert">{(error as Error).message}</p> : null;
}
