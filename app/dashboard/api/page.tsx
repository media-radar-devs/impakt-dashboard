import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { fetchFromVarys, getSessionToken } from "../../lib/session";
import { Card, PageHeader } from "../_components/ui";
import AccessRequestForm from "./access-request-form";
import KeysPanel from "./keys-panel";
import type { ApiConsoleSummary } from "./types";

export const metadata: Metadata = { title: "API" };

export default async function ApiPage() {
  const token = await getSessionToken();
  if (!token) redirect("/login");

  const res = await fetchFromVarys("/api/me/api-access");
  if (res.status === 401) redirect("/login");
  if (!res.ok) {
    return (
      <p className="text-sm text-impakt-red">
        No pudimos cargar tu acceso a la API ({res.status}).
      </p>
    );
  }

  const summary = (await res.json()) as ApiConsoleSummary;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="API"
        subtitle="Solicita acceso y administra las claves para consumir la API de Impakt."
      />
      {summary.status === "none" && (
        <Card>
          <AccessRequestForm />
        </Card>
      )}
      {summary.status === "pending" && (
        <Card>
          <p className="text-sm text-impakt-ink">
            Tu solicitud está en revisión. Te avisaremos cuando sea aprobada.
          </p>
        </Card>
      )}
      {summary.status === "rejected" && (
        <Card>
          <p className="text-sm text-impakt-ink">
            Tu solicitud no fue aprobada. Contáctanos si crees que es un error.
          </p>
        </Card>
      )}
      {summary.status === "revoked" && (
        <Card>
          <p className="text-sm text-impakt-ink">
            Tu acceso a la API fue revocado. Contáctanos para más información.
          </p>
        </Card>
      )}
      {summary.status === "approved" && (
        <Card>
          <KeysPanel initialKeys={summary.keys} />
        </Card>
      )}
      {/* Playground (Task 7) mounts here, wired to KeysPanel's onKeyCreated. */}
    </div>
  );
}
