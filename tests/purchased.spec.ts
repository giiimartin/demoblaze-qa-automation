import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginPage';
import { HomePage } from '../pages/homePage';
import { ProductPage } from '../pages/productPage';
import { CartPage } from '../pages/cartPage';
import { CheckoutPage } from '../pages/checkoutPage';
import { testData } from '../data/purchase.data';
import { parseMoney } from '../utils/money';
import { selectAndAddProduct, assertCartIdentity, assertCartUI } from '../utils/cartFlow';
import type { SelectedProduct } from '../utils/cartFlow';
import { waitForApi, assertHttp200 } from '../utils/network';
import { parseCatalog, parseDeletionResponse, parseDeleteCartRequest } from '../utils/apiContracts';

/**
 * E2E-001 | Sistema | Funcional E2E | Prioridad alta.
 * Objetivo: adquirir una laptop y un monitor y verificar consistencia
 * entre catálogo, renglones registrados, importes y confirmación.
 * Precondiciones: usuario demo habilitado, carrito vacío y catálogo disponible.
 * Riesgo: productos o importes incorrectos, pérdida de trazabilidad y carrito residual.
 */
test('E2E-001 - Compra exitosa de una laptop y un monitor', {
  tag: ['@e2e', '@regression', '@purchase', '@backend']
}, async ({ page }, testInfo) => {
  const login = new LoginPage(page);
  const home = new HomePage(page);
  const product = new ProductPage(page);
  const cart = new CartPage(page);
  const checkout = new CheckoutPage(page);
  const selectedProducts: SelectedProduct[] = [];

  await test.step('01 - Autenticar usuario con credenciales válidas', async () => {
    await login.navigate();
    await login.login(testData.credentials.username, testData.credentials.password);
    await expect(login.welcomeMessage).toBeVisible();
    await expect(login.welcomeMessage).toHaveText(testData.messages.welcome);
    await expect(login.loginModal).toBeHidden();
  });

  const initialCart = await test.step('02 - Verificar estado inicial del carrito', async () => {
    return cart.load(() => home.openCart());
  });

  test.skip(testData.isPublicAccount && initialCart.length > 0,
    'Precondición bloqueada: carrito público ocupado. Usar una cuenta propia con carrito vacío.');
  expect(initialCart.length, 'La cuenta debe tener el carrito vacío').toBe(0);
  await expect(cart.productRows).toHaveCount(0);
  await home.navigateHome();

  for (const [index, item] of testData.products.entries()) {
    await test.step(`${String(index + 3).padStart(2, '0')} - Agregar ${item.name} y correlacionar requests`, async () => {
      const selected = await selectAndAddProduct(page, home, product, item, testData.messages.productAdded);
      selectedProducts.push(selected);
      await home.navigateHome();
    });
  }

  await test.step('05 - Correlacionar los renglones persistidos con /addtocart', async () => {
    const items = await cart.load(() => home.openCart());
    assertCartIdentity(items, selectedProducts, testData.credentials.username);
    await testInfo.attach('trazabilidad-productos', {
      body: JSON.stringify({
        seleccionados: selectedProducts.map(p => ({
          producto: p.name, productId: p.productId, lineId: p.lineId, precioUSD: p.price / 100
        })),
        persistidos: items.map(({ id, prod_id }) => ({ id, prod_id }))
      }, null, 2),
      contentType: 'application/json'
    });
  });

  const expectedTotal = await test.step('06 - Validar precios y total de compra', async () => {
    const total = await assertCartUI(cart, selectedProducts);
    await testInfo.attach('validacion-importes-carrito', {
      body: JSON.stringify({
        moneda: 'USD',
        productos: selectedProducts.map(p => ({ nombre: p.name, precio: p.price / 100 })),
        totalEsperado: total / 100,
        totalInformado: (await cart.getTotal()) / 100
      }, null, 2),
      contentType: 'application/json'
    });
    await testInfo.attach('evidencia-carrito', {
      body: await page.screenshot(), contentType: 'image/png'
    });
    return total;
  });

  // Verificar nuevamente los IDs antes de una operación que limpia el carrito.
  // Una cuenta pública puede cambiar entre pasos; no garantiza aislamiento.
  await test.step('07 - Revalidar identidad del carrito antes del checkout', async () => {
    assertCartIdentity(await cart.reload(), selectedProducts, testData.credentials.username);
    expect(await assertCartUI(cart, selectedProducts)).toBe(expectedTotal);
  });

  await test.step('08 - Abrir y completar el formulario de compra', async () => {
    await cart.placeOrder();
    await expect(checkout.orderModal).toBeVisible();
    await checkout.completeForm(testData.customer);
  });

  /*
   * El relevamiento confirmó que Purchase dispara /deletecart.
   * Se registran las esperas después de completar el formulario y antes de
   * Purchase; /entries puede llegar durante la navegación de regreso.
   */
  {
    const cleanupPromise = waitForApi(page, '/deletecart', 'POST', 45000).then(async response => {
      assertHttp200(response, '/deletecart');
      const owner = parseDeleteCartRequest(response.request().postDataJSON());
      expect(owner === testData.credentials.username, 'Cuenta asociada a la limpieza').toBe(true);
      expect(parseDeletionResponse(await response.text()), 'Respuesta de limpieza').toBe('Item deleted.');
      return { status: response.status(), message: 'Item deleted.' };
    });

    const catalogPromise = waitForApi(page, '/entries', 'GET', 45000).then(async response => {
      assertHttp200(response, '/entries');
      const catalog = parseCatalog(await response.json());
      return { status: response.status(), count: catalog.items.length, hasNextPage: catalog.hasNextPage };
    });

    const checkoutPromise = (async () => {
      await test.step('09 - Ejecutar Purchase y validar limpieza y confirmación', async () => {
        await checkout.purchase();

        // La limpieza debe responder sin requerir el clic posterior en OK.
        await cleanupPromise;
        await expect(checkout.confirmationMessage).toBeVisible();
        await expect(checkout.confirmationMessage).toHaveText(testData.messages.purchaseSuccess);
        await expect(checkout.confirmationDetails).toContainText(testData.customer.name);

        const details = await checkout.confirmationDetails.innerText();
        const amount = details.match(/Amount:\s*(\d+(?:\.\d{1,2})?)\s*USD/);
        if (!amount) throw new Error('La confirmación no contiene un importe USD válido.');
        expect(parseMoney(amount[1]), 'Importe informado en la confirmación').toBe(expectedTotal);

        // El ID de confirmación es un identificador visible, no evidencia de una orden persistida.
        const visibleReference = details.match(/\bId:[ \t]*([^\s:]+)(?=\s|$)/i)?.[1];
        expect(visibleReference, 'Identificador visible de la confirmación').toBeTruthy();

        await testInfo.attach('confirmacion-compra', {
          body: JSON.stringify({ referenciaVisible: visibleReference, totalUSD: expectedTotal / 100 }, null, 2),
          contentType: 'application/json'
        });
        // Se oculta el número de tarjeta al guardar la evidencia de confirmación.
        await testInfo.attach('evidencia-confirmacion-compra', {
          body: await page.screenshot({ mask: [checkout.confirmationDetails] }),
          contentType: 'image/png'
        });

        await checkout.confirm();
        await expect(checkout.confirmationMessage).toBeHidden();
      });
    })();

    const [cleanup, catalog] = await Promise.all([cleanupPromise, catalogPromise, checkoutPromise]);

    await test.step('10 - Validar limpieza del backend, regreso al inicio y catálogo', async () => {
      // La evidencia de Network indica la vuelta a index.html después del checkout.
      await expect(page).toHaveURL(/^https:\/\/demoblaze\.com\/(?:index\.html)?(?:[?#].*)?$/);
      await expect(home.productCatalog.locator('.card-title').first()).toBeVisible();
      await testInfo.attach('evidencia-red-checkout', {
        body: JSON.stringify({
          deletecart: { ...cleanup, accion: 'Purchase' },
          entries: catalog
        }, null, 2),
        contentType: 'application/json'
      });
    });
  }

  await test.step('11 - Verificar carrito posterior mediante una consulta nueva', async () => {
    const items = await cart.reload();
    expect(items.length, 'La limpieza exitosa debe dejar el carrito vacío').toBe(0);
    await expect(cart.productRows).toHaveCount(0);
  });
});
