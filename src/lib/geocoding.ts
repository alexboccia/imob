import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/site-config";
import { buscarConfiguracaoContato } from "@/lib/configuracao-contato";
import { withOrganization } from "@/lib/tenant-context";
import { logger } from "@/lib/logger";

function aguardar(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type ParametrosEstruturados = {
  street?: string;
  county?: string;
  city?: string;
  state?: string;
};

export type EnderecoParaGeocodificar = {
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  estado: string;
};

// Busca estruturada (street/county/city/state) em vez de texto livre num
// único `q=` — testado empiricamente contra o Nominatim real: pra vários
// endereços brasileiros (ex.: ruas com nome composto, tipo "Praça ..."), a
// busca estruturada acha o logradouro certo onde a busca por texto livre
// combinando tudo numa string só retorna vazio ou casa com resultado errado
// (ex.: outro lugar de mesmo nome em cidade diferente).
async function buscarNoNominatim(
  parametros: ParametrosEstruturados,
  userAgent: string
): Promise<{ lat: string; lon: string }[] | null> {
  const qs = new URLSearchParams({
    format: "json",
    limit: "1",
    countrycodes: "br",
    ...Object.fromEntries(
      Object.entries(parametros).filter(([, valor]) => valor)
    ),
  });
  let resposta: Response;
  try {
    resposta = await fetch(
      `https://nominatim.openstreetmap.org/search?${qs.toString()}`,
      { headers: { "User-Agent": userAgent } }
    );
  } catch {
    return null;
  }
  if (!resposta.ok) return null;
  return (await resposta.json()) as { lat: string; lon: string }[];
}

// Extraído da rota /api/admin/geocode (botão manual "Buscar coordenadas")
// para ser reutilizado também automaticamente por criarImovel/atualizarImovel
// quando o imóvel é salvo com endereço mas sem latitude/longitude — nenhuma
// mudança de comportamento para quem já usa o botão manual, que continua
// chamando a rota normalmente.
export async function geocodificarEndereco(
  endereco: EnderecoParaGeocodificar,
  organizationId: string,
  // Só usado por scripts standalone (fora do runtime do Next) que não
  // podem chamar buscarConfiguracaoContato — ela usa unstable_cache, que
  // exige o incrementalCache do Next e joga "Invariant: incrementalCache
  // missing" fora dele. Omitido (caminho normal: rota /api/admin/geocode
  // e o fallback automático em criarImovel/atualizarImovel), resolve do
  // jeito de sempre.
  userAgentPreResolvido?: string
): Promise<{ latitude: number; longitude: number } | null> {
  const { logradouro, numero, bairro, cidade, estado } = endereco;
  if (!cidade || !estado) return null;

  // Do mais específico pro mais genérico. O OpenStreetMap tem cobertura
  // desigual pelo Brasil — muita rua/bairro menor ou mais novo não está
  // indexado, o que faz o nível mais específico retornar vazio mesmo o
  // endereço existindo de verdade. Cada tentativa cai pro nível anterior
  // até achar pelo menos a cidade — só falha de verdade se nem a cidade for
  // reconhecida.
  const rua = logradouro && numero ? `${logradouro}, ${numero}` : logradouro;
  const candidatos: ParametrosEstruturados[] = [
    { street: rua, city: cidade, state: estado },
    { street: logradouro, city: cidade, state: estado },
    { county: bairro, city: cidade, state: estado },
    { city: cidade, state: estado },
  ].filter((c) => c.street || c.county || c.city);

  const vistos = new Set<string>();
  const tentativas = candidatos.filter((c) => {
    const chave = JSON.stringify(c);
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return true;
  });

  // O Nominatim exige um identificador válido (política de uso). O domínio
  // "example.com" (valor padrão até cadastrar um e-mail em Configurações) é
  // bloqueado por eles, então usamos um identificador genérico nesse caso.
  let userAgent = userAgentPreResolvido;
  if (!userAgent) {
    const [configContato, organization] = await Promise.all([
      withOrganization(organizationId, () => buscarConfiguracaoContato(organizationId)),
      prisma.organization.findUnique({ where: { id: organizationId }, select: { name: true } }),
    ]);
    const nomeOrganizacao = organization?.name ?? siteConfig.nome;
    const emailConfigurado = configContato.email || siteConfig.emailContato;
    const contatoValido =
      emailConfigurado && emailConfigurado !== "contato@example.com"
        ? emailConfigurado
        : null;
    userAgent = contatoValido
      ? `${nomeOrganizacao} (${contatoValido})`
      : `${nomeOrganizacao} - sistema de gestão imobiliária`;
  }

  let dados: { lat: string; lon: string }[] | null = null;
  for (let i = 0; i < tentativas.length; i++) {
    if (i > 0) {
      // Respeita o limite de 1 req/s do Nominatim entre tentativas.
      await aguardar(1100);
    }
    dados = await buscarNoNominatim(tentativas[i], userAgent);
    // null = falha de rede/API do Nominatim (distinto de "endereço não
    // encontrado", abaixo) — propagado como exceção pra quem chama poder
    // diferenciar as duas mensagens de erro (ver rota /api/admin/geocode).
    if (dados === null) throw new Error("Falha ao consultar o Nominatim");
    if (dados.length > 0) break;
  }

  if (!dados || dados.length === 0) return null;
  return { latitude: Number(dados[0].lat), longitude: Number(dados[0].lon) };
}

// Geocodificação automática no salvamento: só roda quando o formulário não
// trouxe coordenadas (o corretor não usou o botão manual, ou o imóvel veio
// de outra origem) e há cidade/estado suficientes para tentar. Nunca
// sobrescreve uma coordenada já existente/corrigida manualmente, e nunca
// derruba o salvamento do imóvel — falha de geocodificação (endereço não
// encontrado, Nominatim fora do ar) é best-effort, registrada em log, e o
// imóvel é salvo normalmente sem coordenadas, exatamente como hoje quando
// ninguém clica no botão.
export async function geocodificarSeNecessario(
  dados: {
    latitude?: number | null;
    longitude?: number | null;
    logradouro?: string | null;
    numero?: string | null;
    bairro?: string;
    cidade?: string;
    estado?: string;
  },
  organizationId: string
): Promise<{ latitude: number | null; longitude: number | null }> {
  if (dados.latitude != null && dados.longitude != null) {
    return { latitude: dados.latitude, longitude: dados.longitude };
  }
  // Nunca chama o Nominatim (serviço externo real) rodando sob Vitest —
  // os testes de integração exercitam criarImovel/atualizarImovel dezenas
  // de vezes, e cada um viraria uma chamada de rede real, lenta e
  // dependente de internet, sem nenhum ganho de cobertura (a lógica de
  // geocodificação tem teste próprio em geocoding.test.ts, com fetch
  // mockado). `geocodificarEndereco` continua acessível diretamente pela
  // rota /api/admin/geocode mesmo em teste, se algum dia precisar.
  if (process.env.NODE_ENV === "test") return { latitude: null, longitude: null };
  try {
    const resultado = await geocodificarEndereco(
      {
        logradouro: dados.logradouro ?? "",
        numero: dados.numero ?? "",
        bairro: dados.bairro ?? "",
        cidade: dados.cidade ?? "",
        estado: dados.estado ?? "",
      },
      organizationId
    );
    if (resultado) return resultado;
  } catch (erro) {
    logger.warn("Geocodificação automática falhou ao salvar imóvel", {
      modulo: "geocoding",
      organizationId,
      erro: erro instanceof Error ? erro.message : String(erro),
    });
  }
  return { latitude: null, longitude: null };
}
