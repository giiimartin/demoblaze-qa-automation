import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';

/** Representa el catálogo de productos y la navegación desde el inicio. */
export class HomePage { 
  readonly homeLink: Locator;
  readonly cartLink: Locator;
  readonly productCatalog: Locator;
  readonly productCards: Locator;
  readonly nextButton: Locator;
  readonly previousButton: Locator;

  constructor(private readonly page: Page) {
    this.homeLink = page.getByRole('link', { name: 'PRODUCT STORE', exact: true });
    this.cartLink = page.getByRole('link', { name: 'Cart', exact: true });
    this.productCatalog = page.locator('#tbodyid');
    this.productCards = this.productCatalog.locator('.card');
    // El carrusel también tiene controles Next y Previous. Los IDs de la
    // paginación identifican de forma inequívoca los botones del catálogo.
    this.nextButton = page.locator('#next2');
    this.previousButton = page.locator('#prev2');
  }

  async navigateHome(): Promise<void> {
    await this.homeLink.click();
  }

  /**
   * Espera la respuesta del filtro para evitar seleccionar un producto
   * que aún se encuentre visible por la carga anterior del catálogo.
   * El contrato /bycat debe confirmarse en Network del ambiente.
   */
  async selectCategory(category: string): Promise<void> {
    // Esperar el catálogo inicial antes de solicitar el filtro.
    await expect(this.productCatalog.locator('.card-title').first()).toBeVisible();

    const [response] = await Promise.all([
      this.page.waitForResponse(response =>
        new URL(response.url()).pathname === '/bycat' &&
        response.request().method() === 'POST',
        { timeout: 15000 }
      ),
      this.page.getByRole('link', { name: category, exact: true }).click()
    ]);

    expect(response.status(), `Consulta de categoría ${category}`).toBe(200);
  }

  /** Usa el nombre del producto, sin depender de posiciones en el catálogo. */
  async selectProduct(productName: string): Promise<void> {
    await this.productCatalog.getByRole('link', { name: productName, exact: true }).click();
  }

  /** Se restringe la búsqueda al enlace del título: no al enlace de la imagen. */
  getProductCardById(id: number): Locator {
    return this.productCards.filter({
      has: this.page.locator(`.card-title a[href$="idp_=${id}"]`)
    });
  }

  async nextCatalogPage(): Promise<void> {
    await this.nextButton.click();
  }

  async previousCatalogPage(): Promise<void> {
    await this.previousButton.click();
  }

  async openCart(): Promise<void> {
    await this.cartLink.click();
  }
}
