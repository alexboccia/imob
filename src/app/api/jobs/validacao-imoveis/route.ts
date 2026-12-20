import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import {
  processarOrganizacoesComAutomacaoAtiva,
  enviarLembretesPendentes,
  expirarSolicitacoesVencidas,
} from "@/lib/validacao-imovel/servico";

// =======================================================================
// Processamento periódico de validação de imóveis (Fase 145-D)
// =======================================================================
// NÃO existe cron/worker neste projeto — esta rota é o PROCESSAMENTO em
// si, protegida por segredo, pronta para ser chamada periodicamente. O
// disparo de verdade depende de UMA ação fora do código: configurar um
// "Scheduled Job" no painel da DigitalOcean App Platform apontando para
// esta rota (ou um agendador externo autenticado), com
// VALIDACAO_IMOVEIS_CRON_SECRET no header `x-cron-secret`. Ver
// RELATORIO.md da Fase 145 para o procedimento exato e a comparação de
// alternativas.
//
// Comparação em tempo constante (timingSafeEqual) contra o segredo
// configurado — nunca `===` numa string vinda de fora, que vaza o
// tamanho do prefixo correto por tempo de resposta.
function segredoValido(req: NextRequest): boolean {
  const esperado = process.env.VALIDACAO_IMOVEIS_CRON_SECRET;
  if (!esperado) return false;
  const recebido = req.headers.get("x-cron-secret");
  if (!recebido) return false;
  const bufEsperado = Buffer.from(esperado);
  const bufRecebido = Buffer.from(recebido);
  if (bufEsperado.length !== bufRecebido.length) return false;
  return timingSafeEqual(bufEsperado, bufRecebido);
}

export async function POST(req: NextRequest) {
  if (!segredoValido(req)) {
    return NextResponse.json({ erro: "Não autorizado." }, { status: 401 });
  }

  const agora = new Date();
  try {
    const [resultadosOrganizacoes, lembretes, expiracao] = await Promise.all([
      processarOrganizacoesComAutomacaoAtiva(agora),
      enviarLembretesPendentes(agora),
      expirarSolicitacoesVencidas(agora),
    ]);

    const resumo = {
      organizacoesProcessadas: resultadosOrganizacoes.length,
      lotesCriados: resultadosOrganizacoes.reduce((soma, r) => soma + r.lotesCriados, 0),
      imoveisIncluidos: resultadosOrganizacoes.reduce((soma, r) => soma + r.imoveisIncluidos, 0),
      organizacoesComErro: resultadosOrganizacoes.filter((r) => r.erro).length,
      lembretesEnviados: lembretes.lembretesEnviados,
      solicitacoesExpiradas: expiracao.expiradas,
    };

    logger.info("Processamento periódico de validação de imóveis concluído", {
      modulo: "validacao-imovel",
      ...resumo,
    });

    return NextResponse.json({ ok: true, ...resumo });
  } catch (erro) {
    logger.error("Falha no processamento periódico de validação de imóveis", erro, {
      modulo: "validacao-imovel",
    });
    return NextResponse.json({ ok: false, erro: "Falha no processamento." }, { status: 500 });
  }
}
