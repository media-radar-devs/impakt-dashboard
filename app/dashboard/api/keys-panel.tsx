"use client";

import { useState } from "react";

import { Badge, Card } from "../_components/ui";
import { formatDate } from "../_components/date";
import type { ApiKey } from "./types";

const CREATE_ERRORS: Record<string, string> = {
  max_keys_reached: "Llegaste al máximo de 5 claves activas.",
  invalid_label: "El nombre debe tener entre 1 y 60 caracteres.",
  api_access_not_approved: "Tu acceso a la API no está aprobado.",
};

const GENERIC_ERROR = "No pudimos completar la acción. Intenta de nuevo.";

type Props = {
  initialKeys: ApiKey[];
  // Called with the raw key right after creation (e.g. so a playground can use it).
  // The key lives only in memory: never persist it.
  onKeyCreated?: (key: string) => void;
};

export default function KeysPanel({ initialKeys, onKeyCreated }: Props) {
  const [keys, setKeys] = useState<ApiKey[]>(initialKeys);
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const trimmed = label.trim();
  const labelValid = trimmed.length >= 1 && trimmed.length <= 60;

  async function createKey(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!labelValid || pending) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/proxy/me/api-keys", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ label: trimmed }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        detail?: unknown;
        api_key?: string;
      } & Partial<ApiKey>;
      if (!res.ok || typeof body.api_key !== "string") {
        const detail = typeof body.detail === "string" ? body.detail : "";
        setError(CREATE_ERRORS[detail] ?? GENERIC_ERROR);
        return;
      }
      const { api_key, id, label: createdLabel, key_prefix, created_at } = body;
      setKeys((prev) => [
        {
          id: id as string,
          label: createdLabel as string,
          key_prefix: key_prefix as string,
          created_at: created_at as string,
          revoked_at: null,
        },
        ...prev,
      ]);
      setNewKey(api_key);
      setCopied(false);
      setCopyError(null);
      setLabel("");
      onKeyCreated?.(api_key);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setPending(false);
    }
  }

  async function revokeKey(id: string) {
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/proxy/me/api-keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok && res.status !== 404) {
        setError(GENERIC_ERROR);
        return;
      }
      const now = new Date().toISOString();
      setKeys((prev) =>
        prev.map((k) => (k.id === id && !k.revoked_at ? { ...k, revoked_at: now } : k)),
      );
      setConfirmingId(null);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      setPending(false);
    }
  }

  async function copyKey() {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
      setCopyError(null);
    } catch {
      setCopyError("No pudimos copiar la clave. Selecciónala y cópiala a mano.");
    }
  }

  return (
    <div className="space-y-5">
      {newKey && (
        <Card className="space-y-3 border-impakt-yellow">
          <p className="text-sm font-medium text-impakt-ink">
            Tu nueva clave. No podrás volver a verla.
          </p>
          <code className="block break-all rounded-md bg-impakt-paper px-3 py-2 text-xs text-impakt-ink">
            {newKey}
          </code>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={copyKey}
              className="rounded-md bg-impakt-ink px-4 py-2 text-sm font-medium text-impakt-paper hover:bg-impakt-yellow hover:text-impakt-ink"
            >
              {copied ? "Copiada" : "Copiar"}
            </button>
            <button
              type="button"
              onClick={() => setNewKey(null)}
              className="rounded-md border border-impakt-border px-4 py-2 text-sm text-impakt-ink hover:bg-impakt-paper"
            >
              Listo
            </button>
          </div>
          {copyError && <p className="text-sm text-impakt-red">{copyError}</p>}
        </Card>
      )}

      <form onSubmit={createKey} className="flex gap-2">
        <label htmlFor="api-key-label" className="sr-only">
          Nombre de la clave
        </label>
        <input
          id="api-key-label"
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          disabled={pending}
          maxLength={60}
          placeholder="Nombre de la clave, ej: Producción"
          className="flex-1 rounded-md border border-impakt-border bg-white px-3 py-2 text-sm text-impakt-ink focus:border-impakt-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-impakt-yellow focus-visible:ring-offset-1 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={!labelValid || pending}
          className="rounded-md bg-impakt-ink px-4 py-2 text-sm font-medium text-impakt-paper hover:bg-impakt-yellow hover:text-impakt-ink disabled:opacity-50"
        >
          Crear clave
        </button>
      </form>

      {error && <p className="text-sm text-impakt-red">{error}</p>}

      {keys.length === 0 ? (
        <p className="text-sm text-impakt-muted">Todavía no tienes claves.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-impakt-muted">
              <tr>
                <th className="py-2 pr-4 font-medium">Nombre</th>
                <th className="py-2 pr-4 font-medium">Clave</th>
                <th className="py-2 pr-4 font-medium">Creada</th>
                <th className="py-2 pr-4 font-medium">Estado</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => {
                const revoked = Boolean(k.revoked_at);
                return (
                  <tr key={k.id} className="border-t border-impakt-border">
                    <td className="py-2 pr-4 text-impakt-ink">{k.label}</td>
                    <td className="py-2 pr-4 font-mono text-xs text-impakt-ink">
                      {k.key_prefix}…
                    </td>
                    <td className="py-2 pr-4 text-impakt-muted">
                      {formatDate(k.created_at)}
                    </td>
                    <td className="py-2 pr-4">
                      <Badge tone={revoked ? "muted" : "yellow"}>
                        {revoked ? "Revocada" : "Activa"}
                      </Badge>
                    </td>
                    <td className="py-2 text-right">
                      {revoked ? null : confirmingId === k.id ? (
                        <span className="inline-flex items-center gap-2">
                          <span className="text-xs text-impakt-muted">
                            ¿Revocar? No se puede deshacer.
                          </span>
                          <button
                            type="button"
                            onClick={() => revokeKey(k.id)}
                            disabled={pending}
                            className="rounded-md bg-impakt-red px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            disabled={pending}
                            className="rounded-md border border-impakt-border px-3 py-1 text-xs text-impakt-ink disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingId(k.id)}
                          disabled={pending}
                          className="text-xs font-medium text-impakt-red hover:underline disabled:opacity-50"
                        >
                          Revocar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
