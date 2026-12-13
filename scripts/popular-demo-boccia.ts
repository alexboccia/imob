import fs from "fs";
import path from "path";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

// =======================================================================
// Popular a organização Boccia com conteúdo fictício de demonstração
// =======================================================================
// Objetivo: demo.syntaks.com.br (apontado para a org "boccia") precisa
// ficar com imóveis fictícios, fotos atraentes e um cenário de CRM
// (clientes + pipeline) para apresentar o produto a prospects.
//
// ATENÇÃO — ESTE SCRIPT APAGA DADOS REAIS. Ele remove TODOS os imóveis,
// clientes, negociações e atividades existentes da organização "boccia"
// antes de inserir o conteúdo fictício. Decisão explícita do dono do
// produto (a org Boccia é usada só como vitrine de vendas a partir de
// agora, não como CRM operacional real). Não roda sem as duas guardas
// abaixo.
//
// Nunca apaga a Organization em si, membros, plano ou domínio — só o
// conteúdo de negócio (Property/Media/Person/PropertyInterest/
// ScheduledActivity/Deal/Interaction).

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const SLUG_ORG = "boccia";
const SENHA_DEMO = "DemoBoccia2026!";

// -----------------------------------------------------------------------
// GUARDA DE SEGURANÇA — fail-closed, duas confirmações independentes
// -----------------------------------------------------------------------
function validarAmbiente() {
  if (process.env.BOCCIA_DEMO_CONFIRM !== "sim-substituir-dados-reais-boccia") {
    throw new Error(
      'Recusado: defina BOCCIA_DEMO_CONFIRM="sim-substituir-dados-reais-boccia" explicitamente. ' +
        "Isso existe para que ninguém apague os dados da Boccia sem querer."
    );
  }
  const faltando = ["DATABASE_URL", "R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET_NAME", "R2_PUBLIC_URL"].filter(
    (chave) => !process.env[chave]
  );
  if (faltando.length > 0) {
    throw new Error(`Variáveis de ambiente ausentes: ${faltando.join(", ")}`);
  }
}

function r2Client() {
  return new S3Client({
    region: "auto",
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

// Fotos baixadas de bancos gratuitos (Unsplash License — uso comercial
// permitido, sem exigência de atribuição) para
// scripts/fotos-demo-boccia/. Ver scripts/fotos-demo-boccia/FONTES.md
// para a origem de cada arquivo.
const PASTA_FOTOS = path.join(__dirname, "fotos-demo-boccia");
const ARQUIVOS_FOTO = {
  sala: ["sala1.jpg", "sala2.jpg", "sala3.jpg"],
  casa: ["casa1.jpg", "casa2.jpg", "casa3.jpg", "casa4.jpg"],
  predio: ["predio1.jpg"],
  cozinha: ["cozinha1.jpg", "cozinha2.jpg"],
  quarto: ["quarto1.jpg", "quarto2.jpg"],
};

async function enviarFotoParaR2(s3: ReturnType<typeof r2Client>, organizationId: string, nomeArquivo: string): Promise<string> {
  const bytes = fs.readFileSync(path.join(PASTA_FOTOS, nomeArquivo));
  const extensao = path.extname(nomeArquivo).replace(".", "") || "jpg";
  const chave = `${organizationId}/imoveis/${crypto.randomUUID()}.${extensao}`;
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: chave,
      Body: bytes,
      ContentType: "image/jpeg",
    })
  );
  return `${process.env.R2_PUBLIC_URL}/${chave}`;
}

type DadosImovel = {
  titulo: string;
  tipo: string;
  finalidade: "SALE" | "RENT" | "SALE_AND_RENT";
  bairro: string;
  preco?: number;
  precoAluguel?: number;
  quartos?: number;
  banheiros?: number;
  vagas?: number;
  area?: number;
  status?: "AVAILABLE" | "RESERVED" | "SOLD" | "RENTED";
  fotos: (keyof typeof ARQUIVOS_FOTO)[];
  destaque?: boolean;
};

// 12 à venda + 12 para alugar (índices 0-11 = SALE, 12-23 = RENT) — contagem
// exata pedida, sem usar SALE_AND_RENT (ambíguo pra essa contagem).
const IMOVEIS: DadosImovel[] = [
  // ---------------- Venda (12) ----------------
  { titulo: "Apartamento 2 quartos no Itaim Bibi", tipo: "Apartamento", finalidade: "SALE", bairro: "Itaim Bibi", preco: 980000, quartos: 2, banheiros: 2, vagas: 1, area: 72, fotos: ["sala", "quarto"], destaque: true },
  { titulo: "Cobertura duplex na Vila Olímpia", tipo: "Apartamento", finalidade: "SALE", bairro: "Vila Olímpia", preco: 2250000, quartos: 3, banheiros: 3, vagas: 2, area: 160, fotos: ["sala", "quarto"], destaque: true },
  { titulo: "Casa térrea com quintal no Brooklin", tipo: "Casa", finalidade: "SALE", bairro: "Brooklin", preco: 1380000, quartos: 3, banheiros: 2, vagas: 2, area: 190, fotos: ["casa", "casa"], destaque: true },
  { titulo: "Apartamento compacto na Lapa", tipo: "Apartamento", finalidade: "SALE", bairro: "Lapa", preco: 495000, quartos: 1, banheiros: 1, vagas: 1, area: 48, fotos: ["sala", "quarto"] },
  { titulo: "Sobrado reformado no Ipiranga", tipo: "Casa", finalidade: "SALE", bairro: "Ipiranga", preco: 780000, quartos: 2, banheiros: 2, vagas: 1, area: 118, fotos: ["casa", "cozinha"] },
  { titulo: "Cobertura vendida em Pinheiros", tipo: "Apartamento", finalidade: "SALE", bairro: "Pinheiros", preco: 1650000, quartos: 3, banheiros: 2, vagas: 2, area: 140, status: "SOLD", fotos: ["sala", "cozinha"] },
  { titulo: "Apartamento reservado na Saúde", tipo: "Apartamento", finalidade: "SALE", bairro: "Saúde", preco: 650000, quartos: 2, banheiros: 1, vagas: 1, area: 65, status: "RESERVED", fotos: ["predio", "sala"] },
  { titulo: "Apartamento 3 quartos no Campo Belo", tipo: "Apartamento", finalidade: "SALE", bairro: "Campo Belo", preco: 890000, quartos: 3, banheiros: 2, vagas: 2, area: 95, fotos: ["sala", "cozinha"] },
  { titulo: "Casa em condomínio em Santana", tipo: "Casa", finalidade: "SALE", bairro: "Santana", preco: 1050000, quartos: 3, banheiros: 3, vagas: 2, area: 175, fotos: ["casa", "casa"], destaque: true },
  { titulo: "Studio na Vila Madalena", tipo: "Apartamento", finalidade: "SALE", bairro: "Vila Madalena", preco: 410000, quartos: 1, banheiros: 1, vagas: 1, area: 30, fotos: ["sala", "quarto"] },
  { titulo: "Apartamento garden no Morumbi", tipo: "Apartamento", finalidade: "SALE", bairro: "Morumbi", preco: 1150000, quartos: 3, banheiros: 3, vagas: 2, area: 125, fotos: ["predio", "cozinha"] },
  { titulo: "Casa duplex no Panamby", tipo: "Casa", finalidade: "SALE", bairro: "Panamby", preco: 1480000, quartos: 4, banheiros: 3, vagas: 3, area: 210, fotos: ["casa", "quarto"] },
  // ---------------- Aluguel (12) ----------------
  { titulo: "Studio mobiliado na Bela Vista", tipo: "Apartamento", finalidade: "RENT", bairro: "Bela Vista", precoAluguel: 3100, quartos: 1, banheiros: 1, vagas: 0, area: 34, fotos: ["sala", "cozinha"] },
  { titulo: "Apartamento 3 quartos no Tatuapé", tipo: "Apartamento", finalidade: "RENT", bairro: "Tatuapé", precoAluguel: 3700, quartos: 3, banheiros: 2, vagas: 1, area: 88, fotos: ["sala", "cozinha"] },
  { titulo: "Apartamento garden na Mooca", tipo: "Apartamento", finalidade: "RENT", bairro: "Mooca", precoAluguel: 3300, quartos: 2, banheiros: 1, vagas: 1, area: 64, fotos: ["sala", "quarto"] },
  { titulo: "Casa alugada no Alto de Pinheiros", tipo: "Casa", finalidade: "RENT", bairro: "Alto de Pinheiros", precoAluguel: 7200, quartos: 4, banheiros: 3, vagas: 3, area: 230, status: "RENTED", fotos: ["casa", "quarto"] },
  { titulo: "Apartamento 2 quartos na Vila Mariana", tipo: "Apartamento", finalidade: "RENT", bairro: "Vila Mariana", precoAluguel: 3400, quartos: 2, banheiros: 2, vagas: 1, area: 70, fotos: ["sala", "quarto"] },
  { titulo: "Casa térrea no Jabaquara", tipo: "Casa", finalidade: "RENT", bairro: "Jabaquara", precoAluguel: 4200, quartos: 3, banheiros: 2, vagas: 2, area: 140, fotos: ["casa", "cozinha"] },
  { titulo: "Apartamento mobiliado nos Jardins", tipo: "Apartamento", finalidade: "RENT", bairro: "Jardins", precoAluguel: 5800, quartos: 2, banheiros: 2, vagas: 1, area: 90, fotos: ["sala", "quarto"], destaque: true },
  { titulo: "Studio compacto no Paraíso", tipo: "Apartamento", finalidade: "RENT", bairro: "Paraíso", precoAluguel: 2900, quartos: 1, banheiros: 1, vagas: 0, area: 28, fotos: ["sala", "cozinha"] },
  { titulo: "Apartamento 3 quartos no Brooklin", tipo: "Apartamento", finalidade: "RENT", bairro: "Brooklin", precoAluguel: 4600, quartos: 3, banheiros: 2, vagas: 2, area: 100, fotos: ["predio", "sala"] },
  { titulo: "Casa em condomínio no Ibirapuera", tipo: "Casa", finalidade: "RENT", bairro: "Ibirapuera", precoAluguel: 6500, quartos: 3, banheiros: 3, vagas: 2, area: 165, fotos: ["casa", "quarto"] },
  { titulo: "Apartamento garden na Vila Clementino", tipo: "Apartamento", finalidade: "RENT", bairro: "Vila Clementino", precoAluguel: 3900, quartos: 2, banheiros: 2, vagas: 1, area: 78, fotos: ["sala", "cozinha"] },
  { titulo: "Cobertura alugada na Vila Olímpia", tipo: "Apartamento", finalidade: "RENT", bairro: "Vila Olímpia", precoAluguel: 8500, quartos: 3, banheiros: 3, vagas: 2, area: 155, status: "RENTED", fotos: ["sala", "quarto"] },
];

const CLIENTES = [
  "Mariana Souza Lima", "Pedro Henrique Costa", "Ana Beatriz Ferreira", "Lucas Gabriel Oliveira",
  "Juliana Alves Pereira", "Rafael Augusto Santos", "Camila Rodrigues Martins", "Bruno Henrique Carvalho",
  "Fernanda Cristina Gomes", "Thiago Eduardo Barbosa", "Larissa Cristina Rocha", "Felipe Augusto Dias",
  "Patrícia Helena Nunes", "Gustavo Henrique Teixeira", "Carolina Vitória Araújo",
];

function diasAtras(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}
function diasAFrente(n: number): Date {
  return new Date(Date.now() + n * 24 * 60 * 60 * 1000);
}

async function main() {
  validarAmbiente();

  const organization = await prisma.organization.findUniqueOrThrow({
    where: { slug: SLUG_ORG },
    select: { id: true, name: true },
  });
  console.log(`Organização: ${organization.name} (${organization.id})`);

  // ---------------- Limpeza do conteúdo de negócio existente ----------------
  // Ordem respeita as FKs RESTRICT (ver Deal.propertyId, DealPerson.personId,
  // ScheduledActivity.propertyId) — mesma ordem usada em
  // src/app/platform/organizations/[id]/actions.ts para exclusão de org.
  const organizationId = organization.id;
  await prisma.scheduledActivity.deleteMany({ where: { organizationId } });
  await prisma.propertyInterestParticipantPayment.deleteMany({ where: { organizationId } });
  await prisma.propertyInterestParticipant.deleteMany({ where: { organizationId } });
  await prisma.propertyInterest.deleteMany({ where: { organizationId } });
  await prisma.deal.deleteMany({ where: { organizationId } });
  await prisma.interaction.deleteMany({ where: { organizationId } });
  const { count: imoveisApagados } = await prisma.property.deleteMany({ where: { organizationId } });
  const { count: pessoasApagadas } = await prisma.person.deleteMany({ where: { organizationId } });
  console.log(`Removidos: ${imoveisApagados} imóveis, ${pessoasApagadas} pessoas (dados reais anteriores da Boccia).`);

  // ---------------- Upload das fotos para R2 ----------------
  const s3 = r2Client();
  const urlPorArquivo = new Map<string, string>();
  for (const lista of Object.values(ARQUIVOS_FOTO)) {
    for (const arquivo of lista) {
      const url = await enviarFotoParaR2(s3, organizationId, arquivo);
      urlPorArquivo.set(arquivo, url);
      console.log(`Foto enviada: ${arquivo} -> ${url}`);
    }
  }

  // ---------------- Usuários/corretores (reaproveita se já existirem) ----------------
  const senhaHash = await bcrypt.hash(SENHA_DEMO, 10);
  async function garantirUsuario(email: string, name: string, role: "OWNER" | "BROKER") {
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: { name, email, passwordHash: senhaHash, active: true },
    });
    const membro = await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId, userId: user.id } },
      update: {},
      create: { organizationId, userId: user.id, role, status: "ACTIVE" },
    });
    return { userId: user.id, membershipId: membro.id };
  }
  const corretor1 = await garantirUsuario("corretor1@boccia-demo.syntaks.com.br", "Marcos Vinícius", "BROKER");
  const corretor2 = await garantirUsuario("corretor2@boccia-demo.syntaks.com.br", "Beatriz Lima", "BROKER");
  const corretor3 = await garantirUsuario("corretor3@boccia-demo.syntaks.com.br", "Diego Fernandes", "BROKER");
  const corretores = [corretor1, corretor2, corretor3];
  const admin = corretor1;

  // ---------------- Imóveis ----------------
  // Contador por categoria de foto — faz cada imóvel usar um arquivo
  // diferente dentro da mesma categoria (ex: 1º "casa" pega casa1.jpg, o
  // 2º pega casa2.jpg), em vez de repetir sempre a primeira foto.
  const contadorFoto: Record<keyof typeof ARQUIVOS_FOTO, number> = { sala: 0, casa: 0, predio: 0, cozinha: 0, quarto: 0 };
  const imoveisCriados: { id: string; titulo: string; finalidade: DadosImovel["finalidade"] }[] = [];
  for (const dados of IMOVEIS) {
    const imovel = await prisma.property.create({
      data: {
        organizationId,
        title: dados.titulo,
        type: dados.tipo,
        purpose: dados.finalidade,
        status: dados.status ?? "AVAILABLE",
        isFeatured: dados.destaque ?? false,
        neighborhood: dados.bairro,
        city: "São Paulo",
        state: "SP",
        price: dados.preco ?? null,
        rentPrice: dados.precoAluguel ?? null,
        bedrooms: dados.quartos ?? null,
        bathrooms: dados.banheiros ?? null,
        parkingSpots: dados.vagas ?? null,
        privateArea: dados.area ?? null,
        description: `${dados.titulo}, bairro ${dados.bairro}. Imóvel de demonstração (conteúdo fictício para apresentação do produto).`,
      },
      select: { id: true },
    });
    for (let i = 0; i < dados.fotos.length; i++) {
      const categoria = dados.fotos[i];
      const lista = ARQUIVOS_FOTO[categoria];
      const arquivo = lista[contadorFoto[categoria] % lista.length];
      contadorFoto[categoria]++;
      await prisma.media.create({
        data: {
          organizationId,
          propertyId: imovel.id,
          type: "PHOTO",
          url: urlPorArquivo.get(arquivo)!,
          isCover: i === 0,
          order: i,
        },
      });
    }
    imoveisCriados.push({ id: imovel.id, titulo: dados.titulo, finalidade: dados.finalidade });
  }
  console.log(`${imoveisCriados.length} imóveis criados com fotos.`);

  // ---------------- Clientes ----------------
  const clientesCriados: { id: string; nome: string }[] = [];
  for (let i = 0; i < CLIENTES.length; i++) {
    const nome = CLIENTES[i];
    const pessoa = await prisma.person.create({
      data: {
        organizationId,
        name: nome,
        email: `cliente${i + 1}@boccia-demo.syntaks.com.br`,
        emailNormalized: `cliente${i + 1}@boccia-demo.syntaks.com.br`,
        phone: `(11) 99000-${String(1000 + i).slice(-4)}`,
        phoneNormalized: `1199000${String(1000 + i).slice(-4)}`,
        roles: ["LEAD"],
      },
      select: { id: true, name: true },
    });
    clientesCriados.push({ id: pessoa.id, nome: pessoa.name });
  }
  console.log(`${clientesCriados.length} clientes criados.`);

  // ---------------- Negociações (PropertyInterest) ----------------
  const MAPA_PARA_PIPELINE_STAGE: Record<Cenario["stage"], "NEW_LEAD" | "CONTACTED" | "VISIT_SCHEDULED" | "PROPOSAL" | "CLOSED" | "LOST"> = {
    INTERESTED: "CONTACTED",
    VISIT_SCHEDULED: "VISIT_SCHEDULED",
    VISITED: "VISIT_SCHEDULED",
    PROPOSAL: "PROPOSAL",
    WON: "CLOSED",
    REJECTED: "LOST",
  };
  type Cenario = { imovelIdx: number; clienteIdx: number; stage: "INTERESTED" | "VISIT_SCHEDULED" | "VISITED" | "PROPOSAL" | "WON" | "REJECTED"; corretor: typeof admin };
  const cenarios: Cenario[] = [
    { imovelIdx: 0, clienteIdx: 0, stage: "INTERESTED", corretor: corretor1 },
    { imovelIdx: 12, clienteIdx: 1, stage: "INTERESTED", corretor: corretor2 },
    { imovelIdx: 2, clienteIdx: 2, stage: "VISIT_SCHEDULED", corretor: corretor1 },
    { imovelIdx: 13, clienteIdx: 3, stage: "VISIT_SCHEDULED", corretor: corretor3 },
    { imovelIdx: 14, clienteIdx: 4, stage: "VISITED", corretor: corretor2 },
    { imovelIdx: 8, clienteIdx: 5, stage: "PROPOSAL", corretor: corretor1 },
    { imovelIdx: 5, clienteIdx: 6, stage: "WON", corretor: corretor3 },
    { imovelIdx: 9, clienteIdx: 7, stage: "REJECTED", corretor: corretor2 },
  ];
  const stageOrder: Cenario["stage"][] = ["INTERESTED", "VISIT_SCHEDULED", "VISITED", "PROPOSAL", "WON"];

  let negociacoesCriadas = 0;
  let atividadesCriadas = 0;

  for (const cenario of cenarios) {
    const imovel = imoveisCriados[cenario.imovelIdx];
    const cliente = clientesCriados[cenario.clienteIdx];
    const finalStage = cenario.stage;
    const ehGanho = finalStage === "WON";
    const ehPerdido = finalStage === "REJECTED";

    const interesse = await prisma.propertyInterest.create({
      data: {
        organizationId,
        personId: cliente.id,
        propertyId: imovel.id,
        stage: finalStage,
        responsibleMemberId: cenario.corretor.membershipId,
        ...(ehGanho ? { closedAt: diasAtras(2), closedValue: 1650000, commissionValue: 82500 } : {}),
        ...(ehPerdido ? { closedAt: diasAtras(1), lostReason: "CLIENT_GAVE_UP" as const } : {}),
      },
      select: { id: true },
    });
    negociacoesCriadas++;

    await prisma.person.update({
      where: { id: cliente.id },
      data: {
        pipelineStage: MAPA_PARA_PIPELINE_STAGE[finalStage],
        assignedMemberId: cenario.corretor.membershipId,
        responsibleMemberId: cenario.corretor.membershipId,
      },
    });

    let previousStage: string | null = null;
    const passos = ehPerdido ? ["INTERESTED", "REJECTED"] : stageOrder.slice(0, stageOrder.indexOf(finalStage) + 1);
    for (let passo = 0; passo < passos.length; passo++) {
      await prisma.propertyInterestStageHistory.create({
        data: {
          organizationId,
          propertyInterestId: interesse.id,
          previousStage: previousStage as never,
          newStage: passos[passo] as never,
          changedAt: diasAtras(passos.length - passo),
          changedByMemberId: cenario.corretor.membershipId,
        },
      });
      previousStage = passos[passo];
    }

    if (ehGanho) {
      const participante = await prisma.propertyInterestParticipant.create({
        data: { organizationId, propertyInterestId: interesse.id, memberId: cenario.corretor.membershipId, allocationValue: 82500 },
        select: { id: true },
      });
      await prisma.propertyInterestParticipantPayment.create({
        data: { organizationId, participantId: participante.id, amount: 40000, paidAt: diasAtras(1), createdByMemberId: admin.membershipId },
      });
    }

    if (["VISIT_SCHEDULED", "VISITED", "PROPOSAL", "WON"].includes(finalStage)) {
      const jaVisitou = finalStage !== "VISIT_SCHEDULED";
      await prisma.scheduledActivity.create({
        data: {
          organizationId,
          type: "VISIT",
          propertyInterestId: interesse.id,
          personId: cliente.id,
          propertyId: imovel.id,
          scheduledAt: jaVisitou ? diasAtras(3) : diasAFrente(2),
          status: jaVisitou ? "COMPLETED" : "SCHEDULED",
          createdByMemberId: cenario.corretor.membershipId,
        },
      });
      atividadesCriadas++;
    }
  }

  for (let i = 0; i < 2 && i < clientesCriados.length - 8; i++) {
    const cliente = clientesCriados[8 + i];
    const corretor = corretores[i % corretores.length];
    await prisma.scheduledActivity.create({
      data: {
        organizationId,
        type: "FOLLOW_UP",
        subject: "Retornar contato sobre interesse em imóvel",
        personId: cliente.id,
        scheduledAt: diasAFrente(1 + i),
        status: "SCHEDULED",
        createdByMemberId: corretor.membershipId,
        notes: "Follow-up de primeiro contato (dado fictício de demonstração).",
      },
    });
    atividadesCriadas++;
  }

  console.log(`${negociacoesCriadas} negociações criadas.`);
  console.log(`${atividadesCriadas} atividades criadas.`);
  console.log("Conteúdo de demonstração da Boccia populado com sucesso.");
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
