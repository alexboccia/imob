-- CreateEnum
CREATE TYPE "PlatformStorageCleanupTaskType" AS ENUM ('ORGANIZATION_DELETED');

-- CreateEnum
CREATE TYPE "PlatformStorageCleanupTaskStatus" AS ENUM ('PENDENTE', 'EM_PROCESSAMENTO', 'CONCLUIDA', 'FALHOU');

-- CreateTable
CREATE TABLE "platform_storage_cleanup_tasks" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "organizationSlug" TEXT NOT NULL,
    "type" "PlatformStorageCleanupTaskType" NOT NULL DEFAULT 'ORGANIZATION_DELETED',
    "prefix" TEXT NOT NULL,
    "status" "PlatformStorageCleanupTaskStatus" NOT NULL DEFAULT 'PENDENTE',
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "eligibleAt" TIMESTAMP(3) NOT NULL,
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_storage_cleanup_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "platform_storage_cleanup_tasks_idempotencyKey_key" ON "platform_storage_cleanup_tasks"("idempotencyKey");

-- CreateIndex
CREATE INDEX "platform_storage_cleanup_tasks_status_eligibleAt_idx" ON "platform_storage_cleanup_tasks"("status", "eligibleAt");

-- CreateIndex
CREATE INDEX "platform_storage_cleanup_tasks_organizationId_idx" ON "platform_storage_cleanup_tasks"("organizationId");
