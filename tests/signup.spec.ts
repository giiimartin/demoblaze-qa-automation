import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { SignupPage } from '../pages/signupPage';
import { LoginPage } from '../pages/loginPage';
import { testData } from '../data/purchase.data';

/**
 * Suite: Registro de usuarios.
 * El alta crea datos persistentes en un entorno externo.
 * Se habilita exclusivamente mediante DEMO_ALLOW_SIGNUP=1.
 */
test.describe('Demoblaze - Registro de usuarios', () => {
  test.beforeEach(async ({ page }) => {
    test.skip(process.env.DEMO_ALLOW_SIGNUP !== '1',
      'Registro deshabilitado por defecto: habilitar con DEMO_ALLOW_SIGNUP=1.');
    await page.goto('/');
  });

  /**
   * REG-001 | Prioridad media | Partición válida.
   * Objetivo: crear un usuario único y comprobar que puede autenticarse.
   */
  test('REG-001 - Registro y autenticación de usuario nuevo', { tag: ['@registration'] }, async ({ page }) => {
    const signup = new SignupPage(page);
    const login = new LoginPage(page);
    // El UUID reduce colisiones entre ejecuciones; no reutilizar una cuenta fija.
    const username = `qa_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const password = `QaTest_${randomUUID().slice(0, 12)}`;

    await test.step('Registrar un nuevo usuario', async () => {
      const message = await signup.register(username, password);
      expect(message, 'Confirmación del registro').toBe(testData.messages.signupSuccess);
      await expect(signup.signupModal).toBeHidden();
    });

    await test.step('Comprobar acceso del usuario creado', async () => {
      await login.login(username, password);
      await expect(login.welcomeMessage).toBeVisible();
      await expect(login.welcomeMessage).toHaveText(`Welcome ${username}`);
      await login.logout();
      await expect(login.loginLink).toBeVisible();
    });
  });

  /**
   * REG-002 | Prioridad media | Partición inválida.
   * Objetivo: rechazar el registro de un nombre de usuario existente.
   */
  test('REG-002 - Rechazo de nombre de usuario existente', { tag: ['@registration'] }, async ({ page }) => {
    const signup = new SignupPage(page);
    const login = new LoginPage(page);

    await test.step('Solicitar un alta con usuario ya registrado', async () => {
      const message = await signup.register(testData.credentials.username, 'QaDemo_Duplicate123');
      expect(message, 'El usuario existente no debe registrarse nuevamente').toBe(testData.messages.existingUser);
      await expect(login.welcomeMessage).toBeHidden();
    });
  });
});
