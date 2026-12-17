import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';
import { parseMoney } from '../utils/money';
import { parseCart, parseDeleteItemRequest, parseDeletionResponse } from '../utils/apiContracts';
import type { CartItem } from '../utils/apiContracts';
import { observeApi } from '../utils/network';

/** Representación del carrito y operaciones observadas en el backend. */
export class CartPage {
  readonly productRows: Locator;
  readonly totalAmount: Locator;
  readonly placeOrderButton: Locator;

  constructor(private readonly page: Page) {
    this.productRows = page.locator('#tbodyid tr');
    this.totalAmount = page.locator('#totalp');
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order', exact: true });
  }

  /** Lee el estado del carrito después de una acción de navegación. */
  async load(openCart: () => Promise<void>): Promise<CartItem[]> {
    const { response } = await observeApi(this.page, '/viewcart', 'POST', openCart);
    return parseCart(await response.json());
  }

  /** Nueva navegación: evita depender de un enlace sobre la página actual. */
  async reload(): Promise<CartItem[]> {
    return this.load(async () => {
      await this.page.goto('/cart.html');
    });
  }

    getProductRow(productName: string): Locator {
      return this.productRows.filter({
        has: this.page.getByRole('cell', { name: productName, exact: true })
      });
    }

  async getPrices(): Promise<number[]> {
    const values = await this.productRows.locator('td:nth-child(3)').allTextContents();
    return values.map(parseMoney);
  }

  /** @returns Total en centavos enteros. */
  async getTotal(): Promise<number> {
    await expect(this.totalAmount, 'Debe cargarse un importe total válido')
      .toHaveText(/^\d+(?:\.\d{1,2})?$/);
    return parseMoney(await this.totalAmount.innerText());
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }

  /**
   * Elimina una fila elegida desde la UI y devuelve el ID exacto enviado al
   * backend. El test debe verificar previamente que la cuenta y sus filas
   * le pertenecen y contrastar ese ID contra los datos creados por la prueba.
   */
  async deleteRow(row: Locator): Promise<string> {
    const { response } = await observeApi(this.page, '/deleteitem', 'POST',
      () => row.getByRole('link', { name: 'Delete', exact: true }).click());
    const id = parseDeleteItemRequest(response.request().postDataJSON());
    expect(parseDeletionResponse(await response.text()),
      'Confirmación del backend al eliminar el renglón').toBe('Item deleted.');
    return id;
  }
}
