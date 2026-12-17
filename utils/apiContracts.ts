/**
 * Validaciones del contrato observado en Network.
 * No se vuelcan payloads completos: pueden contener cookies o tokens.
 */
type JsonObject = Record<string, unknown>;

function object(value: unknown, context: string): JsonObject {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${context}: se esperaba un objeto JSON.`);
  }
  return value as JsonObject;
}

function nonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${field}: se esperaba un string no vacío.`);
  }
  return value;
}

function positiveInteger(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${field}: se esperaba un entero positivo.`);
  }
  return value;
}

export interface CatalogProduct {
  id: number;
  title: string;
  price: number;
  cat: string;
  desc: string;
  img: string;
}

export function parseProduct(value: unknown): CatalogProduct {
  const product = object(value, 'Producto');
  if (typeof product.price !== 'number' || !Number.isFinite(product.price) || product.price <= 0) {
    throw new Error('Producto.price: se esperaba un precio numérico positivo.');
  }
  return {
    id: positiveInteger(product.id, 'Producto.id'),
    title: nonEmptyString(product.title, 'Producto.title').trim(),
    price: product.price,
    cat: nonEmptyString(product.cat, 'Producto.cat'),
    desc: nonEmptyString(product.desc, 'Producto.desc'),
    img: nonEmptyString(product.img, 'Producto.img')
  };
}

export interface CatalogPage {
  items: CatalogProduct[];
  /** El cursor es opaco: no se calcula a partir del último ID. */
  cursor: string | null;
  /** No implica necesariamente que existan más resultados. */
  hasNextPage: boolean;
  scannedCount?: number;
}

export function parseCatalog(value: unknown): CatalogPage {
  const body = object(value, 'Catálogo');
  if (!Array.isArray(body.Items) || body.Items.length === 0) {
    throw new Error('Catálogo.Items: se esperaba un array no vacío.');
  }
  const items = body.Items.map(parseProduct);
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Catálogo: identificadores de producto duplicados en la página.');
  }
  let scannedCount: number | undefined;
  if (body.ScannedCount !== undefined) {
    if (typeof body.ScannedCount !== 'number' ||
      !Number.isSafeInteger(body.ScannedCount) ||
      body.ScannedCount < items.length) {
      throw new Error('Catálogo.ScannedCount: entero no menor a la cantidad de Items.');
    }
    scannedCount = body.ScannedCount;
  }
  // La presencia de cursor no garantiza que haya otra página: el último
  // response observado también informa LastEvaluatedKey.
  if (body.LastEvaluatedKey !== undefined && body.LastEvaluatedKey !== null) {
    const cursor = object(body.LastEvaluatedKey, 'LastEvaluatedKey');
    return { items, cursor: nonEmptyString(cursor.id, 'LastEvaluatedKey.id'), hasNextPage: true, scannedCount };
  }
  return { items, cursor: null, hasNextPage: false, scannedCount };
}

export interface CartItem {
  id: string;
  prod_id: number;
  cookie: string;
}

export function parseCart(value: unknown): CartItem[] {
  const body = object(value, 'Carrito');
  if (!Array.isArray(body.Items)) {
    throw new Error('Carrito.Items: se esperaba un array.');
  }
  const items = body.Items.map(value => {
    const item = object(value, 'Renglón del carrito');
    return {
      id: nonEmptyString(item.id, 'Carrito.id'),
      prod_id: positiveInteger(item.prod_id, 'Carrito.prod_id'),
      cookie: nonEmptyString(item.cookie, 'Carrito.cookie')
    };
  });
  // Un producto puede repetirse, pero cada renglón tiene identidad propia.
  if (new Set(items.map(item => item.id)).size !== items.length) {
    throw new Error('Carrito: se encontraron identificadores de renglón duplicados.');
  }
  return items;
}

export function parsePaginationRequest(value: unknown): string {
  return nonEmptyString(object(value, 'POST /pagination').id, '/pagination.id');
}

export function parseViewRequest(value: unknown): number {
  const id = object(value, 'POST /view').id;
  // El request puede serializar el ID como string decimal (p. ej. "8").
  // Normalizamos únicamente una representación entera positiva y segura;
  // no convertimos booleanos, null, decimales o cadenas ambiguas.
  const normalized = typeof id === 'string' && /^[1-9]\d*$/.test(id)
    ? Number(id)
    : id;
  return positiveInteger(normalized, '/view.id');
}

export function parseAddRequest(value: unknown): { id: string; prod_id: number } {
  const payload = object(value, 'POST /addtocart');
  nonEmptyString(payload.cookie, '/addtocart.cookie');
  if (payload.flag !== true) {
    throw new Error('/addtocart.flag: se esperaba true para usuario autenticado.');
  }
  return {
    id: nonEmptyString(payload.id, '/addtocart.id'),
    prod_id: positiveInteger(payload.prod_id, '/addtocart.prod_id')
  };
}

export function parseDeleteItemRequest(value: unknown): string {
  return nonEmptyString(object(value, 'POST /deleteitem').id, '/deleteitem.id');
}

export function parseDeleteCartRequest(value: unknown): string {
  return nonEmptyString(object(value, 'POST /deletecart').cookie, '/deletecart.cookie');
}

/** Admite el string JSON observado o texto plano equivalente */
export function parseDeletionResponse(text: string): string {
  const clean = text.trim();
  try {
    const parsed: unknown = JSON.parse(clean);
    if (typeof parsed === 'string') return parsed;
  } catch {
    // Algunas respuestas de texto no están serializadas como JSON.
  }
  return clean;
}
