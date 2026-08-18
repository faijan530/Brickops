import { describe, expect, it } from "vitest";
import { resolveApiBaseUrl } from "./base-url";

describe("resolveApiBaseUrl", () => {
  it("normalizes a configured http(s) API URL", () => {
    expect(resolveApiBaseUrl("https://api.example.com/api/v1/")).toBe("https://api.example.com/api/v1");
  });

  it("rejects malformed or unsupported configured URLs", () => {
    expect(() => resolveApiBaseUrl("not-a-url")).toThrow(/valid absolute url/i);
    expect(() => resolveApiBaseUrl("ftp://api.example.com/api/v1")).toThrow(/http or https/i);
  });

  it("keeps localhost fallback only for local development contexts", () => {
    expect(resolveApiBaseUrl(undefined)).toBe("http://localhost:4000/api/v1");
  });
});
