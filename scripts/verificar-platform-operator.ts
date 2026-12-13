// Diagnóstico READ-ONLY de um PlatformOperator — nunca altera nada,
// só mostra o que o banco tem pra esse e-mail (ativo? senha bate?
// atualizado quando?). Uso manual, mesma convenção dos outros scripts
// administrativos (reset-platform-operator-password.ts):
//   PLATFORM_OPERATOR_EMAIL=voce@syntaks.com \
//   PLATFORM_OPERATOR_SENHA_TESTE=a-senha-que-voce-está-tentando-usar \
//     npx tsx scripts/verificar-platform-operator.ts
//
// PLATFORM_OPERATOR_SENHA_TESTE é opcional: sem ela, o script só mostra
// os dados da conta; com ela, também confirma se essa senha bate com o
// hash salvo (mesma comparação que o login de verdade faz).
import bcrypt from "bcryptjs";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  const email = process.env.PLATFORM_OPERATOR_EMAIL;
  const senhaTeste = process.env.PLATFORM_OPERATOR_SENHA_TESTE;

  if (!email) {
    throw new Error("Defina PLATFORM_OPERATOR_EMAIL antes de rodar este script.");
  }

  const operador = await prisma.platformOperator.findUnique({ where: { email } });
  if (!operador) {
    console.log(`Nenhum PlatformOperator encontrado com o e-mail "${email}" NESTE banco.`);
    console.log(
      "Se você esperava encontrar, confirme se a DATABASE_URL usada aqui é mesmo a de produção."
    );
    return;
  }

  console.log("Conta encontrada:");
  console.log(`  E-mail:       ${operador.email}`);
  console.log(`  Nome:         ${operador.name}`);
  console.log(`  Role:         ${operador.role}`);
  console.log(`  Ativo:        ${operador.active ? "SIM" : "NÃO — login é recusado mesmo com senha certa"}`);
  console.log(`  Criado em:    ${operador.createdAt.toISOString()}`);
  console.log(`  Atualizado em: ${operador.updatedAt.toISOString()}`);

  if (senhaTeste) {
    const bate = await bcrypt.compare(senhaTeste, operador.passwordHash);
    console.log(
      bate
        ? "  Senha testada: BATE com o hash salvo — a conta aceitaria essa senha."
        : "  Senha testada: NÃO bate com o hash salvo."
    );
  } else {
    console.log("  (PLATFORM_OPERATOR_SENHA_TESTE não foi passada — senha não testada.)");
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
