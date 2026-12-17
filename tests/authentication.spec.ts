import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginPage';
import { testData } from '../data/purchase.data';

/**
 * Suite: Autenticación.
 * Objetivo: verificar acceso, rechazo de credenciales y cierre de sesión.
 * Los casos son independientes; cada uno utiliza un contexto de navegador nuevo.
 */
test.describe('Demoblaze - Autenticación', () => {
  let login: LoginPage;

  test.beforeEach(async ({ page }) => {
    login = new LoginPage(page);
    await login.navigate();
  });

  /**
   * AUTH-001 | Prioridad alta | Partición válida.
   * Precondición: usuario habilitado. Esperado: bienvenida y acceso autenticado.
   */
  test('AUTH-001 - Inicio de sesión exitoso', { tag: ['@auth', '@smoke', '@regression'] }, async () => {
    await test.step('Ingresar credenciales válidas', async () => {
      await login.login(testData.credentials.username, testData.credentials.password);
    });
    await test.step('Validar autenticación', async () => {
      await expect(login.welcomeMessage).toBeVisible();
      await expect(login.welcomeMessage).toHaveText(testData.messages.welcome);
      await expect(login.logoutLink).toBeVisible();
      await expect(login.loginLink).toBeHidden();
      await expect(login.loginModal).toBeHidden();
    });
  });

  /**
   * AUTH-002 | Prioridad alta | Partición inválida.
   * Precondición: usuario existente. Esperado: rechazo sin estado autenticado.
   */
  test('AUTH-002 - Rechazo de contraseña inválida', { tag: ['@auth', '@regression'] }, async () => {
    await test.step('Ingresar una contraseña incorrecta', async () => {
      const message = await login.loginExpectingAlert(
        testData.invalidCredentials.username, testData.invalidCredentials.password
      );
      expect(message, 'Mensaje de rechazo de autenticación').toBe(testData.messages.invalidPassword);
    });
    await test.step('Verificar que no se habilite el acceso', async () => {
      await expect(login.loginModal).toBeVisible();
      await expect(login.welcomeMessage).toBeHidden();
      await expect(login.logoutLink).toBeHidden();
    });
  });

  /**
   * AUTH-003 | Prioridad alta | Transición de estado.
   * Precondición: sesión iniciada. Esperado: regreso al estado no autenticado.
   * El alcance es UI; no acredita revocación de tokens en el servidor.
   */
  test('AUTH-003 - Cierre de sesión exitoso', { tag: ['@auth', '@regression'] }, async ({ page }) => {
    await test.step('Establecer una sesión válida', async () => {
      await login.login(testData.credentials.username, testData.credentials.password);
      await expect(login.welcomeMessage).toBeVisible();
      await expect(login.welcomeMessage).toHaveText(testData.messages.welcome);
    });
    await test.step('Cerrar sesión', async () => {
      await login.logout();
      await expect(login.loginLink).toBeVisible();
      await expect(login.welcomeMessage).toBeHidden();
      await expect(login.logoutLink).toBeHidden();
    });
    await test.step('Comprobar estado tras recargar la aplicación', async () => {
      await page.reload();
      await expect(login.loginLink).toBeVisible();
      await expect(login.welcomeMessage).toBeHidden();
      await expect(login.logoutLink).toBeHidden();
    });
  });
});
