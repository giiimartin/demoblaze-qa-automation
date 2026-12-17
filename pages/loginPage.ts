import type { Page, Locator } from '@playwright/test';
import { captureDialog } from '../utils/dialog';

/** Encapsula la autenticación y el estado visible de la sesión. */
export class LoginPage {
  readonly loginLink: Locator;
  readonly loginModal: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;
  readonly welcomeMessage: Locator;
  readonly logoutLink: Locator;

  constructor(private readonly page: Page) {
    this.loginLink = page.getByRole('link', { name: 'Log in', exact: true });
    this.loginModal = page.locator('#logInModal');
    this.usernameInput = this.loginModal.locator('#loginusername');
    this.passwordInput = this.loginModal.locator('#loginpassword');
    this.loginButton = this.loginModal.getByRole('button', { name: 'Log in', exact: true });
    this.welcomeMessage = page.locator('#nameofuser');
    this.logoutLink = page.getByRole('link', { name: 'Log out', exact: true });
  }

  async navigate(): Promise<void> {
    await this.page.goto('/');
  }

  private async fillCredentials(username: string, password: string): Promise<void> {
    await this.loginLink.click();
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
  }

  async login(username: string, password: string): Promise<void> {
    await this.fillCredentials(username, password);
    await this.loginButton.click();
  }

  /** Permite verificar el rechazo funcional emitido como alerta JavaScript. */
  async loginExpectingAlert(username: string, password: string): Promise<string> {
    await this.fillCredentials(username, password);
    return captureDialog(this.page, () => this.loginButton.click());
  }

  async logout(): Promise<void> {
    await this.logoutLink.click();
  }
}
