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
    title: "Termos de Uso — Syntaks",
    description: "Termos de Uso da Syntaks — condições de acesso e utilização dos nossos produtos e serviços.",
    robots: indexavel ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export const dynamic = "force-dynamic";

const H2 = "mt-10 text-xl font-extrabold tracking-tight";
const P = "mt-3 leading-relaxed text-slate-600";
const UL = "mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-slate-600";

export default function TermosDeUsoPage() {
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
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl">Termos de Uso</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            Syntaks — Software Engineering. Versão 1.0 — Minuta de 17 de dezembro de 2026.
          </p>
        </div>
      </section>

      <section className="pb-20">
        <div className="mx-auto max-w-3xl px-6 text-sm">
          <h2 className={H2}>1. Apresentação</h2>
          <p className={P}>
            Os presentes Termos de Uso estabelecem as condições gerais de acesso e utilização
            dos produtos, plataformas e serviços disponibilizados pela Syntaks.
          </p>
          <p className={P}>
            A utilização dos serviços está sujeita a estes Termos de Uso, à Política de
            Privacidade e às condições comerciais e contratuais aplicáveis.
          </p>

          <h2 className={H2}>2. Identificação do fornecedor</h2>
          <ul className={UL}>
            <li>Nome comercial: Syntaks — Software Engineering.</li>
            <li>Responsável legal: [Preencher].</li>
            <li>CNPJ: [Preencher, se aplicável].</li>
            <li>Site: https://syntaks.com.br.</li>
            <li>E-mail: contato@syntaks.com.br.</li>
          </ul>

          <h2 className={H2}>3. Objeto dos serviços</h2>
          <p className={P}>
            A Syntaks disponibiliza soluções de software no modelo Software as a Service (SaaS),
            destinadas à gestão empresarial.
          </p>
          <p className={P}>
            Sua plataforma de gestão imobiliária permite que corretores e imobiliárias
            organizem suas atividades comerciais e operacionais por meio de funcionalidades
            como:
          </p>
          <ul className={UL}>
            <li>Gestão de imóveis.</li>
            <li>Gestão de clientes.</li>
            <li>Pipeline de negociações.</li>
            <li>Agenda e visitas.</li>
            <li>Gerador de divulgação automático.</li>
            <li>Comissões com divisão entre participantes.</li>
            <li>Site imobiliário próprio.</li>
            <li>Analytics comercial.</li>
            <li>Gerenciamento de usuários.</li>
          </ul>
          <p className={P}>
            A disponibilidade dos recursos observará as condições contratadas e as
            funcionalidades efetivamente disponibilizadas.
          </p>

          <h2 className={H2}>4. Cadastro e acesso</h2>
          <p className={P}>
            Para utilizar os serviços contratados, o usuário deverá possuir uma conta válida e
            fornecer informações verdadeiras, completas e atualizadas.
          </p>
          <p className={P}>
            O usuário é responsável pela proteção de suas credenciais e deverá comunicar
            imediatamente à Syntaks qualquer suspeita de acesso indevido.
          </p>
          <p className={P}>As credenciais são pessoais e não deverão ser compartilhadas entre usuários.</p>

          <h2 className={H2}>5. Planos e assinaturas</h2>
          <p className={P}>
            A utilização comercial da plataforma está condicionada à contratação de um plano de
            assinatura.
          </p>
          <p className={P}>
            Os planos poderão estabelecer limites relacionados à quantidade de imóveis,
            usuários e demais recursos operacionais expressamente informados no momento da
            contratação.
          </p>
          <p className={P}>
            Os valores, limites e condições comerciais serão disponibilizados no site
            institucional ou na proposta comercial apresentada ao contratante.
          </p>
          <p className={P}>Os limites contratados deverão ser respeitados.</p>
          <p className={P}>
            Eventuais serviços adicionais poderão ser contratados separadamente, mediante
            apresentação prévia de suas condições e valores.
          </p>

          <h2 className={H2}>6. Pagamentos</h2>
          <p className={P}>
            Os serviços contratados serão remunerados conforme os valores, periodicidade e
            condições estabelecidos na contratação.
          </p>
          <p className={P}>
            A contratação de licenças adicionais ou outros serviços poderá gerar cobranças
            complementares, desde que previamente informadas e autorizadas pelo contratante.
          </p>
          <p className={P}>
            Em caso de inadimplência, poderão ser adotadas medidas de cobrança ou suspensão dos
            serviços, mediante comunicação prévia e observância das condições contratuais e da
            legislação aplicável.
          </p>

          <h2 className={H2}>7. Alterações de preços e planos</h2>
          <p className={P}>A Syntaks poderá atualizar seus planos comerciais e preços.</p>
          <p className={P}>
            Alterações que afetem contratos vigentes deverão respeitar as condições contratadas,
            a legislação aplicável e os requisitos de comunicação prévia.
          </p>
          <p className={P}>
            A alteração de plano, contratação de serviços adicionais ou redução de recursos
            deverá observar as condições informadas ao contratante.
          </p>

          <h2 className={H2}>8. Cancelamento</h2>
          <p className={P}>
            O contratante poderá solicitar o cancelamento dos serviços pelos canais oficiais
            disponibilizados pela Syntaks.
          </p>
          <p className={P}>
            As condições de encerramento, eventuais cobranças proporcionais, restituições e
            prazos de acesso serão disciplinados pelas condições contratuais e pela legislação
            aplicável.
          </p>
          <p className={P}>
            Quando aplicável, serão respeitados os direitos de arrependimento e demais direitos
            previstos na legislação de proteção ao consumidor.
          </p>
          <p className={P}>O cancelamento não autoriza a retenção indevida dos dados do contratante.</p>
          <p className={P}>
            Os procedimentos de exportação e exclusão das informações deverão observar as
            condições contratuais e as obrigações legais aplicáveis.
          </p>

          <h2 className={H2}>9. Responsabilidades da Syntaks</h2>
          <p className={P}>Compete à Syntaks:</p>
          <ul className={UL}>
            <li>Disponibilizar os serviços conforme as condições contratadas.</li>
            <li>Realizar a manutenção e evolução da plataforma.</li>
            <li>Adotar medidas adequadas de segurança da informação.</li>
            <li>Preservar a confidencialidade dos dados tratados.</li>
            <li>Disponibilizar canais de atendimento e suporte.</li>
            <li>Corrigir falhas técnicas de acordo com sua natureza e criticidade.</li>
            <li>Cumprir as obrigações legais e contratuais aplicáveis.</li>
          </ul>

          <h2 className={H2}>10. Responsabilidades dos usuários e contratantes</h2>
          <p className={P}>Compete aos usuários e contratantes:</p>
          <ul className={UL}>
            <li>Utilizar os serviços de maneira legítima.</li>
            <li>Fornecer informações verdadeiras e atualizadas.</li>
            <li>Proteger suas credenciais de acesso.</li>
            <li>Gerenciar adequadamente as permissões de seus colaboradores.</li>
            <li>Respeitar os limites do plano contratado.</li>
            <li>Possuir autorização ou base legal adequada para os dados e conteúdos inseridos.</li>
            <li>Respeitar direitos autorais, propriedade intelectual e direitos de terceiros.</li>
            <li>Cumprir a legislação aplicável às suas atividades profissionais.</li>
            <li>Manter atualizadas as informações dos imóveis anunciados.</li>
          </ul>

          <h2 className={H2}>11. Utilizações proibidas</h2>
          <p className={P}>É proibido utilizar os serviços da Syntaks para:</p>
          <ul className={UL}>
            <li>Praticar atividades ilegais ou fraudulentas.</li>
            <li>Distribuir conteúdos maliciosos.</li>
            <li>Realizar acessos não autorizados.</li>
            <li>Comprometer a segurança ou disponibilidade dos serviços.</li>
            <li>Acessar dados pertencentes a outras organizações sem autorização.</li>
            <li>Distribuir mensagens não solicitadas de maneira abusiva.</li>
            <li>Violar direitos de terceiros.</li>
            <li>Contornar mecanismos de autenticação, segurança ou limites contratuais.</li>
            <li>Reproduzir ou comercializar indevidamente o software.</li>
          </ul>
          <p className={P}>
            A identificação de violações poderá resultar em medidas proporcionais de proteção,
            suspensão ou encerramento do acesso, observadas as circunstâncias e a legislação
            aplicável.
          </p>

          <h2 className={H2}>12. Propriedade intelectual</h2>
          <p className={P}>
            A plataforma, o código-fonte, as interfaces, os elementos visuais, as marcas, a
            documentação e demais componentes desenvolvidos pela Syntaks são protegidos pela
            legislação de propriedade intelectual.
          </p>
          <p className={P}>
            A contratação dos serviços concede ao contratante um direito de utilização
            limitado, não exclusivo e condicionado à vigência da assinatura.
          </p>
          <p className={P}>
            A contratação não implica transferência da titularidade do software ou de seu
            código-fonte.
          </p>
          <p className={P}>
            Os conteúdos inseridos pelos contratantes permanecem sob a titularidade de seus
            respectivos proprietários.
          </p>
          <p className={P}>
            A Syntaks poderá processar esses conteúdos na medida necessária à prestação dos
            serviços contratados.
          </p>

          <h2 className={H2}>13. Conteúdos e atividades imobiliárias</h2>
          <p className={P}>
            A Syntaks fornece ferramentas tecnológicas de gestão e divulgação imobiliária.
          </p>
          <p className={P}>
            A Syntaks não atua como corretora de imóveis, intermediadora de negociações
            imobiliárias ou representante comercial dos contratantes.
          </p>
          <p className={P}>Os corretores e imobiliárias são responsáveis por:</p>
          <ul className={UL}>
            <li>Veracidade dos anúncios.</li>
            <li>Informações sobre os imóveis.</li>
            <li>Valores e condições comerciais divulgados.</li>
            <li>Autorização para divulgação dos imóveis.</li>
            <li>Direitos de utilização das imagens e demais conteúdos.</li>
            <li>Regularidade de suas atividades profissionais.</li>
            <li>Negociações e contratos celebrados com terceiros.</li>
          </ul>
          <p className={P}>
            A Syntaks permanece responsável por suas próprias obrigações legais e contratuais
            relacionadas à prestação dos serviços tecnológicos.
          </p>

          <h2 className={H2}>14. Sites imobiliários e domínios</h2>
          <p className={P}>
            A plataforma poderá disponibilizar recursos para publicação de sites imobiliários,
            conforme as funcionalidades contratadas.
          </p>
          <p className={P}>
            Quando houver suporte a domínios personalizados, suas condições de configuração,
            registro, renovação e manutenção serão informadas ao contratante.
          </p>
          <p className={P}>
            O contratante deverá possuir autorização para utilização dos domínios vinculados aos
            seus serviços.
          </p>
          <p className={P}>
            A disponibilidade de domínio personalizado, subdomínio, hospedagem e certificados
            observará as condições efetivamente oferecidas pela Syntaks.
          </p>

          <h2 className={H2}>15. Disponibilidade e manutenção</h2>
          <p className={P}>A Syntaks busca manter seus serviços disponíveis e operacionais.</p>
          <p className={P}>Poderão ocorrer interrupções temporárias relacionadas a:</p>
          <ul className={UL}>
            <li>Manutenções programadas.</li>
            <li>Atualizações de segurança.</li>
            <li>Falhas técnicas.</li>
            <li>Indisponibilidade de fornecedores externos.</li>
            <li>Problemas de conectividade.</li>
            <li>Eventos de força maior.</li>
          </ul>
          <p className={P}>
            Sempre que possível, manutenções programadas que afetem significativamente os
            serviços serão comunicadas previamente.
          </p>
          <p className={P}>Eventuais compromissos específicos de disponibilidade serão estabelecidos contratualmente.</p>

          <h2 className={H2}>16. Evolução da plataforma</h2>
          <p className={P}>A Syntaks poderá realizar atualizações, melhorias e correções em seus produtos.</p>
          <p className={P}>
            Essas alterações poderão envolver interfaces, funcionalidades, desempenho e
            segurança.
          </p>
          <p className={P}>
            Alterações relevantes que afetem as condições contratadas deverão observar as
            obrigações contratuais e legais aplicáveis.
          </p>

          <h2 className={H2}>17. Atendimento e suporte</h2>
          <p className={P}>O atendimento será disponibilizado pelos canais oficiais da Syntaks.</p>
          <p className={P}>
            Os horários de atendimento, modalidades de suporte e eventuais prazos específicos
            serão informados nas condições comerciais ou contratuais aplicáveis.
          </p>
          <p className={P}>
            O suporte técnico não inclui automaticamente serviços personalizados de
            desenvolvimento, consultoria, migração de dados ou integrações externas, salvo
            contratação específica.
          </p>

          <h2 className={H2}>18. Proteção de dados pessoais</h2>
          <p className={P}>
            O tratamento de dados pessoais observará a Política de Privacidade da Syntaks e a
            legislação aplicável.
          </p>
          <p className={P}>
            Os contratantes deverão utilizar a plataforma em conformidade com a LGPD,
            especialmente em relação aos dados pessoais de seus clientes, proprietários,
            corretores e colaboradores.
          </p>
          <p className={P}>
            A Syntaks realizará o tratamento dos dados sob sua responsabilidade conforme suas
            obrigações legais e contratuais.
          </p>

          <h2 className={H2}>19. Serviços e integrações de terceiros</h2>
          <p className={P}>Determinadas funcionalidades poderão depender de serviços fornecidos por terceiros.</p>
          <p className={P}>
            A disponibilidade dessas integrações poderá estar sujeita às condições técnicas e
            comerciais dos respectivos fornecedores.
          </p>
          <p className={P}>
            A Syntaks deverá observar suas responsabilidades legais e contratuais quanto aos
            serviços que disponibiliza, inclusive quando utilizar fornecedores externos.
          </p>

          <h2 className={H2}>20. Ambiente de demonstração</h2>
          <p className={P}>
            A Syntaks poderá disponibilizar ambientes destinados à apresentação e avaliação de
            seus produtos.
          </p>
          <p className={P}>
            Esses ambientes possuem finalidade exclusivamente demonstrativa e não deverão ser
            utilizados para operações comerciais reais ou armazenamento de informações
            pessoais, confidenciais ou sensíveis.
          </p>
          <p className={P}>
            Os dados inseridos no ambiente de demonstração poderão ser removidos durante
            procedimentos de manutenção ou atualização.
          </p>
          <p className={P}>O acesso à demonstração não implica contratação de uma assinatura comercial.</p>

          <h2 className={H2}>21. Responsabilidade e limitações</h2>
          <p className={P}>
            A Syntaks não garante resultados comerciais específicos decorrentes da utilização
            de seus produtos, incluindo aumento de vendas, obtenção de clientes ou conclusão de
            negociações imobiliárias.
          </p>
          <p className={P}>
            A responsabilidade de cada parte será apurada conforme a natureza do evento, suas
            obrigações contratuais e a legislação aplicável.
          </p>
          <p className={P}>
            Nenhuma disposição destes Termos de Uso deverá ser interpretada como exclusão de
            direitos legalmente assegurados ou afastamento de responsabilidades que não possam
            ser limitadas por contrato.
          </p>

          <h2 className={H2}>22. Alterações dos Termos de Uso</h2>
          <p className={P}>
            Estes Termos de Uso poderão ser atualizados para refletir mudanças legais,
            tecnológicas, operacionais ou comerciais.
          </p>
          <p className={P}>A versão vigente será disponibilizada no site institucional.</p>
          <p className={P}>
            Alterações relevantes serão comunicadas quando necessário, respeitando as condições
            contratuais e a legislação aplicável.
          </p>

          <h2 className={H2}>23. Legislação aplicável</h2>
          <p className={P}>Estes Termos de Uso são regidos pela legislação brasileira.</p>
          <p className={P}>
            Eventuais controvérsias deverão, preferencialmente, ser solucionadas por meio de
            negociação entre as partes.
          </p>
          <p className={P}>
            Não sendo possível uma solução consensual, será observado o foro competente
            conforme a legislação aplicável, preservados os direitos legalmente assegurados aos
            consumidores.
          </p>

          <h2 className={H2}>24. Contato</h2>
          <p className={P}>
            Para dúvidas, solicitações comerciais, atendimento ou esclarecimentos relacionados a
            estes Termos de Uso:
          </p>
          <p className="mt-3 font-bold">Syntaks — Software Engineering</p>
          <p className={P}>E-mail: contato@syntaks.com.br</p>
          <p className={P}>Site: https://syntaks.com.br</p>
        </div>
      </section>

      <Footer />
    </div>
  );
}
