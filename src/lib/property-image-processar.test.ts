import { describe, test, expect } from "vitest";
import sharp from "sharp";
import { processarImagemImovel } from "@/lib/property-image-processar";
import { IMOVEL_LARGURA_MAXIMA_ARMAZENADA } from "@/lib/property-image-limits";

// Mesma técnica já usada em hero-image-processar.test.ts — imagem sólida
// (uma cor só), suficiente pra validar dimensões/formato/orientação/
// metadados sem depender de nenhum arquivo externo.
async function imagemDeTeste(
  largura: number,
  altura: number,
  opcoes: { formato?: "jpeg" | "png" | "webp"; orientation?: number; comExif?: boolean } = {}
): Promise<Buffer> {
  const raw = Buffer.alloc(largura * altura * 3, 100);
  let pipeline = sharp(raw, { raw: { width: largura, height: altura, channels: 3 } });
  pipeline =
    opcoes.formato === "png" ? pipeline.png() : opcoes.formato === "webp" ? pipeline.webp() : pipeline.jpeg();
  if (opcoes.orientation || opcoes.comExif) {
    pipeline = pipeline.withMetadata({
      ...(opcoes.orientation ? { orientation: opcoes.orientation as never } : {}),
      // IFD0 embutido via withMetadata — sharp só expõe escrita de
      // IFD0/IFD1 na sua API simples (não há um bloco "GPS" dedicado
      // para escrever), mas é suficiente pra provar que TODO o bloco
      // EXIF desaparece no reencode, não só a tag de orientação — se o
      // IFD0 inteiro é descartado, a sub-IFD de GPS (referenciada a
      // partir dele num EXIF real de câmera/celular) vai junto.
      ...(opcoes.comExif ? { exif: { IFD0: { Copyright: "teste", Make: "teste" } } } : {}),
    });
  }
  return pipeline.toBuffer();
}

// Gera uma imagem com gradiente + ruído — mais representativa do tipo
// de conteúdo de uma foto de imóvel real (parede com variação de luz,
// textura) do que uma cor sólida ou um padrão perfeitamente periódico.
// Um xadrez perfeitamente regular foi tentado primeiro e descartado: é
// um caso adversarial conhecido para compressão por blocos (JPEG
// qualidade 100 comprime bordas periódicas repetidas de forma
// artificialmente eficiente, o que não representa textura real — ver
// achado registrado no relatório desta fase). Gradiente+ruído não tem
// essa patologia. Ainda não é substituto de uma fotografia real (ver
// limitação registrada em
// docs/tecnico/imagens/fase-120-deploy/02-AUDITORIA-COMPRESSAO.md) — só
// uma checagem automatizada adicional de que o pipeline não corrompe
// conteúdo com variação de cor/luminosidade e bastante detalhe.
async function imagemComGradienteERuido(largura: number, altura: number): Promise<Buffer> {
  const raw = Buffer.alloc(largura * altura * 3);
  let semente = 42;
  const pseudoAleatorio = () => {
    semente = (semente * 1103515245 + 12345) & 0x7fffffff;
    return semente / 0x7fffffff;
  };
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const gradiente = Math.floor((x / largura) * 200 + (y / altura) * 55);
      const ruido = Math.floor(pseudoAleatorio() * 20) - 10;
      const valor = Math.max(0, Math.min(255, gradiente + ruido));
      const i = (y * largura + x) * 3;
      raw[i] = valor;
      raw[i + 1] = Math.max(0, Math.min(255, valor - 15));
      raw[i + 2] = Math.max(0, Math.min(255, valor + 15));
    }
  }
  return sharp(raw, { raw: { width: largura, height: altura, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
}

describe("processarImagemImovel — conteúdo com detalhe (proxy de foto real, não substitui validação visual humana)", () => {
  test("imagem com gradiente e ruído (textura/iluminação) é processada sem corrupção, com redução de tamanho e sem explosão de artefatos", async () => {
    const original = await imagemComGradienteERuido(1600, 1067);
    const resultado = await processarImagemImovel(original);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(1600);
      expect(meta.height).toBe(1067);
      // WebP qualidade 82 reduz o tamanho frente a JPEG qualidade 95 de
      // entrada em conteúdo realista (gradiente+ruído, sem a patologia
      // do xadrez perfeito).
      expect(resultado.bytes.length).toBeLessThan(original.length);
    }
  });
});

describe("processarImagemImovel — formatos de entrada", () => {
  test("aceita JPEG", async () => {
    const img = await imagemDeTeste(1200, 800, { formato: "jpeg" });
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
  });

  test("aceita PNG", async () => {
    const img = await imagemDeTeste(1200, 800, { formato: "png" });
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
  });

  test("aceita WebP (reencoda normalizando mesmo entrada já WebP)", async () => {
    const img = await imagemDeTeste(1200, 800, { formato: "webp" });
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.format).toBe("webp");
    }
  });
});

describe("processarImagemImovel — saída sempre WebP, redimensionada", () => {
  test("produz WebP decodificável, sem alterar dimensões abaixo do teto", async () => {
    const img = await imagemDeTeste(1200, 800);
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.extensao).toBe("webp");
      expect(resultado.mime).toBe("image/webp");
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(1200);
      expect(meta.height).toBe(800);
    }
  });

  test("nunca armazena mais largo que o teto — redimensiona preservando proporção", async () => {
    const larguraOriginal = IMOVEL_LARGURA_MAXIMA_ARMAZENADA + 1000;
    const alturaOriginal = 2000;
    const img = await imagemDeTeste(larguraOriginal, alturaOriginal);
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.width).toBe(IMOVEL_LARGURA_MAXIMA_ARMAZENADA);
      const alturaEsperada = Math.round(
        (IMOVEL_LARGURA_MAXIMA_ARMAZENADA / larguraOriginal) * alturaOriginal
      );
      expect(meta.height).toBeGreaterThanOrEqual(alturaEsperada - 1);
      expect(meta.height).toBeLessThanOrEqual(alturaEsperada + 1);
    }
  });

  test("foto pequena (abaixo do teto) não é ampliada", async () => {
    const img = await imagemDeTeste(600, 400);
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.width).toBe(600);
    }
  });

  test("foto panorâmica preserva proporção, sem recorte (sem fit: cover)", async () => {
    const img = await imagemDeTeste(IMOVEL_LARGURA_MAXIMA_ARMAZENADA + 2000, 600);
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.width).toBe(IMOVEL_LARGURA_MAXIMA_ARMAZENADA);
      // Proporção larga preservada (muito mais larga que alta).
      expect(meta.width!).toBeGreaterThan(meta.height! * 2);
    }
  });
});

describe("processarImagemImovel — correção de orientação EXIF", () => {
  test("foto de celular em retrato marcada pra girar 90° sai fisicamente corrigida", async () => {
    const img = await imagemDeTeste(900, 2000, { orientation: 6 });
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      // Depois de corrigida, a imagem é paisagem (largura > altura).
      expect(meta.width!).toBeGreaterThan(meta.height!);
    }
  });
});

describe("processarImagemImovel — privacidade: remoção de metadados (EXIF/GPS)", () => {
  test("saída não carrega mais a tag de orientação EXIF", async () => {
    const img = await imagemDeTeste(900, 2000, { orientation: 6 });
    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const meta = await sharp(resultado.bytes).metadata();
      expect(meta.orientation).toBeUndefined();
    }
  });

  test("saída não carrega nenhum bloco EXIF, mesmo quando o original tinha GPS/Copyright", async () => {
    const img = await imagemDeTeste(1200, 800, { comExif: true });
    // Confirma que o arquivo de ENTRADA de fato carregava o bloco EXIF
    // (prova que o teste é válido — não está testando algo que nunca
    // existiu).
    const metaEntrada = await sharp(img).metadata();
    expect(metaEntrada.exif).toBeDefined();

    const resultado = await processarImagemImovel(img);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      const metaSaida = await sharp(resultado.bytes).metadata();
      expect(metaSaida.exif).toBeUndefined();
    }
  });
});

describe("processarImagemImovel — entrada inválida", () => {
  test("rejeita bytes que não são uma imagem, sem lançar exceção", async () => {
    const lixo = Buffer.from("isto não é uma imagem de verdade");
    const resultado = await processarImagemImovel(lixo);
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.status).toBe(400);
  });

  test("rejeita buffer vazio", async () => {
    const resultado = await processarImagemImovel(Buffer.alloc(0));
    expect(resultado.ok).toBe(false);
  });
});
