import { expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';

import { parseMoney } from '../utils/money';

import {
  parseCart,
  parseDeleteItemRequest,
  parseDeletionResponse
} from '../utils/apiContracts';

import type { CartItem } from '../utils/apiContracts';
import { observeApi } from '../utils/network';

/**
 * Page Object: carrito de compras.
 *
 * Responsabilidades:
 * - Consultar el estado del carrito.
 * - Recuperar productos e importes.
 * - Eliminar renglones individuales.
 * - Iniciar el proceso de compra.
 */
export class CartPage {

  readonly productRows: Locator;
  readonly totalAmount: Locator;
  readonly placeOrderButton: Locator;

  constructor(private readonly page: Page) {

    this.productRows = page.locator('#tbodyid tr');

    this.totalAmount = page.locator('#totalp');

    this.placeOrderButton = page.getByRole(
      'button',
      {
        name: 'Place Order',
        exact: true
      }
    );
  }

  /**
   * Consulta el carrito sincronizando la navegación
   * con la respuesta real del backend.
   */
  async load(
    openCart: () => Promise<void>
  ): Promise<CartItem[]> {

    const { response } = await observeApi(
      this.page,
      '/viewcart',
      'POST',
      openCart
    );

    return parseCart(await response.json());
  }

  /**
   * Ejecuta una nueva consulta del carrito.
   * Evita depender de un enlace sobre la página actual.
   */
  async reload(): Promise<CartItem[]> {

    return this.load(async () => {

      await this.page.goto('/cart.html');

    });
  }

  /**
   * Recupera las filas asociadas al producto.
   * Puede devolver múltiples unidades del mismo producto.
   */
  getProductRow(productName: string): Locator {

    return this.productRows.filter({

      has: this.page.getByRole('cell', {
        name: productName,
        exact: true
      })

    });
  }

  /**
   * Recupera la columna correspondiente al precio.
   */
  getProductPrice(productName: string): Locator {

    return this.getProductRow(productName)
      .locator('td')
      .nth(2);
  }

  /**
   * Recupera todos los precios visibles
   * expresados en centavos de USD.
   */
  async getPrices(): Promise<number[]> {

    const values = await this.productRows
      .locator('td:nth-child(3)')
      .allTextContents();

    return values.map(parseMoney);
  }

  /**
   * Recupera el importe total informado por la UI.
   */
  async getTotal(): Promise<number> {

    await expect(
      this.totalAmount,
      'Debe cargarse un importe total válido'
    ).toHaveText(/^\d+(?:\.\d{1,2})?$/);

    return parseMoney(
      await this.totalAmount.innerText()
    );
  }

  /**
   * Abre el formulario de compra.
   */
  async placeOrder(): Promise<void> {

    await this.placeOrderButton.click();
  }

  /**
   * Elimina un renglón mediante la UI y
   * recupera su identificador desde el request.
   *
   * El test debe verificar previamente que
   * el renglón pertenece a sus datos de prueba.
   */
  async deleteRow(row: Locator): Promise<string> {

    const { response } = await observeApi(
      this.page,
      '/deleteitem',
      'POST',
      () => row.getByRole('link', {
        name: 'Delete',
        exact: true
      }).click()
    );

    const id = parseDeleteItemRequest(
      response.request().postDataJSON()
    );

    expect(
      parseDeletionResponse(await response.text()),
      'Confirmación de eliminación del renglón'
    ).toBe('Item deleted.');

    return id;
  }
}