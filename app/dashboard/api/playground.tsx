"use client";

import { useEffect, useState } from "react";

import { Badge } from "../_components/ui";
import { ENDPOINTS, type Endpoint, type EndpointParam } from "./endpoints";
import { buildSnippets, buildUrl } from "./snippets";

const GROUPS = Array.from(new Set(ENDPOINTS.map((e) => e.group)));

const PROXY_ERRORS: Record<string, string> = {
  unauthorized: "Tu sesión expiró. Vuelve a iniciar sesión.",
  not_found: "Ese endpoint no está disponible en el playground.",
  method_not_allowed: "Método no permitido.",
  upstream_unavailable: "No pudimos contactar la API. Intenta de nuevo en unos minutos.",
  server_misconfigured: "El playground no está disponible en este momento.",
};

const STATUS_HINTS: Record<number, string> = {
  403: "Clave inválida o revocada. Revisa que la clave esté bien copiada.",
  503: "El acceso a la API no está disponible por ahora. Intenta más tarde.",
};

type Result = {
  status: number;
  elapsed: string | null;
  retryAfter: string | null;
  text: string | null;
  imageUrl: string | null;
};

type Tab = "curl" | "javascript" | "python";
const TAB_LABELS: Record<Tab, string> = { curl: "curl", javascript: "JavaScript", python: "Python" };

const inputClass =
  "w-full rounded-md border border-impakt-border bg-white px-3 py-2 text-sm text-impakt-ink focus:border-impakt-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-impakt-yellow focus-visible:ring-offset-1 disabled:opacity-50";

function prettify(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function ParamField({
  param,
  value,
  onChange,
}: {
  param: EndpointParam;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = `pg-${param.in}-${param.name}`;
  let control;
  if (param.type === "enum" || param.type === "boolean") {
    const options = param.type === "boolean" ? ["true", "false"] : (param.options ?? []);
    control = (
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">{param.required ? "Selecciona…" : "(sin definir)"}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    );
  } else {
    const type =
      param.type === "integer" ? "number" : param.type === "date" ? "date" : param.type === "datetime" ? "datetime-local" : "text";
    control = (
      <input
        id={id}
        type={type}
        value={value}
        min={param.min}
        max={param.max}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    );
  }
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block text-xs font-medium text-impakt-ink">
        {param.name}
        {param.required && <span className="text-impakt-red"> *</span>}
      </label>
      {control}
      <p className="text-xs text-impakt-muted">
        {param.description}
        {param.type === "datetime" && " Hora local; se envía en UTC."}
      </p>
    </div>
  );
}

export default function Playground({ prefilledKey = "" }: { prefilledKey?: string }) {
  const [group, setGroup] = useState<Endpoint["group"]>(GROUPS[0]);
  const [endpointId, setEndpointId] = useState(ENDPOINTS[0].id);
  const [values, setValues] = useState<Record<string, string>>({});
  const [typedKey, setTypedKey] = useState("");
  const [keyEdited, setKeyEdited] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [networkError, setNetworkError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("curl");
  const [copied, setCopied] = useState<"idle" | "ok" | "error">("idle");

  // A freshly created key replaces the field unless the user already typed their own.
  const apiKey = keyEdited ? typedKey : prefilledKey || typedKey;

  const groupEndpoints = ENDPOINTS.filter((e) => e.group === group);
  const endpoint = ENDPOINTS.find((e) => e.id === endpointId) ?? groupEndpoints[0];

  const snippets = buildSnippets(endpoint, values);
  const missingRequired = endpoint.params.some((p) => p.required && !(values[p.name] ?? "").trim());

  // Release the blob URL of a previous image response.
  useEffect(() => {
    const url = result?.imageUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [result?.imageUrl]);

  function selectGroup(g: Endpoint["group"]) {
    setGroup(g);
    setEndpointId(ENDPOINTS.find((e) => e.group === g)!.id);
    setValues({});
    setCopied("idle");
    setResult(null);
    setNetworkError(null);
  }

  function selectEndpoint(id: string) {
    setEndpointId(id);
    setValues({});
    setCopied("idle");
    setResult(null);
    setNetworkError(null);
  }

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending || missingRequired) return;
    setPending(true);
    setNetworkError(null);
    setResult(null);
    try {
      const headers: Record<string, string> = {};
      if (apiKey.trim()) headers["x-api-key"] = apiKey.trim();
      const res = await fetch(`/api/playground${buildUrl(endpoint, values)}`, { headers });
      const contentType = res.headers.get("content-type") ?? "";
      const base = {
        status: res.status,
        elapsed: res.headers.get("x-elapsed-ms"),
        retryAfter: res.headers.get("retry-after"),
      };
      if (res.ok && contentType.startsWith("image/")) {
        const blob = await res.blob();
        setResult({ ...base, text: null, imageUrl: URL.createObjectURL(blob) });
      } else {
        setResult({ ...base, text: prettify(await res.text()), imageUrl: null });
      }
    } catch {
      setNetworkError("No pudimos enviar la solicitud. Revisa tu conexión.");
    } finally {
      setPending(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippets[tab]);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
  }

  function hint(r: Result): string | null {
    if (r.status === 429) {
      return r.retryAfter ? `Límite alcanzado, reintenta en ${r.retryAfter} s.` : "Límite alcanzado, reintenta en unos segundos.";
    }
    if (STATUS_HINTS[r.status]) return STATUS_HINTS[r.status];
    if (r.status === 422) return "Algún parámetro no es válido. Revisa el detalle abajo.";
    if (r.text && r.status >= 400) {
      try {
        const detail = (JSON.parse(r.text) as { detail?: unknown }).detail;
        if (typeof detail === "string" && PROXY_ERRORS[detail]) return PROXY_ERRORS[detail];
      } catch {
        // not JSON: no hint
      }
    }
    return null;
  }

  const resultHint = result ? hint(result) : null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl tracking-tight text-impakt-ink">Playground</h2>
        <p className="mt-1 text-sm text-impakt-muted">
          Prueba los endpoints con tu clave. La clave solo vive en esta página y no se guarda.
        </p>
      </div>

      <form onSubmit={send} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="pg-group" className="block text-xs font-medium text-impakt-ink">
              Grupo
            </label>
            <select
              id="pg-group"
              value={group}
              onChange={(e) => selectGroup(e.target.value as Endpoint["group"])}
              className={inputClass}
            >
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="pg-endpoint" className="block text-xs font-medium text-impakt-ink">
              Endpoint
            </label>
            <select
              id="pg-endpoint"
              value={endpoint.id}
              onChange={(e) => selectEndpoint(e.target.value)}
              className={inputClass}
            >
              {groupEndpoints.map((e) => (
                <option key={e.id} value={e.id}>
                  GET {e.path}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="text-sm text-impakt-muted">
          {endpoint.summary} {!endpoint.requiresKey && <Badge tone="muted">No requiere clave</Badge>}
        </p>

        <div className="space-y-1">
          <label htmlFor="pg-key" className="block text-xs font-medium text-impakt-ink">
            Clave de API
          </label>
          <input
            id="pg-key"
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => {
              setTypedKey(e.target.value);
              setKeyEdited(true);
            }}
            placeholder="Pega tu clave"
            className={inputClass}
          />
        </div>

        {endpoint.params.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {endpoint.params.map((p) => (
              <ParamField
                key={`${endpoint.id}-${p.in}-${p.name}`}
                param={p}
                value={values[p.name] ?? ""}
                onChange={(v) => {
                  setValues((prev) => ({ ...prev, [p.name]: v }));
                  setCopied("idle");
                }}
              />
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={pending || missingRequired}
          className="rounded-md bg-impakt-ink px-4 py-2 text-sm font-medium text-impakt-paper hover:bg-impakt-yellow hover:text-impakt-ink disabled:opacity-50"
        >
          {pending ? "Enviando…" : "Enviar"}
        </button>
      </form>

      {networkError && <p className="text-sm text-impakt-red">{networkError}</p>}

      {result && (
        <div className="space-y-2" aria-live="polite">
          <div className="flex items-center gap-3 text-sm">
            <Badge tone={result.status < 400 ? "yellow" : "muted"}>{result.status}</Badge>
            {result.elapsed && <span className="text-impakt-muted">{result.elapsed} ms</span>}
          </div>
          {resultHint && <p className="text-sm text-impakt-red">{resultHint}</p>}
          {result.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={result.imageUrl} alt="Portada devuelta por la API" className="max-h-96 rounded-md border border-impakt-border" />
          )}
          {result.text !== null && (
            <pre className="max-h-96 overflow-auto rounded-md bg-impakt-paper p-3 text-xs text-impakt-ink">
              {result.text}
            </pre>
          )}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          {(Object.keys(TAB_LABELS) as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTab(t);
                setCopied("idle");
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium ${
                tab === t
                  ? "bg-impakt-ink text-impakt-paper"
                  : "border border-impakt-border text-impakt-ink hover:bg-impakt-paper"
              }`}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
          <button
            type="button"
            onClick={copySnippet}
            className="ml-auto rounded-md border border-impakt-border px-3 py-1 text-xs text-impakt-ink hover:bg-impakt-paper"
          >
            {copied === "ok" ? "Copiado" : copied === "error" ? "No se pudo copiar" : "Copiar"}
          </button>
        </div>
        <pre className="overflow-auto rounded-md bg-impakt-paper p-3 text-xs text-impakt-ink">{snippets[tab]}</pre>
        <p className="text-xs text-impakt-muted">
          Reemplaza TU_CLAVE por tu clave y &lt;URL_BASE&gt; por la URL base de la API.
        </p>
      </div>
    </div>
  );
}
