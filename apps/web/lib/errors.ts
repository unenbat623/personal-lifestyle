import { ApiError } from "@/lib/api";

export const ERROR_EVENT = "lifeos:error";

/** Shows a failed request in the app shell. Pass it to .catch(). */
export function showError(err: unknown) {
  const message =
    err instanceof ApiError ? err.message : "Сервертэй холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоно уу.";
  window.dispatchEvent(new CustomEvent(ERROR_EVENT, { detail: message }));
}

/** Waits for a save. A failure is shown, `undo` runs, and the answer is undefined. */
export async function saved<T>(request: Promise<T>, undo?: () => void): Promise<{ value: T } | undefined> {
  try {
    return { value: await request };
  } catch (err) {
    showError(err);
    undo?.();
  }
}
