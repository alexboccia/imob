-- CreateEnum
CREATE TYPE "PropertyValidationOrigin" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "PropertyValidationStatus" AS ENUM ('AGUARDANDO_ENVIO', 'AGUARDANDO_PROPRIETARIO', 'AGUARDANDO_ANALISE', 'CONFIRMADO', 'ATUALIZADO', 'REJEITADO', 'EXPIRADO', 'CANCELADO', 'FALHA_ENVIO');

-- CreateEnum
CREATE TYPE "PropertyValidationDecisao" AS ENUM ('CONFIRMA_TUDO', 'PROPOE_ALTERACAO', 'VENDIDO', 'ALUGADO', 'INDISPONIVEL', 'REMOVER_ANUNCIO');

-- AlterTable
ALTER TABLE "organization_settings" ADD COLUMN     "propertyValidationEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "propertyValidationIntervalDays" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "propertyValidationReminderDays" INTEGER NOT NULL DEFAULT 7,
ADD COLUMN     "propertyValidationReminderEnabled" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "property_validation_batches" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "origin" "PropertyValidationOrigin" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "reminderSentAt" TIMESTAMP(3),

    CONSTRAINT "property_validation_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_validation_requests" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "responsibleMemberId" TEXT,
    "status" "PropertyValidationStatus" NOT NULL DEFAULT 'AGUARDANDO_ENVIO',
    "snapshotDados" JSONB NOT NULL,
    "decisao" "PropertyValidationDecisao",
    "alteracoesPropostas" JSONB,
    "justificativaRejeicao" TEXT,
    "respondedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewedByMemberId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "property_validation_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "property_validation_batches_tokenHash_key" ON "property_validation_batches"("tokenHash");

-- CreateIndex
CREATE INDEX "property_validation_batches_organizationId_ownerId_idx" ON "property_validation_batches"("organizationId", "ownerId");

-- CreateIndex
CREATE INDEX "property_validation_batches_expiresAt_idx" ON "property_validation_batches"("expiresAt");

-- CreateIndex
CREATE INDEX "property_validation_requests_organizationId_status_idx" ON "property_validation_requests"("organizationId", "status");

-- CreateIndex
CREATE INDEX "property_validation_requests_organizationId_propertyId_idx" ON "property_validation_requests"("organizationId", "propertyId");

-- AddForeignKey
ALTER TABLE "property_validation_batches" ADD CONSTRAINT "property_validation_batches_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_batches" ADD CONSTRAINT "property_validation_batches_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_requests" ADD CONSTRAINT "property_validation_requests_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_requests" ADD CONSTRAINT "property_validation_requests_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "property_validation_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_requests" ADD CONSTRAINT "property_validation_requests_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "properties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_requests" ADD CONSTRAINT "property_validation_requests_responsibleMemberId_fkey" FOREIGN KEY ("responsibleMemberId") REFERENCES "organization_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_validation_requests" ADD CONSTRAINT "property_validation_requests_reviewedByMemberId_fkey" FOREIGN KEY ("reviewedByMemberId") REFERENCES "organization_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
