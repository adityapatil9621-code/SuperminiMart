-- CreateTable
CREATE TABLE "WhatsAppMessage" (
    "id" UUID NOT NULL,
    "waMessageId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "fromPhone" TEXT,
    "toPhone" TEXT,
    "messageType" TEXT NOT NULL,
    "text" TEXT,
    "status" TEXT NOT NULL,
    "messageTimestamp" TIMESTAMP(3),
    "failureDetails" JSONB,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WhatsAppMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WhatsAppMessage_waMessageId_key" ON "WhatsAppMessage"("waMessageId");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_fromPhone_createdAt_idx" ON "WhatsAppMessage"("fromPhone", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_toPhone_createdAt_idx" ON "WhatsAppMessage"("toPhone", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_direction_status_createdAt_idx" ON "WhatsAppMessage"("direction", "status", "createdAt");
