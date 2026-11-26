export function readBrowserStorage<T>(
  key: string,
  isValid: (value: unknown) => value is T,
): T | undefined {
  const raw = window.localStorage.getItem(key);
  if (raw === null) return undefined;

  const value: unknown = JSON.parse(raw);
  if (!isValid(value)) {
    throw new Error(`Saved browser data "${key}" has an invalid format.`);
  }

  return value;
}

export function writeBrowserStorage(key: string, value: unknown): void {
  window.localStorage.setItem(key, JSON.stringify(value));
}
