import { beforeEach, describe, expect, it } from "vitest";
import { readBrowserStorage, writeBrowserStorage } from "./browser-storage";

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === "string");

describe("browser storage", () => {
  const values = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => Array.from(values.keys())[index] ?? null,
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, String(value)),
  };

  beforeEach(() => {
    Object.defineProperty(window, "localStorage", { configurable: true, value: storage });
    storage.clear();
  });

  it("restores a saved form draft", () => {
    writeBrowserStorage("draft", ["coffee", "250"]);

    expect(readBrowserStorage("draft", isStringArray)).toEqual(["coffee", "250"]);
  });

  it("rejects malformed saved data instead of treating it as a valid draft", () => {
    window.localStorage.setItem("draft", JSON.stringify({ label: "coffee" }));

    expect(() => readBrowserStorage("draft", isStringArray)).toThrow(
      'Saved browser data "draft" has an invalid format.',
    );
  });
});
