import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import type { HomePage } from '../pages/homePage';
import type { ProductPage } from '../pages/productPage';
import type { CartPage } from '../pages/cartPage';
import type { CartItem } from './apiContracts';
import { parseProduct, parseViewRequest, parseAddRequest } from './apiContracts';
import { observeApi } from './network';
import { parseMoney } from './money';

export interface SelectedProduct {
  name: string;
  price: number;  // Centavos
  productId: number;
  lineId: string;
}

/**
 * Selecciona un producto desde la UI y correlaciona detalle, request de alta,
 * alerta y precio visible. La persistencia se comprueba después en viewcart.
 */
export async function selectAndAddProduct(
  page: Page,
  home: HomePage,
  product: ProductPage,
  item: { category: string; name: string },
  expectedAlert: string
): Promise<SelectedProduct> {
  await home.selectCategory(item.category);

  const { response: detailResponse } = await observeApi(
    page, '/view', 'POST', () => home.selectProduct(item.name)
  );

  const detail = parseProduct(await detailResponse.json());
  expect(detail.id, 'ID devuelto por /view').toBe(parseViewRequest(detailResponse.request().postDataJSON()));
  expect(detail.title, 'Título informado por el backend').toBe(item.name);
  await expect(product.productName, 'Título del detalle visible').toHaveText(detail.title);

  const price = await product.getPrice();
  expect(price, 'Precio de UI comparado con /view').toBe(parseMoney(String(detail.price)));

  const { response: addResponse, result: alert } = await observeApi(
    page, '/addtocart', 'POST', () => product.addToCart()
  );

  const request = parseAddRequest(addResponse.request().postDataJSON());
  expect(request.prod_id, 'Producto solicitado al agregar al carrito').toBe(detail.id);
  expect((await addResponse.text()).trim(), 'Cuerpo de /addtocart según respuesta observada').toBe('');
  expect(alert, 'Confirmación de incorporación desde la UI').toBe(expectedAlert);

  return { name: detail.title, price, productId: detail.id, lineId: request.id };
}

/** Compara identidad exacta de cada renglón y su producto, sin depender del orden. */
export function assertCartIdentity(
  actual: CartItem[],
  expected: SelectedProduct[],
  username: string
): void {
  expect(actual.length, 'Cantidad de renglones persistidos').toBe(expected.length);
  expect(actual.every(item => item.cookie === username),
    'Todos los renglones deben estar asociados al usuario autenticado').toBe(true);

  const normalize = (items: { id: string; prod_id: number }[]) =>
    items.map(({ id, prod_id }) => ({ id, prod_id })).sort((a, b) => a.id.localeCompare(b.id));

  expect(normalize(actual), 'Correlación de IDs de renglón y producto')
    .toEqual(normalize(expected.map(p => ({ id: p.lineId, prod_id: p.productId }))));
}

/** Valida cantidades e importes por producto, incluso para unidades repetidas. */
export async function assertCartUI(cart: CartPage, products: SelectedProduct[]): Promise<number> {
  await expect(cart.productRows, 'Cantidad de filas visibles').toHaveCount(products.length);

  const names = [...new Set(products.map(item => item.name))];
  for (const name of names) {
    const matching = products.filter(item => item.name === name);
    const rows = cart.getProductRow(name);
    await expect(rows, `Cantidad de unidades de ${name}`).toHaveCount(matching.length);
    const expectedPrices = matching.map(item => item.price).sort((a, b) => a - b);
    await expect.poll(async () => {
      const texts = await rows.locator('td:nth-child(3)').allTextContents();
      return texts.map(parseMoney).sort((a, b) => a - b);
    }, { message: `Precios de las unidades de ${name}` }).toEqual(expectedPrices);
  }

  const total = products.reduce((sum, item) => sum + item.price, 0);
  const actualSum = (await cart.getPrices()).reduce((sum, price) => sum + price, 0);
  expect(actualSum, 'Suma de precios visibles').toBe(total);
  if (products.length > 0) {
    await expect.poll(() => cart.getTotal(), {
      message: 'Total informado por la aplicación'
    }).toBe(total);
  }
  // Para carrito vacío no se impone 0 o texto vacío: formato aún no relevado.
  return total;
}
