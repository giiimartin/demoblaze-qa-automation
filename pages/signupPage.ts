import type { Page, Locator } from '@playwright/test';
import { captureDialog } from '../utils/dialog';

/** Encapsula el formulario de registro y su confirmación mediante alerta. */
export class SignupPage {
  readonly signupLink: Locator;
  readonly signupModal: Locator;
  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly signupButton: Locator;

  constructor(private readonly page: Page) {
    this.signupLink = page.getByRole('link', { name: 'Sign up', exact: true });
    this.signupModal = page.locator('#signInModal');
    this.usernameInput = this.signupModal.getByLabel('Username:');
    this.passwordInput = this.signupModal.getByLabel('Password:');
    this.signupButton = this.signupModal.getByRole('button', { name: 'Sign up', exact: true });
  }

  /** @returns Mensaje de registro exitoso o rechazo funcional. */
  async register(username: string, password: string): Promise<string> {
    await this.signupLink.click();
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    return captureDialog(this.page, () => this.signupButton.click());
  }
}
