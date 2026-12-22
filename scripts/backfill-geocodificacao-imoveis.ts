// Backfill pontual: geocodifica (via Nominatim, mesmo serviço do botão
// "Buscar coordenadas" e do fallback automático recém-adicionado a
// criarImovel/atualizarImovel) todo imóvel que já existe sem latitude
// OU longitude — a geocodificação automática só se aplica a partir de
// agora, no próximo salvamento; este script corrige o que já existia
// antes dela.
//
// Idempotente (pula quem já tem as duas coordenadas) — seguro rodar mais
// de uma vez. Respeita o limite de 1 req/s do Nominatim entre imóveis
// (não só dentro da cascata de um mesmo imóvel), então é lento de
// propósito: para um catálogo grande, pode levar minutos.
//
// Por padrão roda em modo DRY RUN (só relata o que encontraria e faria,
// sem gravar nada). Para gravar de verdade:
//   APLICAR=true npx tsx scripts/backfill-geocodificacao-imoveis.ts
//
// Para escopar a uma única organização (pelo slug) em vez de todas:
//   ORG_SLUG=boccia APLICAR=true npx tsx scripts/backfill-geocodificacao-imoveis.ts
//
// Produção: só sob a mesma autorização controlada já usada para scripts
// de produção neste projeto (ver reconciliar-planos-p9.ts) — nunca
// automatizado, sempre rodado manualmente por quem administra o
// ambiente, com DATABASE_URL de produção já exportada na própria sessão
// (nunca colada em chat, nunca neste arquivo).
import { config } from "dotenv";
import path from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { geocodificarEndereco } from "@/lib/geocoding";

config({ path: path.resolve(__dirname, "..", ".env"), override: false });

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

const APLICAR = process.env.APLICAR === "true";
const ORG_SLUG = process.env.ORG_SLUG;

function aguardar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  if (ORG_SLUG) {
    const org = await prisma.organization.findUnique({ where: { slug: ORG_SLUG }, select: { id: true } });
    if (!org) throw new Error(`Organização com slug "${ORG_SLUG}" não encontrada.`);
  }

  const imoveis = await prisma.property.findMany({
    where: {
      OR: [{ latitude: null }, { longitude: null }],
      archivedAt: null,
      ...(ORG_SLUG ? { organization: { slug: ORG_SLUG } } : {}),
    },
    select: {
      id: true,
      organizationId: true,
      title: true,
      street: true,
      number: true,
      neighborhood: true,
      city: true,
      state: true,
      organization: { select: { slug: true, name: true, settings: { select: { email: true } } } },
    },
    orderBy: { organizationId: "asc" },
  });

  // Mesmo userAgent que geocodificarEndereco resolveria sozinho via
  // buscarConfiguracaoContato — mas essa função usa unstable_cache, que
  // exige o runtime do Next e quebra num script standalone. Resolvido
  // aqui, por organização, com os mesmos dados já buscados acima.
  const userAgentPorOrganizacao = new Map<string, string>();
  function userAgentDaOrganizacao(org: { name: string; settings: { email: string | null } | null }) {
    const existente = userAgentPorOrganizacao.get(org.name);
    if (existente) return existente;
    const email = org.settings?.email;
    const contatoValido = email && email !== "contato@example.com" ? email : null;
    const userAgent = contatoValido
      ? `${org.name} (${contatoValido})`
      : `${org.name} - sistema de gestão imobiliária`;
    userAgentPorOrganizacao.set(org.name, userAgent);
    return userAgent;
  }

  console.log(
    `Modo: ${APLICAR ? "APLICAR (grava de verdade)" : "DRY RUN (só relata)"} | ` +
      `Escopo: ${ORG_SLUG ?? "todas as organizações"} | ` +
      `${imoveis.length} imóvel(is) sem coordenadas encontrado(s).`
  );

  let geocodificados = 0;
  let semResultado = 0;
  let erros = 0;

  for (let i = 0; i < imoveis.length; i++) {
    const imovel = imoveis[i];
    if (i > 0) await aguardar(1100); // 1 req/s do Nominatim, entre IMÓVEIS

    const rotulo = `[${i + 1}/${imoveis.length}] org=${imovel.organization.slug} imóvel=${imovel.id} "${imovel.title}"`;

    try {
      // Retry com backoff maior: o Nominatim público, fora da cadência de
      // 1 req/s dentro de uma mesma consulta, às vezes aplica um
      // bloqueio temporário quando detecta uso automatizado em rajada —
      // observado empiricamente rodando este script (11 sucessos
      // seguidos, depois falhas consecutivas). Uma pausa mais longa
      // antes de tentar de novo costuma já resolver; dois imóveis
      // consecutivos falhando de verdade (não só "não encontrado") é
      // sinal de bloqueio real, não de endereço ruim.
      let resultado: { latitude: number; longitude: number } | null = null;
      let ultimoErro: unknown;
      for (let tentativa = 0; tentativa < 3; tentativa++) {
        if (tentativa > 0) {
          console.log(`${rotulo} — tentativa ${tentativa + 1}, aguardando 5s...`);
          await aguardar(5000);
        }
        try {
          resultado = await geocodificarEndereco(
            {
              logradouro: imovel.street ?? "",
              numero: imovel.number ?? "",
              bairro: imovel.neighborhood ?? "",
              cidade: imovel.city,
              estado: imovel.state,
            },
            imovel.organizationId,
            userAgentDaOrganizacao(imovel.organization)
          );
          ultimoErro = undefined;
          break;
        } catch (erro) {
          ultimoErro = erro;
        }
      }
      if (ultimoErro) throw ultimoErro;

      if (!resultado) {
        semResultado++;
        console.log(`${rotulo} — endereço não encontrado, pulado.`);
        continue;
      }

      console.log(
        `${rotulo} — coordenadas encontradas: ${resultado.latitude}, ${resultado.longitude}` +
          (APLICAR ? "" : " (dry run, não gravado)")
      );

      if (APLICAR) {
        await prisma.property.update({
          where: { id: imovel.id },
          data: { latitude: resultado.latitude, longitude: resultado.longitude },
        });
      }
      geocodificados++;
    } catch (erro) {
      erros++;
      console.error(`${rotulo} — ERRO:`, erro instanceof Error ? erro.message : erro);
    }
  }

  console.log(
    `\nResumo: ${geocodificados} geocodificado(s)${APLICAR ? "" : " (dry run)"}, ` +
      `${semResultado} sem resultado, ${erros} com erro, de ${imoveis.length} total.`
  );
  if (!APLICAR && imoveis.length > 0) {
    console.log('Nada foi gravado — rode de novo com APLICAR=true para persistir.');
  }
}

main()
  .catch((erro) => {
    console.error(erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
