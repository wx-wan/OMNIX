-- AlterTable
ALTER TABLE "expenses" DROP COLUMN "amount",
ADD COLUMN     "attachments" JSONB,
ADD COLUMN     "currency_code" TEXT NOT NULL DEFAULT 'CNY',
ADD COLUMN     "fund_account" TEXT,
ADD COLUMN     "link_id" TEXT,
ADD COLUMN     "link_type" TEXT,
ADD COLUMN     "payer_account" TEXT,
ADD COLUMN     "payer_bank" TEXT,
ADD COLUMN     "payer_name" TEXT,
ADD COLUMN     "received_amount" DECIMAL(12,2),
ADD COLUMN     "remittance_amount" DECIMAL(12,2),
ADD COLUMN     "transaction_no" TEXT;

-- CreateIndex
CREATE INDEX "expenses_transaction_no_idx" ON "expenses"("transaction_no");

-- CreateIndex
CREATE INDEX "expenses_received_at_idx" ON "expenses"("received_at");

-- CreateIndex
CREATE INDEX "expenses_link_type_link_id_idx" ON "expenses"("link_type", "link_id");

