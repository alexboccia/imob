-- AlterTable
ALTER TABLE "platform_operators" ADD COLUMN     "passwordChangedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "platform_password_reset_tokens" (
    "id" TEXT NOT NULL,
    "platformOperatorId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_password_reset_tokens_tokenHash_key" ON "platform_password_reset_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "platform_password_reset_tokens_platformOperatorId_idx" ON "platform_password_reset_tokens"("platformOperatorId");

-- AddForeignKey
ALTER TABLE "platform_password_reset_tokens" ADD CONSTRAINT "platform_password_reset_tokens_platformOperatorId_fkey" FOREIGN KEY ("platformOperatorId") REFERENCES "platform_operators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
