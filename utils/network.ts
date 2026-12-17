import { expect } from '@playwright/test';
import type { Page, Response } from '@playwright/test';

export type ApiMethod = 'GET' | 'POST';

/** Observa exclusivamente tráfico real de la API; no mockea ni modifica. */
export function waitForApi(
  page: Page,
  path: string,
  method: ApiMethod,
  timeout = 15000
): Promise<Response> {
  return page.waitForResponse(response => {
    const url = new URL(response.url());
    return url.origin === 'https://api.demoblaze.com' &&
      url.pathname === path &&
      response.request().method() === method;
  }, { timeout });
}

/** La espera se registra antes de la acción que dispara el request. */
export async function observeApi<T>(
  page: Page,
  path: string,
  method: ApiMethod,
  action: () => Promise<T>
): Promise<{ response: Response; result: T }> {
  const [response, result] = await Promise.all([
    waitForApi(page, path, method),
    action()
  ]);
  assertHttp200(response, path);
  return { response, result };
}

export function assertHttp200(response: Response, path: string): void {
  expect(response.status(), `HTTP de ${path}`).toBe(200);
}
