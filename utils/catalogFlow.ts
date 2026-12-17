import { expect } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import type { HomePage } from '../pages/homePage';
import { parseCatalog, parsePaginationRequest } from './apiContracts';
import type { CatalogPage } from './apiContracts';
import { observeApi } from './network';
import { parseMoney } from './money';

/**
 * Contrato observado en DevTools:
 * GET /entries para la carga inicial y POST /pagination para Next y Previous.
 * Se observa tráfico real; no se modifica la respuesta del servidor.
 */
export async function loadInitialCatalog(page: Page): Promise<CatalogPage> {
  const { response } = await observeApi(page, '/entries', 'GET', async () => {
    await page.goto('/');
  });
  return parseCatalog(await response.json());
}

function assertPaginationCount(catalog: CatalogPage): void {
  expect(catalog.scannedCount, 'ScannedCount de la consulta paginada sin filtros')
    .toBe(catalog.items.length);
}

export async function loadNextCatalog(
  page: Page, home: HomePage, cursor: string
): Promise<CatalogPage> {
  const { response } = await observeApi(page, '/pagination', 'POST', () => home.nextCatalogPage());

  // Verifica el cursor recibido, no el último ID del catálogo ni una constante.
  const requestedCursor = parsePaginationRequest(response.request().postDataJSON());
  expect(requestedCursor, 'Next debe transmitir el cursor de la página anterior').toBe(cursor);

  const catalog = parseCatalog(await response.json());
  assertPaginationCount(catalog);
  return catalog;
}

export async function loadPreviousCatalog(
  page: Page, home: HomePage
): Promise<{ catalog: CatalogPage; requestedCursor: string }> {
  const { response } = await observeApi(page, '/pagination', 'POST', () => home.previousCatalogPage());

  // No se fija un cursor esperado para Previous: no se debe codificar el
  // comportamiento defectuoso observado como una regla funcional válida.
  const requestedCursor = parsePaginationRequest(response.request().postDataJSON());
  const catalog = parseCatalog(await response.json());
  assertPaginationCount(catalog);
  return { catalog, requestedCursor };
}

export function catalogIds(catalog: CatalogPage): number[] {
  return catalog.items.map(item => item.id).sort((a, b) => a - b);
}

/**
 * Compara la totalidad de las tarjetas con el response de la navegación actual.
 * La identidad por ID impide validar accidentalmente una página anterior
 * que todavía está renderizada, aunque tenga la misma cantidad de productos.
 */
export async function assertCatalogUI(page: Page, home: HomePage, catalog: CatalogPage): Promise<void> {
  const expectedIds = catalogIds(catalog);

  await expect(home.productCards, 'Cantidad de tarjetas del catálogo')
    .toHaveCount(catalog.items.length);

  await expect.poll(async () => {
    const links = await home.productCatalog.locator('.card-title a').evaluateAll(elements =>
      elements.map(element => element.getAttribute('href') ?? '')
    );
    return links.map(href => {
      const id = new URL(href, page.url()).searchParams.get('idp_');
      return id && /^\d+$/.test(id) ? Number(id) : -1;
    }).sort((a, b) => a - b);
  }, { message: 'Los IDs del DOM deben coincidir exactamente con los del response' })
    .toEqual(expectedIds);

  for (const item of catalog.items) {
    const context = `Producto ${item.id} - ${item.title}`;
    const card = home.getProductCardById(item.id);

    await expect(card, context).toHaveCount(1);
    await expect(card, context).toBeVisible();
    await expect(card.locator('.card-title a'), `${context}: título`).toHaveText(item.title);

    // Dinero en centavos enteros: no se comparan strings con formatos distintos.
    await expect.poll(async () => parseMoney(await card.locator('h5').innerText()), {
      message: `${context}: precio publicado`
    }).toBe(parseMoney(String(item.price)));

    // Playwright normaliza espacios y saltos de línea al comparar texto.
    await expect(card.locator('.card-text'), `${context}: descripción`).toHaveText(item.desc);

    const image = card.locator('img');
    await expect(image, `${context}: imagen`).toBeVisible();
    await expect.poll(async () => {
      const src = await image.getAttribute('src');
      return src ? new URL(src, page.url()).href : '';
    }, { message: `${context}: ruta de imagen` })
      .toBe(new URL(item.img, page.url()).href);
  }
}

/** Evidencia legible sin credenciales ni cookies. Solo se adjunta tras validar UI. */
export async function attachCatalog(
  testInfo: TestInfo, name: string, catalog: CatalogPage
): Promise<void> {
  await testInfo.attach(name, {
    body: JSON.stringify({
      cantidad: catalog.items.length,
      cursor: catalog.cursor,
      scannedCount: catalog.scannedCount,
      productos: catalog.items,
      validacionUI: 'OK'
    }, null, 2),
    contentType: 'application/json'
  });
}
