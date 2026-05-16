ALTER TABLE "traces" ADD COLUMN "userId" TEXT;

UPDATE "traces"
SET "userId" = (
  SELECT "id" FROM "users" ORDER BY "createdAt" ASC LIMIT 1
)
WHERE "userId" IS NULL;

DELETE FROM "trace_logs"
WHERE "traceId" IN (SELECT "id" FROM "traces" WHERE "userId" IS NULL);

DELETE FROM "trace_spans"
WHERE "traceId" IN (SELECT "id" FROM "traces" WHERE "userId" IS NULL);

DELETE FROM "traces" WHERE "userId" IS NULL;

ALTER TABLE "traces" ALTER COLUMN "userId" SET NOT NULL;

CREATE INDEX "traces_userId_idx" ON "traces"("userId");

ALTER TABLE "traces" ADD CONSTRAINT "traces_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
