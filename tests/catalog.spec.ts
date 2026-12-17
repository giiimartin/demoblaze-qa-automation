import { test, expect } from '@playwright/test';
import { HomePage } from '../pages/homePage';
import {
  assertCatalogUI, attachCatalog, catalogIds,
  loadInitialCatalog, loadNextCatalog, loadPreviousCatalog
} from '../utils/catalogFlow';
import type { CatalogPage } from '../utils/apiContracts';

/** Precondición compartida: el catálogo debe tener al menos dos páginas. */
function requireCursor(catalog: CatalogPage): string {
  if (catalog.cursor === null) {
    throw new Error('Precondición: la primera página debe informar cursor de paginación.');
  }
  return catalog.cursor;
}

test.describe('Demoblaze - Integridad del catálogo UI/API', () => {
  /**
   * API-001 | Integración UI/API | Prioridad alta.
   * Objetivo: validar contrato, identidad, precio, descripción, imagen y
   * navegación hacia adelante para todos los productos de las dos páginas observadas.
   * Precondición: catálogo disponible con al menos dos páginas.
   * Datos: dinámicos, obtenidos de las respuestas; no se modifica estado remoto.
   * Riesgo: productos omitidos/duplicados, precios inconsistentes.
   */
  test('API-001 - Integridad del catálogo y navegación Next', {
    tag: ['@api', '@regression', '@backend', '@catalog']
  }, async ({ page }, testInfo) => {
    const home = new HomePage(page);

    const first = await test.step('01 - Validar todos los productos del catálogo inicial', async () => {
      const catalog = await loadInitialCatalog(page);
      await assertCatalogUI(page, home, catalog);
      await attachCatalog(testInfo, 'catalogo-pagina-01', catalog);
      return catalog;
    });

    const second = await test.step('02 - Validar cursor y todos los productos de Next', async () => {
      const catalog = await loadNextCatalog(page, home, requireCursor(first));
      const firstIds = new Set(catalogIds(first));
      const repeated = catalogIds(catalog).filter(id => firstIds.has(id));
      expect(repeated, 'Next no debe repetir productos de la página anterior').toEqual([]);
      await assertCatalogUI(page, home, catalog);
      await attachCatalog(testInfo, 'catalogo-pagina-02', catalog);
      return catalog;
    });

    await test.step('03 - Consolidar evidencia de cobertura del catálogo', async () => {
      const ids = [...catalogIds(first), ...catalogIds(second)];
      await testInfo.attach('resumen-catalogo', {
        body: JSON.stringify({
          paginasValidadas: 2,
          productosUnicos: new Set(ids).size,
          ids,
          cursorFinalObservado: second.cursor
        }, null, 2),
        contentType: 'application/json'
      });
    });
  });

  /**
   * API-002 | Integración UI/API | Prioridad media.
   * Objetivo: validar reversibilidad de la paginación en la transición
   * primera página -> Next -> Previous.
   * Hallazgo exploratorio DEF-001: Previous no restituye los productos iniciales.
   * No forma parte de la línea base @regression hasta resolver el defecto.
   * Mantener la expectativa funcional; no adaptar el assert al error observado.
   */
  test('API-002 - Previous debe restituir exactamente la primera página', {
    tag: ['@api', '@backend', '@catalog', '@known-issue']
  }, async ({ page }, testInfo) => {
    const home = new HomePage(page);

    const first = await test.step('01 - Capturar y validar el estado inicial', async () => {
      const catalog = await loadInitialCatalog(page);
      await assertCatalogUI(page, home, catalog);
      await attachCatalog(testInfo, 'estado-inicial', catalog);
      return catalog;
    });

    const second = await test.step('02 - Avanzar a la segunda página', async () => {
      const catalog = await loadNextCatalog(page, home, requireCursor(first));
      await assertCatalogUI(page, home, catalog);
      await attachCatalog(testInfo, 'estado-next', catalog);
      return catalog;
    });

    const previous = await test.step('03 - Capturar Previous y registrar diferencias', async () => {
      const result = await loadPreviousCatalog(page, home);
      const expected = catalogIds(first);
      const actual = catalogIds(result.catalog);
      await testInfo.attach('DEF-001-comparacion-paginacion', {
        body: JSON.stringify({
          cursorSolicitado: result.requestedCursor,
          cursorInicial: first.cursor,
          cursorNext: second.cursor,
          cursorRecibido: result.catalog.cursor,
          idsEsperados: expected,
          idsRecibidos: actual,
          productosFaltantes: first.items.filter(item => !actual.includes(item.id)),
          productosInesperados: result.catalog.items.filter(item => !expected.includes(item.id))
        }, null, 2),
        contentType: 'application/json'
      });
      return result.catalog;
    });

    await test.step('04 - Verificar correspondencia de Previous con la UI', async () => {
      await assertCatalogUI(page, home, previous);
      await attachCatalog(testInfo, 'estado-previous', previous);
      await testInfo.attach('evidencia-previous', {
        body: await page.screenshot({ fullPage: true }),
        contentType: 'image/png'
      });
    });

    await test.step('05 - Validar reversibilidad funcional de paginación', async () => {
      // Este assert reproduce DEF-001 si Previous devuelve un conjunto desplazado.
      expect(catalogIds(previous), 'Previous debe recuperar los mismos IDs del catálogo inicial')
        .toEqual(catalogIds(first));
      expect(previous.cursor, 'Previous debe recuperar el cursor inicial').toBe(first.cursor);
    });
  }); 
});
