import { Resend } from "resend";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { EXPIRACAO_VALIDACAO_DIAS } from "@/lib/validacao-imovel/token";

let clienteResend: Resend | null = null;

function obterCliente() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  if (!clienteResend) {
    clienteResend = new Resend(apiKey);
  }
  return clienteResend;
}

// Fase P.10 — remetente próprio por Organization (OrganizationEmailDomain),
// só quando status=ACTIVE (V1 nunca chama a API de domínio do Resend, o
// status é setado manualmente pelo Platform Operator — ver comentário do
// model no schema). Em QUALQUER outro caso (sem linha, PENDING/VERIFIED/
// FAILED, ou RESEND_FROM_EMAIL também ausente) cai no remetente global —
// nunca quebra envio existente (P.10.6.4). OrganizationEmailDomain está
// fora de TENANT_SCOPED_MODELS, então esta consulta funciona com o
// `organizationId` explícito abaixo sem nenhum bypass.
async function resolverRemetente(organizationId: string): Promise<string | null> {
  const emailDomain = await prisma.organizationEmailDomain.findUnique({
    where: { organizationId },
    select: { status: true, fromName: true, fromAddress: true },
  });
  if (emailDomain?.status === "ACTIVE") {
    return `${emailDomain.fromName} <${emailDomain.fromAddress}>`;
  }
  return process.env.RESEND_FROM_EMAIL ?? null;
}

export async function enviarEmailContato({
  organizationId,
  para,
  nomeLead,
  emailLead,
  telefoneLead,
  mensagem,
  imovelTitulo,
  avisoConflitoDedup,
}: {
  organizationId: string;
  para: string;
  nomeLead: string;
  emailLead: string | null;
  telefoneLead: string | null;
  mensagem: string;
  imovelTitulo?: string;
  // true quando a deduplicação de leads (src/lib/person-dedup.ts) detectou
  // conflito de identidade (e-mail bate numa Person, telefone bate em
  // outra) e por isso não vinculou este contato a nenhum Person/Interaction.
  //
  // Fase 24 — o contato NÃO depende mais deste e-mail para existir: ele
  // está salvo como captação pendente antes do envio. O aviso deixou de
  // ser um pedido de socorro e virou o que sempre deveria ter sido — a
  // indicação de onde concluir o trabalho.
  // Nunca inclui ID interno nenhum, só o aviso.
  avisoConflitoDedup?: boolean;
}) {
  // Fase 126 — organização demo (vitrine pública) nunca dispara e-mail real:
  // quem preenche o formulário de contato ali é só visitante testando o
  // produto, não um lead de verdade para o dono da organização.
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { isDemo: true },
  });
  if (organization?.isDemo) {
    logger.info("Organização demo — e-mail de contato não foi enviado", {
      modulo: "email",
    });
    return;
  }

  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — e-mail de contato não foi enviado", {
      modulo: "email",
    });
    return;
  }

  const remetente = await resolverRemetente(organizationId);
  if (!remetente) {
    logger.warn("RESEND_FROM_EMAIL não configurado — e-mail de contato não foi enviado", {
      modulo: "email",
    });
    return;
  }

  const assunto = imovelTitulo
    ? `Novo contato sobre: ${imovelTitulo}`
    : "Novo contato pelo site";

  const linhas = [
    `Nome: ${nomeLead}`,
    emailLead ? `E-mail: ${emailLead}` : null,
    telefoneLead ? `Telefone: ${telefoneLead}` : null,
    imovelTitulo ? `Imóvel: ${imovelTitulo}` : null,
    "",
    "Mensagem:",
    mensagem,
    avisoConflitoDedup
      ? "\nEste contato corresponde a mais de um cliente cadastrado, então não foi vinculado automaticamente. Ele está guardado em Contatos a identificar, no painel, esperando a escolha do cliente correto."
      : null,
  ].filter((linha): linha is string => linha !== null);

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      replyTo: emailLead || undefined,
      subject: assunto,
      text: linhas.join("\n"),
    });
  } catch (erro) {
    // Nunca passar nomeLead/emailLead/telefoneLead/mensagem como contexto
    // aqui — logger.error só encaminha pra Sentry os campos da allowlist
    // (ver src/lib/logger.ts), então nem vale a pena tentar.
    logger.error("Falha ao enviar e-mail de contato", erro, { modulo: "email" });
  }
}

// Diferente de enviarEmailContato: aqui o chamador (Create Organization,
// src/app/platform/organizations/nova/actions.ts) TRATA o resultado
// explicitamente — se `enviado: false`, mostra o link de convite na tela
// pra cópia manual, em vez de deixar o convite silenciosamente sem
// ninguém saber que ele nunca chegou. Ver plano, decisão #6.
export async function enviarEmailConviteOwner({
  organizationId,
  para,
  nomeOrganizacao,
  linkConvite,
}: {
  organizationId: string;
  para: string;
  nomeOrganizacao: string;
  linkConvite: string;
}): Promise<{ enviado: boolean }> {
  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — e-mail de convite não foi enviado", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const remetente = await resolverRemetente(organizationId);
  if (!remetente) {
    logger.warn("RESEND_FROM_EMAIL não configurado — e-mail de convite não foi enviado", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const linhas = [
    `Você foi convidado a administrar "${nomeOrganizacao}" no Syntaks.`,
    "",
    "Defina sua senha e ative sua conta pelo link abaixo:",
    linkConvite,
    "",
    "Este link expira em 7 dias e só pode ser usado uma vez.",
  ];

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      subject: "Bem-vindo ao Syntaks — configure sua conta",
      text: linhas.join("\n"),
    });
    return { enviado: true };
  } catch (erro) {
    // Nunca logar o linkConvite (contém o token bruto) como contexto.
    logger.error("Falha ao enviar e-mail de convite", erro, { modulo: "email" });
    return { enviado: false };
  }
}

// =======================================================================
// Convite de membro (Fase 25)
// =======================================================================
// Separado de enviarEmailConviteOwner porque a mensagem é outra: aqui
// existe quem convidou e existe um papel na equipe, e o destinatário
// pode já ter conta. O que os dois compartilham é o essencial:
// NENHUMA SENHA no corpo, link de uso único, prazo declarado.
export async function enviarEmailConviteMembro({
  organizationId,
  para,
  nomeOrganizacao,
  nomeQuemConvidou,
  linkConvite,
  jaTemConta,
}: {
  organizationId: string;
  para: string;
  nomeOrganizacao: string;
  // Quem convidou aparece porque um convite sem remetente humano parece
  // phishing — é a informação que permite ao destinatário reconhecer
  // que o e-mail era esperado.
  nomeQuemConvidou: string;
  linkConvite: string;
  jaTemConta: boolean;
}): Promise<{ enviado: boolean }> {
  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — convite de membro não foi enviado", {
      organizationId,
      modulo: "email",
    });
    return { enviado: false };
  }

  const remetente = await resolverRemetente(organizationId);
  if (!remetente) {
    logger.warn("RESEND_FROM_EMAIL não configurado — convite de membro não foi enviado", {
      organizationId,
      modulo: "email",
    });
    return { enviado: false };
  }

  const linhas = [
    `${nomeQuemConvidou} convidou você para a equipe de "${nomeOrganizacao}" no Syntaks.`,
    "",
    jaTemConta
      ? "Você já tem uma conta no Syntaks. Aceite o convite pelo link abaixo — sua senha continua a mesma:"
      : "Crie sua senha e ative sua conta pelo link abaixo:",
    linkConvite,
    "",
    "Este link expira em 7 dias e só pode ser usado uma vez.",
  ];

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      subject: `Convite para a equipe de ${nomeOrganizacao} — Syntaks`,
      text: linhas.join("\n"),
    });
    return { enviado: true };
  } catch (erro) {
    // NUNCA logar linkConvite: ele contém o token bruto.
    logger.error("Falha ao enviar convite de membro", erro, {
      organizationId,
      modulo: "email",
    });
    return { enviado: false };
  }
}

// =======================================================================
// Recuperação de senha (Fase 25)
// =======================================================================
// Sem organizationId: a senha é do User, global. Usar o remetente de uma
// organização aqui criaria uma dependência perigosa — a recuperação de
// quem é membro de duas imobiliárias passaria a depender de qual delas
// foi escolhida, e o e-mail revelaria ao destinatário de qual conta se
// trata antes mesmo de ele provar identidade. Remetente global, sempre.
export async function enviarEmailRecuperacaoSenha({
  para,
  linkRedefinicao,
}: {
  para: string;
  linkRedefinicao: string;
}): Promise<{ enviado: boolean }> {
  const cliente = obterCliente();
  if (!cliente) {
    // Sem e-mail do destinatário no log: quem pediu recuperação é PII, e
    // este aviso é sobre CONFIGURAÇÃO, não sobre a pessoa.
    logger.warn("RESEND_API_KEY não configurada — recuperação de senha não foi enviada", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const remetente = process.env.RESEND_FROM_EMAIL ?? null;
  if (!remetente) {
    logger.warn("RESEND_FROM_EMAIL não configurado — recuperação de senha não foi enviada", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const linhas = [
    "Recebemos um pedido para redefinir a senha da sua conta no Syntaks.",
    "",
    "Escolha uma nova senha pelo link abaixo:",
    linkRedefinicao,
    "",
    "Este link expira em 60 minutos e só pode ser usado uma vez.",
    "",
    "Se você não pediu isso, ignore este e-mail: sua senha continua a mesma.",
  ];

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      subject: "Redefinir sua senha — Syntaks",
      text: linhas.join("\n"),
    });
    return { enviado: true };
  } catch (erro) {
    // NUNCA logar linkRedefinicao nem o e-mail do destinatário.
    logger.error("Falha ao enviar e-mail de recuperação de senha", erro, {
      modulo: "email",
    });
    return { enviado: false };
  }
}

// =======================================================================
// Cadastro de imobiliária (Fase 26)
// =======================================================================
// Sem organizationId — a organização AINDA NÃO EXISTE, e é justamente
// esse o ponto do fluxo: o link deste e-mail é o que prova posse da
// identidade antes de qualquer tenant nascer. Remetente global, sempre.
export async function enviarEmailCadastroImobiliaria({
  para,
  nomeImobiliaria,
  linkCadastro,
}: {
  para: string;
  nomeImobiliaria: string;
  linkCadastro: string;
}): Promise<{ enviado: boolean }> {
  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — cadastro de imobiliária não foi enviado", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const remetente = process.env.RESEND_FROM_EMAIL ?? null;
  if (!remetente) {
    logger.warn("RESEND_FROM_EMAIL não configurado — cadastro de imobiliária não foi enviado", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const linhas = [
    `Recebemos um pedido para criar a conta de "${nomeImobiliaria}" no Syntaks.`,
    "",
    "Confirme pelo link abaixo para ativar sua conta e entrar:",
    linkCadastro,
    "",
    "Este link expira em 24 horas e só pode ser usado uma vez.",
    "",
    "Se você não pediu isso, ignore este e-mail: nada foi criado.",
  ];

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      subject: "Confirme o cadastro da sua imobiliária — Syntaks",
      text: linhas.join("\n"),
    });
    return { enviado: true };
  } catch (erro) {
    // NUNCA logar linkCadastro (contém o token bruto) nem o destinatário.
    logger.error("Falha ao enviar e-mail de cadastro de imobiliária", erro, {
      modulo: "email",
    });
    return { enviado: false };
  }
}

// Lead do site institucional (Etapa D do briefing comercial Syntaks,
// src/app/institucional/). Sem organizationId (não é formulário de
// nenhuma imobiliária cliente) — destino é INSTITUTIONAL_LEADS_EMAIL,
// não há CRM/destino comercial definido ainda (ver
// docs/comercial/00-diagnostico-produto.md). `enviado: false` nunca é
// tratado como "lead perdido" silenciosamente pelo chamador — ver
// institucional/actions.ts.
export async function enviarEmailLeadInstitucional({
  nome,
  email,
  whatsapp,
  nomeImobiliaria,
}: {
  nome: string;
  email: string;
  whatsapp: string;
  nomeImobiliaria: string;
}): Promise<{ enviado: boolean }> {
  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — lead institucional não foi enviado", {
      modulo: "email",
    });
    return { enviado: false };
  }

  const remetente = process.env.RESEND_FROM_EMAIL ?? null;
  const destino = process.env.INSTITUTIONAL_LEADS_EMAIL ?? null;
  if (!remetente || !destino) {
    logger.warn(
      "RESEND_FROM_EMAIL ou INSTITUTIONAL_LEADS_EMAIL não configurado — lead institucional não foi enviado",
      { modulo: "email" }
    );
    return { enviado: false };
  }

  const linhas = [
    `Nome: ${nome}`,
    `E-mail: ${email}`,
    `WhatsApp: ${whatsapp}`,
    `Imobiliária: ${nomeImobiliaria}`,
    "",
    "Origem: formulário \"Agendar demonstração\" — syntaks.com.br",
  ];

  try {
    await cliente.emails.send({
      from: remetente,
      to: destino,
      replyTo: email,
      subject: `Nova solicitação de demonstração — ${nomeImobiliaria}`,
      text: linhas.join("\n"),
    });
    return { enviado: true };
  } catch (erro) {
    logger.error("Falha ao enviar e-mail de lead institucional", erro, { modulo: "email" });
    return { enviado: false };
  }
}

// =======================================================================
// Validação periódica de imóveis pelos proprietários (Fase 145)
// =======================================================================
// Única função de e-mail deste arquivo que precisa checar `isDemo`
// explicitamente além de enviarEmailContato — não existe guard central
// automático (ver comentário daquela função): cada função de envio
// decide por si. A organização Demo pode gerar o lote e o link
// normalmente (para demonstrar o fluxo), só o envio de e-mail real é
// recusado.
//
// HTML simples, com tabela/inline styles (compatibilidade ampla de
// clientes de e-mail) — deliberadamente SEM as cores `oklch()` do tema
// da organização (src/lib/branding/temas.ts): esse formato de cor não
// tem suporte confiável em clientes de e-mail (Outlook em particular),
// e usá-lo arriscaria o botão ficar preto/invisível em vez de na cor da
// marca. O logotipo (quando configurado) é a identidade visual que
// efetivamente atravessa para o e-mail; a cor do botão é fixa.
export async function enviarEmailValidacaoImovel({
  organizationId,
  para,
  nomeProprietario,
  quantidadeImoveis,
  link,
}: {
  organizationId: string;
  para: string;
  nomeProprietario: string;
  quantidadeImoveis: number;
  link: string;
}): Promise<{ enviado: boolean; motivo?: "demo" | "sem_api_key" | "sem_remetente" | "falha_envio" }> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { isDemo: true, name: true },
  });
  if (organization?.isDemo) {
    logger.info("Organização demo — e-mail de validação de imóvel não foi enviado", {
      modulo: "email",
    });
    // Fase 145.1 — `motivo: "demo"` distingue "não enviei de propósito,
    // a organização é Demo" de uma falha real (chamador trata os dois
    // de forma diferente: Demo avança o status como se tivesse enviado,
    // pra permitir simular o fluxo completo com dados fictícios; falha
    // real continua indo para FALHA_ENVIO).
    return { enviado: false, motivo: "demo" };
  }

  const cliente = obterCliente();
  if (!cliente) {
    logger.warn("RESEND_API_KEY não configurada — e-mail de validação de imóvel não foi enviado", {
      modulo: "email",
    });
    return { enviado: false, motivo: "sem_api_key" };
  }

  const remetente = await resolverRemetente(organizationId);
  if (!remetente) {
    logger.warn(
      "RESEND_FROM_EMAIL não configurado — e-mail de validação de imóvel não foi enviado",
      { modulo: "email" }
    );
    return { enviado: false, motivo: "sem_remetente" };
  }

  const settings = await prisma.organizationSettings.findUnique({
    where: { organizationId },
    select: { logoUrl: true },
  });

  const nomeImobiliaria = organization?.name ?? "sua imobiliária";
  const quantidadeTexto =
    quantidadeImoveis === 1 ? "1 imóvel que precisa" : `${quantidadeImoveis} imóveis que precisam`;

  const linhasTexto = [
    `Olá, ${nomeProprietario}.`,
    "",
    `Estamos realizando uma atualização periódica de nossa carteira de imóveis para garantir que seus anúncios permaneçam com informações corretas.`,
    "",
    `Você possui ${quantidadeTexto} de confirmação.`,
    "",
    "Acesse o link abaixo para confirmar a disponibilidade, os valores e as características dos seus imóveis:",
    link,
    "",
    "Caso alguma informação tenha mudado, você poderá solicitar sua atualização. Nossa equipe analisará as alterações antes de atualizar os anúncios.",
    "",
    `Este link é pessoal, expira em ${EXPIRACAO_VALIDACAO_DIAS} dias e pode ser usado uma única vez.`,
    "",
    "Agradecemos sua colaboração.",
    `Equipe ${nomeImobiliaria}.`,
  ];

  const logoHtml = settings?.logoUrl
    ? `<img src="${settings.logoUrl}" alt="${escaparHtml(nomeImobiliaria)}" height="40" style="height:40px;width:auto;display:block;margin:0 0 24px;" />`
    : `<p style="margin:0 0 24px;font-size:18px;font-weight:700;color:#0f172a;">${escaparHtml(nomeImobiliaria)}</p>`;

  const html = `
    <div style="background:#f8fafc;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
      <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
        ${logoHtml}
        <p style="margin:0 0 16px;font-size:15px;color:#0f172a;">Olá, ${escaparHtml(nomeProprietario)}.</p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">
          Estamos realizando uma atualização periódica de nossa carteira de imóveis para garantir que seus anúncios permaneçam com informações corretas.
        </p>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#334155;">
          Você possui <strong>${quantidadeTexto}</strong> de confirmação.
        </p>
        <a href="${link}" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;margin:0 0 24px;">
          Confirmar informações dos meus imóveis
        </a>
        <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#64748b;">
          Caso alguma informação tenha mudado, você poderá solicitar sua atualização. Nossa equipe analisará as alterações antes de atualizar os anúncios.
        </p>
        <p style="margin:0 0 24px;font-size:12px;color:#94a3b8;">
          Este link é pessoal, expira em ${EXPIRACAO_VALIDACAO_DIAS} dias e pode ser usado uma única vez.
        </p>
        <p style="margin:0;font-size:13px;color:#334155;">
          Agradecemos sua colaboração.<br />Equipe ${escaparHtml(nomeImobiliaria)}.
        </p>
      </div>
    </div>
  `;

  try {
    await cliente.emails.send({
      from: remetente,
      to: para,
      subject: `Confirme as informações dos seus imóveis — ${nomeImobiliaria}`,
      text: linhasTexto.join("\n"),
      html,
    });
    return { enviado: true };
  } catch (erro) {
    // Nunca logar `link` (contém o token bruto) como contexto.
    logger.error("Falha ao enviar e-mail de validação de imóvel", erro, { modulo: "email" });
    return { enviado: false, motivo: "falha_envio" };
  }
}

function escaparHtml(valor: string): string {
  return valor
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
