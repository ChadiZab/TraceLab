CREATE TABLE "traces" (
    "id" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "route" TEXT NOT NULL,
    "statusCode" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "errorMessage" TEXT,
    "service" TEXT NOT NULL DEFAULT 'demo-api',

    CONSTRAINT "traces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "trace_spans" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startMs" INTEGER NOT NULL,
    "durationMs" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ok',
    "traceId" TEXT NOT NULL,

    CONSTRAINT "trace_spans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "trace_logs" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "offsetMs" INTEGER NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traceId" TEXT NOT NULL,

    CONSTRAINT "trace_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "traces_timestamp_idx" ON "traces"("timestamp");

CREATE INDEX "traces_statusCode_idx" ON "traces"("statusCode");

CREATE INDEX "trace_spans_traceId_idx" ON "trace_spans"("traceId");

CREATE INDEX "trace_logs_traceId_idx" ON "trace_logs"("traceId");

ALTER TABLE "trace_spans" ADD CONSTRAINT "trace_spans_traceId_fkey" FOREIGN KEY ("traceId") REFERENCES "traces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "trace_logs" ADD CONSTRAINT "trace_logs_traceId_fkey" FOREIGN KEY ("traceId") REFERENCES "traces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
