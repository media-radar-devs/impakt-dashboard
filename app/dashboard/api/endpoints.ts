// Catalog of the public endpoints the API playground can call. Source of truth:
// impakt-api-docs/docs/*.md cross-checked against impakt-backend src/api/routes/*.py.
// `path` is relative to /api on Varys. The playground proxy uses this list as its allowlist.

export type EndpointParam = {
  name: string;
  in: "path" | "query";
  type: "string" | "integer" | "date" | "datetime" | "enum" | "boolean";
  required: boolean;
  description: string;
  options?: string[];
  min?: number;
  max?: number;
};

export type Endpoint = {
  id: string;
  group: "Noticias" | "Licitaciones" | "Tendencias y cobertura" | "Prensa";
  method: "GET";
  path: string;
  summary: string;
  requiresKey: boolean;
  responseType: "json" | "image";
  params: EndpointParam[];
};

const dateParam = (description: string): EndpointParam => ({
  name: "date",
  in: "query",
  type: "date",
  required: false,
  description,
});

export const ENDPOINTS: Endpoint[] = [
  {
    id: "noticias",
    group: "Noticias",
    method: "GET",
    path: "/noticias",
    summary: "Noticias recientes, o sincronización incremental con sync=true",
    requiresKey: true,
    responseType: "json",
    params: [
      {
        name: "hours",
        in: "query",
        type: "integer",
        required: false,
        description: "Ventana en horas (14 por defecto). Solo en el listado reciente, no con sync.",
        min: 1,
        max: 72,
      },
      {
        name: "limit",
        in: "query",
        type: "integer",
        required: false,
        description: "Cantidad de noticias (200 por defecto)",
        min: 1,
        max: 500,
      },
      {
        name: "sync",
        in: "query",
        type: "boolean",
        required: false,
        description: "Activa la sincronización paginada por cursor",
      },
      {
        name: "cursor",
        in: "query",
        type: "string",
        required: false,
        description: "Cursor opaco (next_cursor) de la página anterior. Solo con sync=true.",
      },
    ],
  },
  {
    id: "licitaciones-abiertas",
    group: "Licitaciones",
    method: "GET",
    path: "/licitaciones",
    summary: "Licitaciones abiertas (contrato original de Varys)",
    requiresKey: true,
    responseType: "json",
    params: [],
  },
  {
    id: "licitaciones-catalog",
    group: "Licitaciones",
    method: "GET",
    path: "/v1/licitaciones/catalog",
    summary: "Catálogo de días disponibles con conteo y checksum",
    requiresKey: true,
    responseType: "json",
    params: [],
  },
  {
    id: "licitaciones-index",
    group: "Licitaciones",
    method: "GET",
    path: "/v1/licitaciones/index",
    summary: "Códigos de licitación de un día",
    requiresKey: true,
    responseType: "json",
    params: [
      { name: "dia", in: "query", type: "date", required: true, description: "Día (YYYY-MM-DD)" },
    ],
  },
  {
    id: "licitaciones-dia",
    group: "Licitaciones",
    method: "GET",
    path: "/v1/licitaciones",
    summary: "Licitaciones de un día con filtros y paginación",
    requiresKey: true,
    responseType: "json",
    params: [
      { name: "dia", in: "query", type: "date", required: false, description: "Día (YYYY-MM-DD); por defecto el del servidor" },
      {
        name: "modo",
        in: "query",
        type: "enum",
        required: false,
        description: "completo (por defecto) o resumen",
        options: ["completo", "resumen"],
      },
      { name: "limit", in: "query", type: "integer", required: false, description: "Registros por página", min: 1, max: 5000 },
      { name: "offset", in: "query", type: "integer", required: false, description: "Desplazamiento (0 por defecto)", min: 0 },
      { name: "region", in: "query", type: "string", required: false, description: "Nombre de región, sin comodines" },
      { name: "tipo", in: "query", type: "string", required: false, description: "Tipo de licitación, por ejemplo LP" },
      { name: "fecha_inicio_desde", in: "query", type: "datetime", required: false, description: "Inicio desde (ISO 8601, inclusivo)" },
      { name: "fecha_inicio_hasta", in: "query", type: "datetime", required: false, description: "Inicio hasta (ISO 8601, inclusivo)" },
      { name: "fecha_fin_desde", in: "query", type: "datetime", required: false, description: "Cierre desde (ISO 8601, inclusivo)" },
      { name: "fecha_fin_hasta", in: "query", type: "datetime", required: false, description: "Cierre hasta (ISO 8601, inclusivo)" },
    ],
  },
  {
    id: "licitaciones-detalle",
    group: "Licitaciones",
    method: "GET",
    path: "/v1/licitaciones/{external_id}",
    summary: "Detalle de una licitación por código",
    requiresKey: true,
    responseType: "json",
    params: [
      { name: "external_id", in: "path", type: "string", required: true, description: "Código de la licitación" },
    ],
  },
  {
    id: "tendencias",
    group: "Tendencias y cobertura",
    method: "GET",
    path: "/tendencias",
    summary: "Tendencias de la prensa",
    requiresKey: true,
    responseType: "json",
    params: [],
  },
  {
    id: "cobertura",
    group: "Tendencias y cobertura",
    method: "GET",
    path: "/cobertura",
    summary: "Cobertura de medios (endpoint público, no requiere clave)",
    requiresKey: false,
    responseType: "json",
    params: [],
  },
  {
    id: "lasegunda",
    group: "Prensa",
    method: "GET",
    path: "/lasegunda",
    summary: "Edición de La Segunda y sus artículos",
    requiresKey: true,
    responseType: "json",
    params: [dateParam("Día de la edición (YYYY-MM-DD); por defecto hoy")],
  },
  {
    id: "latercera",
    group: "Prensa",
    method: "GET",
    path: "/latercera",
    summary: "Edición de La Tercera y sus artículos",
    requiresKey: true,
    responseType: "json",
    params: [dateParam("Día de la edición (YYYY-MM-DD); por defecto hoy")],
  },
  {
    id: "portadas",
    group: "Prensa",
    method: "GET",
    path: "/portadas/{source}",
    summary: "Portada JPEG de un diario",
    requiresKey: true,
    responseType: "image",
    params: [
      {
        name: "source",
        in: "path",
        type: "enum",
        required: true,
        description: "Diario",
        options: ["lasegunda", "latercera"],
      },
      dateParam("Día de la edición (YYYY-MM-DD); por defecto hoy"),
    ],
  },
];

function hasUnsafeSegment(segment: string): boolean {
  if (segment === "" || segment === "." || segment === "..") return true;
  if (segment.includes("/") || segment.includes("\\") || segment.includes("..")) return true;
  return false;
}

/**
 * True when `subpath` (relative to /api, no leading slash) matches a catalog path.
 * `{x}` matches exactly one safe segment. Segments are also checked after one round
 * of percent-decoding so encoded traversal (`..%2Fme`) is rejected.
 */
export function isAllowedPath(subpath: string): boolean {
  const segments = subpath.split("/");
  for (const segment of segments) {
    if (hasUnsafeSegment(segment)) return false;
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return false;
    }
    if (hasUnsafeSegment(decoded)) return false;
  }
  return ENDPOINTS.some((endpoint) => {
    const template = endpoint.path.replace(/^\//, "").split("/");
    if (template.length !== segments.length) return false;
    return template.every((part, i) => (/^\{.+\}$/.test(part) ? true : part === segments[i]));
  });
}
