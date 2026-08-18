const LOCAL_API_BASE_URL = "http://localhost:4000/api/v1";

function isLoopbackHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function normalizeConfiguredUrl(value: string) {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must be a valid absolute URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("NEXT_PUBLIC_API_BASE_URL must use http or https.");
  }

  return value.replace(/\/$/, "");
}

export function resolveApiBaseUrl(configuredValue = process.env.NEXT_PUBLIC_API_BASE_URL?.trim()) {
  if (configuredValue) return normalizeConfiguredUrl(configuredValue);

  if (typeof window !== "undefined" && !isLoopbackHost(window.location.hostname)) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is required outside local development.");
  }

  return LOCAL_API_BASE_URL;
}
