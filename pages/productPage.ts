import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';
import { captureDialog } from '../utils/dialog';
import { parseMoney } from '../utils/money';

/** Detalle del producto: identidad, precio e incorporación al carrito. */
export class ProductPage {
  readonly productName: Locator;
  readonly productPrice: Locator;
  readonly addToCartButton: Locator;

  constructor(private readonly page: Page) {
    this.productName = page.locator('.name');
    this.productPrice = page.locator('.price-container');
    this.addToCartButton = page.getByRole('link', { name: 'Add to cart', exact: true });
  }

  /** @returns Precio en centavos enteros (USD). */
  async getPrice(): Promise<number> {
    await expect(this.productPrice, 'Debe cargarse el precio del producto').toHaveText(/\$\s*\d+/);
    return parseMoney(await this.productPrice.innerText());
  }

  /** @returns Mensaje de la alerta de incorporación al carrito. */
  async addToCart(): Promise<string> {
    return captureDialog(this.page, () => this.addToCartButton.click());
  }
}
