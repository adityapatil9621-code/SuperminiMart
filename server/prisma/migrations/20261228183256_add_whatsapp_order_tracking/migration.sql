-- AlterTable
ALTER TABLE "WhatsAppMessage" ADD COLUMN     "orderId" UUID,
ADD COLUMN     "templateName" TEXT;

-- CreateIndex
CREATE INDEX "WhatsAppMessage_orderId_createdAt_idx" ON "WhatsAppMessage"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "WhatsAppMessage_templateName_createdAt_idx" ON "WhatsAppMessage"("templateName", "createdAt");

-- AddForeignKey
ALTER TABLE "WhatsAppMessage" ADD CONSTRAINT "WhatsAppMessage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;
