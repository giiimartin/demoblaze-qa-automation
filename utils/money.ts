/**
 * Convierte un importe USD del sitio a centavos enteros.
 * Acepta el formato del detalle ($790 *includes tax) y del carrito (790).
 * Rechaza valores vacíos, negativos o con formato ambiguo.
 */
export function parseMoney(text: string): number {
  const normalized = text.trim()
    .replace(/\s*\*includes tax\s*$/i, '')
    .replace(/^\$\s*/, '')
    .trim();

  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(normalized);

  if (!match) {
    throw new Error(`Formato monetario inválido: "${text}"`);
  }

  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));

  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Importe fuera del rango seguro: "${text}"`);
  }

  return cents;
}
