-- AlterTable
ALTER TABLE "organization_settings" ADD COLUMN     "exploreImoveisCategorias" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "exploreImoveisEnabled" BOOLEAN NOT NULL DEFAULT false;
