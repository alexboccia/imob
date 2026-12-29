import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { AdicionarDominioForm } from "../AdicionarDominioForm";
import { DominioLinha } from "../DominioLinha";
import { EmailDomainSection } from "../EmailDomainSection";
import type { OrganizationDomain, OrganizationEmailDomain } from "@/generated/prisma/client";

// Fase 151.2 — Domínios: diferencia status CADASTRADO (o que foi
// salvo aqui) de verificação REAL de DNS/SSL — texto já existente
// preservado, explicando que nada é alterado automaticamente fora do
// Syntaks e que VERIFIED/ACTIVE é uma marcação manual do operador após
// conferir de fato. Nenhum DNS/SSL é checado por este código.
export function DominiosTab({
  organizationId,
  dominios,
  emailDomain,
}: {
  organizationId: string;
  dominios: OrganizationDomain[];
  emailDomain: OrganizationEmailDomain | null;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Domínios</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-2">
            Nenhum DNS/DigitalOcean/Cloudflare é alterado automaticamente aqui — cadastro é só o registro no syntaks,
            nunca uma confirmação de que o DNS ou o certificado SSL já estão de fato funcionando. Aponte um CNAME de{" "}
            <span className="font-mono">www</span> para{" "}
            <span className="font-mono">
              {process.env.CUSTOM_DOMAIN_CNAME_TARGET ?? "(configurar CUSTOM_DOMAIN_CNAME_TARGET)"}
            </span>
            , confirme o DNS, cadastre o domínio manualmente na DigitalOcean, aguarde o certificado, e só então marque
            o status como VERIFIED/ACTIVE aqui.
          </p>
          {dominios.length > 0 ? (
            <div className="divide-y">
              {dominios.map((dominio) => (
                <DominioLinha
                  key={dominio.id}
                  id={dominio.id}
                  hostname={dominio.hostname}
                  type={dominio.type}
                  status={dominio.status}
                  verifiedAt={dominio.verifiedAt?.toISOString() ?? null}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum domínio cadastrado.</p>
          )}
          <AdicionarDominioForm organizationId={organizationId} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">E-mail transacional</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-muted-foreground mb-3">
            Remetente das notificações automáticas (contato, convites) — nunca uma caixa de e-mail hospedada pelo
            syntaks. Configure SPF/DKIM/DMARC no domínio conforme a configuração real do Resend antes de marcar como
            verificado.
          </p>
          <EmailDomainSection
            organizationId={organizationId}
            emailDomain={
              emailDomain
                ? {
                    domain: emailDomain.domain,
                    fromName: emailDomain.fromName,
                    fromAddress: emailDomain.fromAddress,
                    status: emailDomain.status,
                    verifiedAt: emailDomain.verifiedAt?.toISOString() ?? null,
                  }
                : null
            }
          />
        </CardContent>
      </Card>
    </div>
  );
}
