-- CreateTable
CREATE TABLE "onboarding_manual_steps" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "concluidoEm" TIMESTAMP(3),
    "naoAplicavel" BOOLEAN NOT NULL DEFAULT false,
    "observacoes" TEXT,
    "platformOperatorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_manual_steps_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_manual_steps_organizationId_chave_key" ON "onboarding_manual_steps"("organizationId", "chave");

-- AddForeignKey
ALTER TABLE "onboarding_manual_steps" ADD CONSTRAINT "onboarding_manual_steps_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "onboarding_manual_steps" ADD CONSTRAINT "onboarding_manual_steps_platformOperatorId_fkey" FOREIGN KEY ("platformOperatorId") REFERENCES "platform_operators"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
