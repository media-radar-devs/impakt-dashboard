"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MIN_LENGTH = 10;
const MAX_LENGTH = 500;

export default function AccessRequestForm() {
  const router = useRouter();
  const [useCase, setUseCase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const length = useCase.trim().length;
  const valid = length >= MIN_LENGTH && length <= MAX_LENGTH;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!valid || pending) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/proxy/me/api-access", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ use_case: useCase.trim() }),
      });
      if (res.ok) {
        router.refresh();
        return;
      }
      if (res.status === 409) {
        setError("Ya tienes una solicitud en curso.");
        router.refresh();
      } else if (res.status === 422) {
        setError(
          `Cuéntanos tu caso de uso en ${MIN_LENGTH} a ${MAX_LENGTH} caracteres.`,
        );
      } else {
        setError("No pudimos enviar la solicitud. Intenta de nuevo.");
      }
    } catch {
      setError("No pudimos enviar la solicitud. Intenta de nuevo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <label
        htmlFor="api-use-case"
        className="block text-sm font-medium text-impakt-ink"
      >
        ¿Para qué usarás la API?
      </label>
      <textarea
        id="api-use-case"
        value={useCase}
        onChange={(e) => setUseCase(e.target.value)}
        disabled={pending}
        rows={4}
        maxLength={MAX_LENGTH}
        className="w-full rounded-md border border-impakt-border bg-white px-3 py-2 text-sm text-impakt-ink focus:border-impakt-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-impakt-yellow focus-visible:ring-offset-1 disabled:opacity-50"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-impakt-muted">
          {length}/{MAX_LENGTH} (mínimo {MIN_LENGTH})
        </span>
        <button
          type="submit"
          disabled={!valid || pending}
          className="rounded-md bg-impakt-ink px-4 py-2 text-sm font-medium text-impakt-paper hover:bg-impakt-yellow hover:text-impakt-ink disabled:opacity-50"
        >
          {pending ? "Enviando…" : "Solicitar acceso"}
        </button>
      </div>
      {error && <p className="text-sm text-impakt-red">{error}</p>}
    </form>
  );
}
