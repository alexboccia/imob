/*
  Warnings:

  - You are about to drop the column `externalListingId` on the `portal_listings` table. All the data in the column will be lost.
  - You are about to drop the column `lastSyncedAt` on the `portal_listings` table. All the data in the column will be lost.
  - You are about to drop the column `portal` on the `portal_listings` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[propertyId,provider]` on the table `portal_listings` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `provider` to the `portal_listings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "IntegrationProvider" AS ENUM ('CRECI', 'EIMOVEL', 'BUSKAZA', 'DEZTOP', 'LOFT');

-- CreateEnum
CREATE TYPE "IntegrationLogAction" AS ENUM ('ENABLED', 'DISABLED', 'AUTO_PUBLISH_CHANGED', 'TOKEN_ROTATED', 'PROPERTY_SELECTED', 'PROPERTY_DESELECTED', 'FEED_GENERATED', 'FEED_ERROR');

-- CreateEnum
CREATE TYPE "PortalListingStatus" AS ENUM ('SELECTED', 'EXPORTED', 'PENDING', 'WITHDRAWN');

-- DropIndex
DROP INDEX "portal_listings_propertyId_portal_key";

-- AlterTable
ALTER TABLE "portal_listings" DROP COLUMN "externalListingId",
DROP COLUMN "lastSyncedAt",
DROP COLUMN "portal",
ADD COLUMN     "lastExportedAt" TIMESTAMP(3),
ADD COLUMN     "provider" "IntegrationProvider" NOT NULL,
ADD COLUMN     "status" "PortalListingStatus" NOT NULL DEFAULT 'SELECTED',
ADD COLUMN     "withdrawnAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "organization_integrations" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "autoPublish" BOOLEAN NOT NULL DEFAULT false,
    "feedTokenHash" TEXT NOT NULL,
    "creci" TEXT,
    "contactName" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organization_integrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_logs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" "IntegrationProvider" NOT NULL,
    "action" "IntegrationLogAction" NOT NULL,
    "propertyId" TEXT,
    "actorMemberId" TEXT,
    "message" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "integration_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "organization_integrations_feedTokenHash_key" ON "organization_integrations"("feedTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "organization_integrations_organizationId_provider_key" ON "organization_integrations"("organizationId", "provider");

-- CreateIndex
CREATE INDEX "integration_logs_organizationId_provider_createdAt_idx" ON "integration_logs"("organizationId", "provider", "createdAt");

-- CreateIndex
CREATE INDEX "portal_listings_organizationId_provider_idx" ON "portal_listings"("organizationId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "portal_listings_propertyId_provider_key" ON "portal_listings"("propertyId", "provider");

-- AddForeignKey
ALTER TABLE "organization_integrations" ADD CONSTRAINT "organization_integrations_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "integration_logs" ADD CONSTRAINT "integration_logs_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
