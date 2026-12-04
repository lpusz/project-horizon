export type ApiKeySummary = {
  id: string;
  name: string;
  // The start of the key, enough for the owner to recognise it; never the secret.
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};
