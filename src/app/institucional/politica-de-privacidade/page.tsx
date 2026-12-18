import type { Metadata } from "next";
import { headers } from "next/headers";
import { hostnameInstitucional, normalizarHostname } from "@/lib/platform/hostname";
import { Header } from "../Header";
import { Footer } from "../Footer";

// Mesmo racional host-aware do layout.tsx pai (ver generateMetadata lá):
// indexável só sob o host institucional de verdade.
export async function generateMetadata(): Promise<Metadata> {
  const hostBruto = (await headers()).get("host");
  const host = hostBruto ? normalizarHostname(hostBruto) : null;
  const indexavel = host ? hostnameInstitucional(host) : false;

  return {
    title: "Política de Privacidade — Syntaks",
    description:
      "Política de Privacidade da Syntaks — como tratamos dados pessoais em conformidade com a LGPD.",
    robots: indexavel ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

const H2 = "mt-10 text-xl font-extrabold tracking-tight";
const H3 = "mt-6 text-base font-bold";
const P = "mt-3 leading-relaxed text-slate-600";
const UL = "mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-600";

export default function PoliticaDePrivacidadePage() {
  return (
    <div className="flex flex-col" style={{ color: "var(--syntaks-navy)" }}>
      <Header />

      <section style={{ background: `linear-gradient(180deg, var(--syntaks-soft) 0%, #fff 100%)` }}>
        <div className="mx-auto max-w-4xl px-6 py-16 text-center">
          <span
            className="inline-flex w-fit items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold"
            style={{ color: "var(--syntaks-blue)", borderColor: "#E3EAF7" }}
          >
            Legal
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">
            Política de Privacidade
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            Syntaks — Software Engineering. Versão 1.0 — Minuta de 17 de dezembro de 2026.
          </p>
        </div>
      </section>

      <section className="pb-20">
        <div className="mx-auto max-w-3xl px-6 text-sm">
          <h2 className={H2}>1. Apresentação</h2>
          <p className={P}>
            A Syntaks é uma empresa de tecnologia dedicada ao desenvolvimento de soluções de
            software para gestão empresarial, comprometida com a privacidade, a segurança das
            informações e a proteção dos dados pessoais.
          </p>
          <p className={P}>
            Esta Política de Privacidade estabelece as diretrizes relacionadas à coleta,
            utilização, armazenamento, compartilhamento e proteção de dados pessoais, em
            conformidade com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 —
            LGPD).
          </p>

          <h2 className={H2}>2. Identificação do responsável</h2>
          <ul className={UL}>
            <li>Nome comercial: Syntaks — Software Engineering.</li>
            <li>Responsável legal: [Preencher].</li>
            <li>CNPJ: [Preencher, se aplicável].</li>
            <li>Site institucional: https://syntaks.com.br.</li>
            <li>E-mail de contato: contato@syntaks.com.br.</li>
          </ul>

          <h2 className={H2}>3. Abrangência</h2>
          <p className={P}>
            Esta política aplica-se aos visitantes, usuários, clientes, potenciais clientes e
            parceiros que utilizam:
          </p>
          <ul className={UL}>
            <li>Site institucional da Syntaks.</li>
            <li>Plataforma de gestão imobiliária.</li>
            <li>Ambientes de demonstração.</li>
            <li>Canais de atendimento e suporte.</li>
            <li>Demais produtos e serviços disponibilizados pela Syntaks.</li>
          </ul>

          <h2 className={H2}>4. Dados pessoais tratados</h2>
          <p className={P}>
            A Syntaks poderá tratar, conforme a finalidade e os serviços utilizados:
          </p>

          <h3 className={H3}>4.1. Dados cadastrais e comerciais</h3>
          <ul className={UL}>
            <li>Nome completo.</li>
            <li>E-mail.</li>
            <li>Telefone.</li>
            <li>Informações profissionais.</li>
            <li>Dados da empresa ou imobiliária.</li>
            <li>CPF ou CNPJ, quando necessário à contratação.</li>
            <li>Informações relacionadas às assinaturas e aos pagamentos.</li>
          </ul>

          <h3 className={H3}>4.2. Dados de navegação</h3>
          <ul className={UL}>
            <li>Endereço IP.</li>
            <li>Tipo de navegador e dispositivo.</li>
            <li>Páginas visitadas.</li>
            <li>Datas e horários de acesso.</li>
            <li>Origem do acesso.</li>
            <li>Interações com os serviços.</li>
            <li>Registros técnicos e de segurança.</li>
          </ul>

          <h3 className={H3}>4.3. Dados inseridos na plataforma</h3>
          <p className={P}>
            Os contratantes poderão cadastrar informações relacionadas a imóveis, clientes,
            proprietários, corretores, colaboradores, visitas, negociações e comissões, conforme
            as funcionalidades contratadas.
          </p>

          <h2 className={H2}>5. Controlador e operador de dados</h2>
          <p className={P}>
            A Syntaks atua como controladora dos dados pessoais tratados para suas próprias
            finalidades administrativas, comerciais, contratuais e operacionais.
          </p>
          <p className={P}>
            Em relação aos dados pessoais inseridos na plataforma pelos corretores e imobiliárias
            contratantes, a Syntaks atua, em regra, como operadora, realizando o tratamento
            conforme as instruções legítimas dos respectivos controladores.
          </p>
          <p className={P}>
            Os contratantes são responsáveis por estabelecer as finalidades e bases legais do
            tratamento dos dados pessoais que inserem na plataforma.
          </p>
          <p className={P}>
            Essa responsabilidade não exclui as obrigações legais da Syntaks como agente de
            tratamento.
          </p>

          <h2 className={H2}>6. Finalidades do tratamento</h2>
          <p className={P}>Os dados pessoais poderão ser tratados para:</p>
          <ul className={UL}>
            <li>Disponibilizar e manter os serviços contratados.</li>
            <li>Administrar contas de usuários.</li>
            <li>Gerenciar assinaturas e pagamentos.</li>
            <li>Prestar atendimento e suporte técnico.</li>
            <li>Responder a solicitações comerciais.</li>
            <li>Melhorar a experiência de utilização.</li>
            <li>Desenvolver e aperfeiçoar funcionalidades.</li>
            <li>Monitorar a segurança dos serviços.</li>
            <li>Prevenir fraudes e acessos indevidos.</li>
            <li>Enviar comunicações relacionadas aos serviços.</li>
            <li>Realizar comunicações comerciais, quando legalmente permitido.</li>
            <li>Cumprir obrigações legais e regulatórias.</li>
            <li>Exercer regularmente direitos.</li>
          </ul>
          <p className={P}>A Syntaks não comercializa dados pessoais de seus usuários e clientes.</p>

          <h2 className={H2}>7. Bases legais</h2>
          <p className={P}>
            O tratamento de dados pessoais será realizado com fundamento nas hipóteses previstas
            na LGPD, conforme a finalidade de cada operação, incluindo:
          </p>
          <ul className={UL}>
            <li>Consentimento.</li>
            <li>Execução de contrato ou procedimentos preliminares relacionados à contratação.</li>
            <li>Cumprimento de obrigação legal ou regulatória.</li>
            <li>Legítimo interesse, observados os direitos dos titulares.</li>
            <li>Exercício regular de direitos.</li>
          </ul>

          <h2 className={H2}>8. Cookies e ferramentas de análise</h2>
          <p className={P}>
            A Syntaks poderá utilizar cookies e tecnologias semelhantes para garantir o
            funcionamento dos serviços, preservar a segurança e compreender a utilização de suas
            plataformas.
          </p>

          <h3 className={H3}>8.1. Cookies essenciais</h3>
          <p className={P}>
            São necessários para funcionalidades como autenticação, segurança, manutenção de
            sessões e funcionamento dos serviços.
          </p>

          <h3 className={H3}>8.2. Cookies analíticos</h3>
          <p className={P}>
            São utilizados para compreender o comportamento dos visitantes, identificar padrões
            de navegação e avaliar o desempenho do site.
          </p>
          <p className={P}>
            A Syntaks utiliza o Google Analytics 4, disponibilizado por meio do Google Tag
            Manager, para essa finalidade no site institucional. Essa ferramenta envolve o Google
            LLC como fornecedor externo, o que pode implicar transferência internacional de dados
            — ver seção 10.
          </p>
          <p className={P}>
            Os cookies analíticos não essenciais só são ativados mediante consentimento prévio do
            visitante, conforme detalhado na Política de Cookies.
          </p>

          <h3 className={H3}>8.3. Preferências de privacidade</h3>
          <p className={P}>
            O visitante poderá aceitar, recusar ou alterar suas preferências relacionadas aos
            cookies não essenciais, por meio dos mecanismos disponibilizados no site.
          </p>
          <p className={P}>A recusa não impedirá o acesso às funcionalidades essenciais.</p>

          <h2 className={H2}>9. Compartilhamento de dados</h2>
          <p className={P}>
            Os dados pessoais poderão ser compartilhados, quando necessário, com fornecedores
            envolvidos na prestação dos serviços, incluindo:
          </p>
          <ul className={UL}>
            <li>Provedores de hospedagem e infraestrutura em nuvem.</li>
            <li>Serviços de armazenamento e banco de dados.</li>
            <li>Provedores de comunicação e e-mail.</li>
            <li>Ferramentas de análise e monitoramento.</li>
            <li>Prestadores de serviços de pagamento e faturamento.</li>
            <li>Prestadores de serviços técnicos especializados.</li>
          </ul>
          <p className={P}>
            O compartilhamento observará as finalidades do tratamento e as obrigações legais
            aplicáveis.
          </p>
          <p className={P}>
            Os dados também poderão ser disponibilizados às autoridades competentes mediante
            obrigação legal ou determinação válida.
          </p>

          <h2 className={H2}>10. Transferência internacional de dados</h2>
          <p className={P}>
            A utilização de serviços de infraestrutura e tecnologia em nuvem poderá envolver o
            armazenamento ou processamento de dados pessoais fora do território brasileiro.
          </p>
          <p className={P}>
            Nessas situações, a Syntaks deverá observar os mecanismos legais de transferência
            internacional previstos na LGPD e nas regulamentações aplicáveis da ANPD.
          </p>

          <h2 className={H2}>11. Segurança da informação</h2>
          <p className={P}>
            A Syntaks adota medidas técnicas e administrativas proporcionais aos riscos
            envolvidos no tratamento de dados pessoais.
          </p>
          <p className={P}>Essas medidas poderão compreender, conforme efetivamente implementado:</p>
          <ul className={UL}>
            <li>Comunicação protegida por HTTPS.</li>
            <li>Autenticação de usuários.</li>
            <li>Controle de acesso e permissões.</li>
            <li>Isolamento lógico entre organizações.</li>
            <li>Proteção de credenciais.</li>
            <li>Monitoramento de segurança.</li>
            <li>Procedimentos de backup e recuperação.</li>
            <li>Atualizações e manutenção da infraestrutura.</li>
          </ul>
          <p className={P}>Nenhum sistema tecnológico pode garantir segurança absoluta.</p>
          <p className={P}>
            Na ocorrência de incidentes envolvendo dados pessoais, serão adotadas as medidas de
            contenção, investigação e comunicação exigidas pela legislação aplicável.
          </p>

          <h2 className={H2}>12. Armazenamento e retenção</h2>
          <p className={P}>
            Os dados pessoais serão mantidos pelo período necessário ao cumprimento das
            finalidades do tratamento, considerando:
          </p>
          <ul className={UL}>
            <li>Vigência da relação contratual.</li>
            <li>Necessidades operacionais.</li>
            <li>Obrigações legais e regulatórias.</li>
            <li>Exercício regular de direitos.</li>
            <li>Procedimentos de segurança e recuperação.</li>
          </ul>
          <p className={P}>
            Após o encerramento das finalidades, os dados serão eliminados ou anonimizados,
            ressalvadas as hipóteses legais de conservação.
          </p>
          <p className={P}>
            Os procedimentos de exportação, devolução e exclusão dos dados dos contratantes
            serão disciplinados pelas condições contratuais aplicáveis.
          </p>

          <h2 className={H2}>13. Direitos dos titulares</h2>
          <p className={P}>Nos termos da LGPD, os titulares poderão solicitar:</p>
          <ul className={UL}>
            <li>Confirmação da existência de tratamento.</li>
            <li>Acesso aos dados pessoais.</li>
            <li>Correção de informações incompletas, inexatas ou desatualizadas.</li>
            <li>Anonimização, bloqueio ou eliminação de dados tratados inadequadamente.</li>
            <li>Portabilidade, observada a regulamentação aplicável.</li>
            <li>
              Eliminação dos dados tratados mediante consentimento, ressalvadas as hipóteses
              legais.
            </li>
            <li>Informações sobre compartilhamento.</li>
            <li>
              Informações sobre a possibilidade de recusar o consentimento e suas consequências.
            </li>
            <li>Revogação do consentimento.</li>
            <li>Oposição ao tratamento realizado em desconformidade com a legislação.</li>
            <li>Revisão de decisões exclusivamente automatizadas, quando aplicável.</li>
          </ul>
          <p className={P}>
            Os titulares também poderão apresentar petição à Autoridade Nacional de Proteção de
            Dados.
          </p>
          <p className={P}>
            Quando a Syntaks atuar como operadora, as solicitações poderão ser direcionadas ao
            respectivo controlador, com a colaboração da Syntaks.
          </p>

          <h2 className={H2}>14. Sites imobiliários dos contratantes</h2>
          <p className={P}>
            Os sites imobiliários disponibilizados por meio da plataforma poderão coletar
            informações de visitantes e potenciais clientes.
          </p>
          <p className={P}>
            Os respectivos corretores e imobiliárias são responsáveis pelas finalidades do
            tratamento desses dados e pela disponibilização de informações de privacidade
            adequadas às suas atividades.
          </p>
          <p className={P}>
            A Syntaks permanece responsável pelas operações de tratamento que realizar, conforme
            sua condição de controladora ou operadora.
          </p>

          <h2 className={H2}>15. Dados de crianças e adolescentes</h2>
          <p className={P}>
            Os serviços da Syntaks são destinados principalmente a atividades profissionais e
            empresariais.
          </p>
          <p className={P}>
            Quando houver tratamento de dados pessoais de crianças ou adolescentes, deverão ser
            observados seu melhor interesse e os requisitos legais aplicáveis.
          </p>

          <h2 className={H2}>16. Serviços de terceiros</h2>
          <p className={P}>A plataforma poderá disponibilizar links ou integrações com serviços externos.</p>
          <p className={P}>
            Quando esses terceiros atuarem como controladores independentes, suas atividades de
            tratamento estarão sujeitas às respectivas políticas de privacidade.
          </p>

          <h2 className={H2}>17. Atualizações</h2>
          <p className={P}>
            Esta Política de Privacidade poderá ser atualizada para refletir alterações legais,
            tecnológicas, operacionais ou comerciais.
          </p>
          <p className={P}>
            A versão vigente será disponibilizada no site institucional, e alterações relevantes
            serão comunicadas quando necessário.
          </p>

          <h2 className={H2}>18. Contato</h2>
          <p className={P}>
            Para esclarecimentos, solicitações relacionadas à proteção de dados pessoais ou
            comunicação de incidentes, entre em contato:
          </p>
          <p className="mt-3 font-bold">Syntaks — Privacidade e Proteção de Dados</p>
          <p className={P}>E-mail: contato@syntaks.com.br</p>
          <p className={P}>Site: https://syntaks.com.br</p>
          <p className={P}>
            As solicitações serão analisadas conforme os requisitos e prazos estabelecidos pela
            legislação aplicável.
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
