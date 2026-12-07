export type ApiAccessStatus =
  | "none"
  | "pending"
  | "approved"
  | "rejected"
  | "revoked";

export type ApiKey = {
  id: string;
  label: string;
  key_prefix: string;
  created_at: string;
  revoked_at: string | null;
};

export type ApiConsoleSummary = {
  status: ApiAccessStatus;
  keys: ApiKey[];
};
