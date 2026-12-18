import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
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
    title: "Política de Cookies — Syntaks",
    description:
      "Política de Cookies da Syntaks — tecnologias utilizadas no site institucional e como gerenciar suas preferências.",
    robots: indexavel ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

const H2 = "mt-10 text-xl font-extrabold tracking-tight";
const H3 = "mt-6 text-base font-bold";
const P = "mt-3 leading-relaxed text-slate-600";
const UL = "mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-600";

// Inventário técnico (pedido, seção 4) — só tecnologias CONFIRMADAS por
// leitura de código (src/instrumentation-client.ts, src/lib/sentry-
// options.ts, src/lib/cookie-consent.ts, src/components/institucional/
// GoogleTagManager.tsx) e, para o GTM/GA4, por requisição de rede real
// capturada em teste (ver docs/tecnico/fase-142-google-tag-manager/).
// O Google Tag Manager em si NÃO é um cookie — é o mecanismo que
// carrega, de forma controlada pelo consentimento, a tag que de fato
// grava cookie (o GA4). Prazos de retenção da propriedade GA4 (dados de
// evento/usuário no servidor do Google, distinto da validade do cookie
// no navegador) não são confirmáveis por este código — dependem do
// painel administrativo do Google Analytics.
const INVENTARIO = [
  {
    nome: "Preferências de cookies",
    fornecedor: "Syntaks (primeira parte)",
    finalidade: "Registrar a escolha de cookies manifestada pelo visitante",
    categoria: "Estritamente necessário",
    armazenamento: "Armazenamento local do navegador",
    duracao: "12 meses",
  },
  {
    nome: "Sentry",
    fornecedor: "Sentry (Functional Software, Inc.)",
    finalidade: "Monitoramento técnico de erros e estabilidade dos serviços",
    categoria: "Estritamente necessário",
    armazenamento: "Sem cookie — comunicação direta com o servidor do fornecedor",
    duracao: "Não aplicável (não utiliza cookie)",
  },
  {
    nome: "Google Tag Manager",
    fornecedor: "Google LLC",
    finalidade: "Carregar a tag do Google Analytics 4 somente após consentimento analítico",
    categoria: "Analítico — carregado somente após consentimento",
    armazenamento: "Não aplicável — o Tag Manager em si não grava cookie",
    duracao: "Não aplicável",
  },
  {
    nome: "Google Analytics 4",
    fornecedor: "Google LLC",
    finalidade: "Compreender a navegação e o desempenho do site institucional",
    categoria: "Analítico",
    armazenamento: "Cookie (_ga, _ga_*)",
    duracao: "Definida pelo Google; consulte o painel do Google Analytics para o valor vigente",
  },
] as const;

export default function PoliticaDeCookiesPage() {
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
            Política de Cookies
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            Syntaks — Software Engineering. Versão 1.0.
          </p>
        </div>
      </section>

      <section className="pb-20">
        <div className="mx-auto max-w-3xl px-6 text-sm">
          <h2 className={H2}>1. Apresentação</h2>
          <p className={P}>
            A Syntaks respeita a privacidade de seus visitantes e usuários e busca garantir
            transparência sobre as tecnologias utilizadas em seus serviços digitais.
          </p>
          <p className={P}>
            Esta Política de Cookies descreve como cookies, mecanismos de armazenamento local e
            tecnologias semelhantes são utilizados, suas finalidades e as opções disponíveis para
            gerenciamento das preferências de privacidade.
          </p>
          <p className={P}>
            Esta política complementa a Política de Privacidade da Syntaks e observa as
            disposições da Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 — LGPD).
          </p>

          <h2 className={H2}>2. O que são cookies?</h2>
          <p className={P}>
            Cookies são pequenos arquivos de texto que podem ser armazenados no navegador ou
            dispositivo do visitante durante a utilização de um site.
          </p>
          <p className={P}>
            Essas tecnologias permitem preservar informações de navegação, manter sessões,
            armazenar preferências e compreender a utilização dos serviços digitais.
          </p>
          <p className={P}>
            Além dos cookies, determinados serviços podem utilizar mecanismos de armazenamento
            local do navegador e outras tecnologias com finalidades semelhantes.
          </p>

          <h2 className={H2}>3. Abrangência</h2>
          <p className={P}>
            Esta política aplica-se ao site institucional da Syntaks, disponível em
            https://syntaks.com.br.
          </p>
          <p className={P}>
            A plataforma de gestão empresarial, os ambientes de demonstração e os sites
            disponibilizados aos contratantes poderão utilizar tecnologias específicas, sujeitas
            às informações de privacidade aplicáveis a cada ambiente.
          </p>

          <h2 className={H2}>4. Tecnologias utilizadas</h2>

          <h3 className={H3}>4.1. Tecnologias estritamente necessárias</h3>
          <p className={P}>
            São tecnologias utilizadas para garantir o funcionamento, a segurança e os recursos
            essenciais do site.
          </p>
          <p className={P}>
            A Syntaks utiliza armazenamento local do navegador para registrar as preferências de
            privacidade manifestadas pelo visitante.
          </p>
          <p className={P}>
            Esse mecanismo permite preservar suas escolhas e evitar a apresentação repetitiva do
            banner de consentimento.
          </p>
          <p className={P}>
            As tecnologias estritamente necessárias não poderão ser desativadas pelo painel de
            preferências quando indispensáveis ao funcionamento do recurso solicitado.
          </p>

          <h3 className={H3}>4.2. Cookies analíticos</h3>
          <p className={P}>
            A Syntaks utiliza o Google Analytics 4 para compreender como os visitantes interagem
            com o site institucional, avaliar seu desempenho e identificar oportunidades de
            melhoria.
          </p>
          <p className={P}>
            A ferramenta é disponibilizada por meio do Google Tag Manager e somente é carregada
            após a autorização expressa do visitante para a utilização de tecnologias analíticas.
          </p>
          <p className={P}>
            A coleta poderá incluir informações relacionadas às páginas visitadas, origem dos
            acessos, dispositivos, navegadores e interações com os recursos do site.
          </p>
          <p className={P}>
            A recusa de cookies analíticos não impede o acesso aos conteúdos e funcionalidades
            essenciais.
          </p>
          <p className={P}>
            O visitante poderá alterar ou revogar sua autorização a qualquer momento por meio da
            opção &ldquo;Preferências de cookies&rdquo;, disponível no rodapé.
          </p>
          <p className={P}>
            Após a revogação, a coleta analítica será interrompida e os cookies correspondentes
            serão removidos quando tecnicamente possível.
          </p>

          <h3 className={H3}>4.3. Cookies funcionais e publicitários</h3>
          <p className={P}>
            Atualmente, o site institucional da Syntaks não utiliza cookies funcionais opcionais
            ou cookies destinados à publicidade personalizada e ao remarketing, conforme o
            inventário técnico realizado.
          </p>
          <p className={P}>
            Caso essas tecnologias sejam implementadas futuramente, esta política e o painel de
            preferências serão atualizados.
          </p>

          <h2 className={H2}>Inventário técnico</h2>
          <p className={P}>
            Tecnologias efetivamente utilizadas pelo site institucional, conforme levantamento
            técnico. Nenhuma linha abaixo representa uma tecnologia hipotética ou ainda não
            confirmada — a implementação futura está identificada expressamente.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-3 py-2 font-semibold">Tecnologia</th>
                  <th className="px-3 py-2 font-semibold">Fornecedor</th>
                  <th className="px-3 py-2 font-semibold">Finalidade</th>
                  <th className="px-3 py-2 font-semibold">Categoria</th>
                  <th className="px-3 py-2 font-semibold">Armazenamento</th>
                  <th className="px-3 py-2 font-semibold">Duração</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {INVENTARIO.map((item) => (
                  <tr key={item.nome} className="align-top text-slate-600">
                    <td className="px-3 py-2 font-medium text-slate-800">{item.nome}</td>
                    <td className="px-3 py-2">{item.fornecedor}</td>
                    <td className="px-3 py-2">{item.finalidade}</td>
                    <td className="px-3 py-2">{item.categoria}</td>
                    <td className="px-3 py-2">{item.armazenamento}</td>
                    <td className="px-3 py-2">{item.duracao}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2 className={H2}>5. Monitoramento técnico e segurança</h2>
          <p className={P}>
            A Syntaks utiliza ferramentas de monitoramento técnico, incluindo o Sentry, para
            auxiliar na identificação de falhas, investigação de erros e avaliação do
            funcionamento dos serviços digitais.
          </p>
          <p className={P}>
            Essas ferramentas poderão realizar comunicações com servidores externos
            independentemente do armazenamento de cookies.
          </p>
          <p className={P}>
            As informações tratadas dependerão da configuração técnica adotada e poderão incluir
            registros de erros, informações sobre navegadores, dispositivos e eventos técnicos.
          </p>
          <p className={P}>
            A utilização dessas ferramentas deverá observar os princípios de necessidade,
            finalidade, transparência e segurança, bem como as hipóteses legais aplicáveis.
          </p>
          <p className={P}>
            Informações adicionais sobre as práticas de privacidade do Sentry estão disponíveis
            em: https://sentry.io/privacy/
          </p>

          <h2 className={H2}>6. Google Analytics</h2>
          <p className={P}>
            A Syntaks utiliza o Google Analytics 4, disponibilizado por meio do Google Tag
            Manager, para compreender a navegação no site institucional e identificar
            oportunidades de melhoria.
          </p>
          <p className={P}>As informações analisadas poderão incluir:</p>
          <ul className={UL}>
            <li>Páginas visitadas.</li>
            <li>Origem dos acessos.</li>
            <li>Informações sobre dispositivos e navegadores.</li>
            <li>Eventos de navegação.</li>
            <li>Interações com recursos do site.</li>
            <li>Indicadores de desempenho e conversão.</li>
          </ul>
          <p className={P}>
            A Syntaks não deverá transmitir intencionalmente nomes, endereços de e-mail, números
            de telefone, documentos pessoais ou informações confidenciais ao Google Analytics.
          </p>
          <p className={P}>
            A ferramenta só é carregada depois do consentimento válido do visitante para a
            categoria analítica; a revogação interrompe a coleta e remove os cookies
            correspondentes quando tecnicamente possível.
          </p>
          <p className={P}>
            Informações adicionais sobre as práticas de privacidade do Google estão disponíveis
            em: https://policies.google.com/privacy?hl=pt-BR
          </p>

          <h2 className={H2}>7. Gerenciamento de preferências</h2>
          <p className={P}>
            O visitante poderá gerenciar suas preferências por meio do banner de consentimento e
            da opção &ldquo;Preferências de cookies&rdquo;, disponível no rodapé do site.
          </p>
          <p className={P}>O mecanismo permitirá:</p>
          <ul className={UL}>
            <li>Aceitar as tecnologias opcionais disponíveis.</li>
            <li>Recusar as tecnologias opcionais.</li>
            <li>Personalizar as categorias autorizadas.</li>
            <li>Consultar e alterar preferências anteriormente registradas.</li>
            <li>Revogar o consentimento concedido.</li>
          </ul>
          <p className={P}>
            As tecnologias opcionais permanecerão desativadas até que exista uma manifestação
            válida de consentimento.
          </p>
          <p className={P}>A ausência de manifestação não será interpretada como autorização.</p>

          <h2 className={H2}>8. Validade das preferências</h2>
          <p className={P}>
            As preferências registradas terão validade de até 12 meses, contados a partir da
            manifestação do visitante.
          </p>
          <p className={P}>Após esse período, uma nova manifestação poderá ser solicitada.</p>
          <p className={P}>
            Alterações relevantes nas tecnologias utilizadas, nas finalidades do tratamento ou nas
            condições de consentimento também poderão exigir uma nova autorização.
          </p>
          <p className={P}>
            A exclusão dos dados de navegação ou a utilização de outro navegador ou dispositivo
            poderá exigir o registro de novas preferências.
          </p>

          <h2 className={H2}>9. Revogação do consentimento</h2>
          <p className={P}>
            O visitante poderá revogar ou alterar suas autorizações a qualquer momento por meio da
            opção &ldquo;Preferências de cookies&rdquo;.
          </p>
          <p className={P}>
            Após a revogação, as tecnologias opcionais correspondentes deixarão de ser utilizadas
            nas interações futuras.
          </p>
          <p className={P}>
            Quando tecnicamente possível, os cookies opcionais anteriormente armazenados serão
            removidos.
          </p>
          <p className={P}>
            A revogação não invalida os tratamentos realizados legitimamente antes de sua
            manifestação.
          </p>

          <h2 className={H2}>10. Configurações do navegador</h2>
          <p className={P}>
            O visitante também poderá utilizar as configurações de seu navegador para excluir,
            restringir ou bloquear cookies e dados armazenados localmente.
          </p>
          <p className={P}>
            A restrição de tecnologias estritamente necessárias poderá afetar determinadas
            funcionalidades.
          </p>

          <h2 className={H2}>11. Proteção de dados pessoais</h2>
          <p className={P}>
            O tratamento de dados pessoais relacionado às tecnologias descritas nesta política
            observará a legislação aplicável e a Política de Privacidade da Syntaks.
          </p>
          <p className={P}>
            A Syntaks busca limitar o tratamento às informações necessárias para as finalidades
            informadas.
          </p>

          <h2 className={H2}>12. Atualizações desta política</h2>
          <p className={P}>
            Esta Política de Cookies poderá ser atualizada para refletir mudanças legais,
            tecnológicas ou operacionais.
          </p>
          <p className={P}>A versão vigente estará disponível no site institucional.</p>

          <h2 className={H2}>13. Contato</h2>
          <p className={P}>
            Para dúvidas, esclarecimentos ou solicitações relacionadas à privacidade e à
            utilização de cookies:
          </p>
          <p className="mt-3 font-bold">Syntaks — Privacidade e Proteção de Dados</p>
          <p className={P}>E-mail: contato@syntaks.com.br</p>
          <p className={P}>Site: https://syntaks.com.br</p>

          <p className={P}>
            Voltar para a{" "}
            <Link href="/politica-de-privacidade" className="underline hover:text-[var(--syntaks-blue)]">
              Política de Privacidade
            </Link>{" "}
            ou os{" "}
            <Link href="/termos-de-uso" className="underline hover:text-[var(--syntaks-blue)]">
              Termos de Uso
            </Link>
            .
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
