export type ApiKeySummary = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
};

export type CreatedApiKey = { key: string; apiKey: ApiKeySummary };
