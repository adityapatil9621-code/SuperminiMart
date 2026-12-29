-- CreateTable
CREATE TABLE "WhatsAppWebhookEvent" (
    "id" UUID NOT NULL,
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "phoneNumberId" TEXT,
    "senderPhone" TEXT,
    "messageId" TEXT,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3),
    "processingError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WhatsAppWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppWebhookEvent_eventId_key" ON "WhatsAppWebhookEvent"("eventId");

-- CreateIndex
CREATE INDEX "WhatsAppWebhookEvent_eventType_createdAt_idx" ON "WhatsAppWebhookEvent"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppWebhookEvent_senderPhone_createdAt_idx" ON "WhatsAppWebhookEvent"("senderPhone", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppWebhookEvent_processedAt_createdAt_idx" ON "WhatsAppWebhookEvent"("processedAt", "createdAt");
