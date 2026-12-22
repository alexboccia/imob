// Escapes compartilhados pelos geradores de feed (CRECI, VRSync).
//
// CDATA é a forma exigida pela documentação do Portal CRECI pra texto
// livre (obs/city/neighborhood) — e também a mais segura pro VRSync,
// que não documenta regra própria. Evita depender de escape de
// entidade em todo texto vindo do usuário (título, bairro, cidade,
// observações), que pode conter acentos, aspas e o caractere `&` livre.
//
// A documentação do CRECI avisa explicitamente: nenhum espaço antes/
// depois do conteúdo dentro de <![CDATA[ ]]> — por isso o trim().
export function cdata(valor: string | null | undefined): string {
  const texto = (valor ?? "").trim();
  // "]]>" fecharia o bloco CDATA prematuramente se aparecesse dentro do
  // próprio texto — improvável em título/descrição de imóvel, mas a
  // sanitização evita um XML inválido em vez de confiar na entrada.
  const seguro = texto.replace(/]]>/g, "]]&gt;");
  return `<![CDATA[${seguro}]]>`;
}

// Valor numérico sem separador de milhar, exatamente como a
// documentação do CRECI exige ("215000" ou "215000.00", nunca
// "215.000"). Aceita Prisma.Decimal (price/rentPrice/condoFee/
// propertyTax/totalArea no schema) via toString() — nunca Number()
// direto num Decimal, que também funcionaria aqui mas criaria o hábito
// errado pra valores grandes o bastante pra perder precisão.
export function numeroSemSeparador(
  valor: number | string | { toString(): string } | null | undefined
): string {
  if (valor === null || valor === undefined) return "0";
  const n = Number(valor.toString());
  if (!Number.isFinite(n)) return "0";
  return n.toFixed(2);
}

export function inteiro(valor: number | null | undefined): string {
  return String(valor ?? 0);
}

// Atributos XML (não têm CDATA) ainda precisam escapar os 5 caracteres
// reservados — usado nos poucos lugares onde o valor vai em atributo
// (ex.: currency="BRL") em vez de elemento de texto.
export function escaparAtributo(valor: string): string {
  return valor
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
