-- CreateTable
CREATE TABLE "BatchInput" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "inputBatchId" TEXT NOT NULL,
    "quantity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BatchInput_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BatchInput_batchId_inputBatchId_key" ON "BatchInput"("batchId", "inputBatchId");
CREATE INDEX "BatchInput_inputBatchId_idx" ON "BatchInput"("inputBatchId");
CREATE INDEX "BatchInput_companyId_idx" ON "BatchInput"("companyId");
ALTER TABLE "BatchInput" ADD CONSTRAINT "BatchInput_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchInput" ADD CONSTRAINT "BatchInput_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BatchInput" ADD CONSTRAINT "BatchInput_inputBatchId_fkey" FOREIGN KEY ("inputBatchId") REFERENCES "Batch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
