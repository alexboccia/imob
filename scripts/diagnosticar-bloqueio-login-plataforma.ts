// Diagnóstico (e, se pedido, limpeza) do bloqueio progressivo de login
// de /platform — mesmas chaves que src/lib/rate-limit.ts usa
// (prefixo "platform-login"), lidas/removidas direto no Upstash Redis
// de produção. Nunca mexe no Postgres nem na senha — só no contador de
// tentativas.
//
// Uso (sempre dentro da pasta do projeto, pra bcryptjs/@upstash/redis
// resolverem do node_modules):
//   PLATFORM_LOGIN_EMAIL=voce@exemplo.com \
//   PLATFORM_LOGIN_IP=seu.ip.publico.atual \
//   UPSTASH_REDIS_REST_URL=... UPSTASH_REDIS_REST_TOKEN=... \
//     npx tsx scripts/diagnosticar-bloqueio-login-plataforma.ts
//
// Pra também APAGAR o bloqueio (não só diagnosticar), acrescente:
//   LIMPAR_BLOQUEIO=true
import { config } from "dotenv";
import { Redis } from "@upstash/redis";
import { hashCurto } from "@/lib/hash";
import { normalizarEmail } from "@/lib/rate-limit";

config();

const PREFIXO = "platform-login";

function chaveLoginBloqueio(dimensao: "ip" | "email", valor: string) {
  return `rl:${PREFIXO}:bloqueio:${dimensao}:${valor}`;
}
function chaveLoginContador(dimensao: "ip" | "email", valor: string) {
  return `rl:${PREFIXO}:contador:${dimensao}:${valor}`;
}

async function main() {
  const email = process.env.PLATFORM_LOGIN_EMAIL;
  const ip = process.env.PLATFORM_LOGIN_IP;
  const limpar = process.env.LIMPAR_BLOQUEIO === "true";
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!email) throw new Error("Defina PLATFORM_LOGIN_EMAIL antes de rodar este script.");
  if (!url || !token) {
    throw new Error("Defina UPSTASH_REDIS_REST_URL e UPSTASH_REDIS_REST_TOKEN (painel Upstash).");
  }

  const redis = new Redis({ url, token });

  const emailNormalizado = normalizarEmail(email);
  const dimensoes: { tipo: "ip" | "email"; valor: string; rotulo: string }[] = [];
  if (emailNormalizado) {
    dimensoes.push({ tipo: "email", valor: hashCurto(emailNormalizado), rotulo: `e-mail (${email})` });
  }
  if (ip) {
    dimensoes.push({ tipo: "ip", valor: ip, rotulo: `IP (${ip})` });
  }

  for (const { tipo, valor, rotulo } of dimensoes) {
    const chaveBloqueio = chaveLoginBloqueio(tipo, valor);
    const ttl = await redis.ttl(chaveBloqueio);
    if (ttl > 0) {
      const minutos = Math.ceil(ttl / 60);
      console.log(`Bloqueado por ${rotulo}: sim — expira em ~${minutos} min (${ttl}s).`);
    } else {
      console.log(`Bloqueado por ${rotulo}: não.`);
    }

    if (limpar) {
      await redis.del(chaveBloqueio);
      await redis.del(chaveLoginContador(tipo, valor));
      console.log(`  -> Bloqueio e contador de ${rotulo} removidos.`);
    }
  }

  if (!ip) {
    console.log(
      "\nPLATFORM_LOGIN_IP não foi informado — só o bloqueio por e-mail foi checado. " +
        "Se o login continuar recusando depois de limpar só o e-mail, rode de novo passando " +
        "também o seu IP público atual (ex: veja em https://api.ipify.org)."
    );
  }
}

main().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
