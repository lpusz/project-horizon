UPDATE "applications"
SET "reached_process_at" = COALESCE("updated_at", "created_at")
WHERE "status" IN ('in_progress', 'offer')
  AND "reached_process_at" IS NULL;
