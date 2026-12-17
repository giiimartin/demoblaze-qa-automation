import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginPage';
import { HomePage } from '../pages/homePage';
import { ProductPage } from '../pages/productPage';
import { CartPage } from '../pages/cartPage';
import { testData } from '../data/purchase.data';
import { selectAndAddProduct, assertCartIdentity, assertCartUI } from '../utils/cartFlow';

/**
 * CART-001 | Sistema | Funcional E2E | Prioridad alta.
 * Objetivo: agregar dos unidades del mismo producto, eliminar una y verificar
 * que solo desaparece el renglón solicitado y se recalcula el importe.
 * Técnica: transición de estados y consistencia de datos.
 * Precondición: cuenta exclusiva de prueba y carrito vacío.
 * Postcondición: retirar únicamente el renglón restante creado por este test.
 */
test('CART-001 - Eliminar una de dos unidades sin afectar la restante', {
  tag: ['@e2e', '@regression', '@cart', '@backend']
}, async ({ page }, testInfo) => {
  test.skip(testData.isPublicAccount,
    'Caso destructivo: requiere DEMO_USERNAME y DEMO_PASSWORD de una cuenta propia exclusiva.');

  const login = new LoginPage(page);
  const home = new HomePage(page);
  const product = new ProductPage(page);
  const cart = new CartPage(page);
  const selected = { category: 'Laptops', name: 'MacBook air' };
  const username = testData.credentials.username;

  await test.step('01 - Autenticar y verificar precondición', async () => {
    await login.navigate();
    await login.login(username, testData.credentials.password);
    await expect(login.welcomeMessage).toBeVisible();
    await expect(login.welcomeMessage).toHaveText(testData.messages.welcome);
    await expect(login.loginModal).toBeHidden();
    const initial = await cart.load(() => home.openCart());
    expect(initial.length, 'La cuenta exclusiva debe estar vacía').toBe(0);
    await expect(cart.productRows).toHaveCount(0);
    await home.navigateHome();
  });

  const products = await test.step('02 - Agregar dos unidades del mismo producto', async () => {
    const first = await selectAndAddProduct(page, home, product, selected, testData.messages.productAdded);
    await home.navigateHome();
    const second = await selectAndAddProduct(page, home, product, selected, testData.messages.productAdded);
    await home.navigateHome();

    expect(second.productId, 'Ambos renglones deben corresponder al mismo producto').toBe(first.productId);
    expect(second.lineId, 'Cada incorporación debe crear un renglón distinto').not.toBe(first.lineId);
    expect(second.price, 'Las dos unidades deben conservar el precio').toBe(first.price);
    return [first, second];
  });

  const initialTotal = await test.step('03 - Verificar dos renglones y el total inicial', async () => {
    assertCartIdentity(await cart.load(() => home.openCart()), products, username);
    return assertCartUI(cart, products);
  });

  const remaining = await test.step('04 - Eliminar una unidad e identificar el renglón exacto', async () => {
    // Elegimos una de las dos unidades equivalentes. La identidad real se
    // obtiene del payload /deleteitem; no se supone que el orden UI sea el del API.
    const rows = cart.getProductRow(selected.name);
    await expect(rows).toHaveCount(2);

    const removedId = await cart.deleteRow(rows.first());
    expect(products.map(p => p.lineId), 'El ID eliminado debe pertenecer a este test').toContain(removedId);
    const expectedRemaining = products.filter(p => p.lineId !== removedId);
    expect(expectedRemaining).toHaveLength(1);

    // Evita competir con la actualización de la tabla disparada por Delete.
    await expect(cart.productRows, 'Debe desaparecer una sola unidad').toHaveCount(1);
    assertCartIdentity(await cart.reload(), expectedRemaining, username);

    const actualTotal = await assertCartUI(cart, expectedRemaining);
    const removedPrice = products.find(p => p.lineId === removedId)!.price;
    expect(actualTotal, 'El total debe restar únicamente el importe eliminado').toBe(initialTotal - removedPrice);

    await testInfo.attach('eliminacion-y-recalculo', {
      body: JSON.stringify({
        productId: products[0].productId,
        idEliminado: removedId,
        idConservado: expectedRemaining[0].lineId,
        totalInicialUSD: initialTotal / 100,
        totalFinalUSD: actualTotal / 100
      }, null, 2),
      contentType: 'application/json'
    });
    await testInfo.attach('evidencia-carrito-recalculado', {
      body: await page.screenshot(), contentType: 'image/png'
    });

    return expectedRemaining;
  });

  await test.step('05 - Retirar únicamente el renglón restante del test', async () => {
    assertCartIdentity(await cart.reload(), remaining, username);
    await expect(cart.productRows).toHaveCount(1);
    const removedId = await cart.deleteRow(cart.getProductRow(selected.name));
    expect(removedId).toBe(remaining[0].lineId);
    await expect(cart.productRows).toHaveCount(0);
    const finalCart = await cart.reload();
    expect(finalCart.length, 'Carrito vacío al finalizar el caso').toBe(0);
    await expect(cart.productRows).toHaveCount(0);
  });
});
