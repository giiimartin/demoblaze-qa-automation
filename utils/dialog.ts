import type { Page } from '@playwright/test';

/**
 * Captura una alerta asociada a una acción. La espera se registra antes
 * del clic para no perder notificaciones rápidas; no se silencian errores.
 */
export async function captureDialog(
  page: Page,
  action: () => Promise<void>
): Promise<string> {
  const dialogPromise = page.waitForEvent('dialog', { timeout: 15000 })
    .then(async dialog => {
      const message = dialog.message();
      await dialog.accept();
      return message;
    });

  const [message] = await Promise.all([dialogPromise, action()]);
  return message;
}
