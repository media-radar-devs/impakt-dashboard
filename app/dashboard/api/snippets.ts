// Pure helpers for the API playground: URL building and copy-paste code examples.
// Snippets never contain a real key or the real backend URL: they use the literal
// placeholders TU_CLAVE and <URL_BASE>.

import type { Endpoint } from "./endpoints";

export type Snippets = { curl: string; javascript: string; python: string };

// datetime-local yields local time without zone; the backend reads zoneless values as UTC,
// so convert to an explicit UTC ISO string.
function toQueryValue(type: string, value: string): string {
  if (type !== "datetime" || value === "") return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function queryEntries(endpoint: Endpoint, values: Record<string, string>): [string, string][] {
  return endpoint.params
    .filter((p) => p.in === "query")
    .map((p): [string, string] => [p.name, toQueryValue(p.type, (values[p.name] ?? "").trim())])
    .filter(([, v]) => v !== "");
}

function resolvedPath(endpoint: Endpoint, values: Record<string, string>): string {
  return endpoint.path.replace(/\{([^}]+)\}/g, (_, name: string) => {
    const value = (values[name] ?? "").trim();
    return value === "" ? `<${name}>` : encodeURIComponent(value);
  });
}

/** Path (starting with "/", relative to /api) plus the query string, empty values omitted. */
export function buildUrl(endpoint: Endpoint, values: Record<string, string>): string {
  const query = new URLSearchParams(queryEntries(endpoint, values)).toString();
  return resolvedPath(endpoint, values) + (query ? `?${query}` : "");
}

export function buildSnippets(endpoint: Endpoint, values: Record<string, string>): Snippets {
  const path = resolvedPath(endpoint, values);
  const entries = queryEntries(endpoint, values);
  const full = `<URL_BASE>/api${buildUrl(endpoint, values)}`;
  const base = `<URL_BASE>/api${path}`;

  const curl = `curl -H "x-api-key: TU_CLAVE" "${full}"`;

  const javascript = `const res = await fetch(${JSON.stringify(full)}, {
  headers: { "x-api-key": "TU_CLAVE" },
});
${endpoint.responseType === "image" ? "const blob = await res.blob();" : "const data = await res.json();\nconsole.log(data);"}`;

  const paramsBlock = entries.length
    ? `params = {\n${entries.map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}\n}\n`
    : "";
  const python = `import requests

${paramsBlock}res = requests.get(
    ${JSON.stringify(base)},
    headers={"x-api-key": "TU_CLAVE"},${entries.length ? "\n    params=params," : ""}
)
${endpoint.responseType === "image" ? "image_bytes = res.content" : "print(res.json())"}`;

  return { curl, javascript, python };
}
