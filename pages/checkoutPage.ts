import type { Page, Locator } from '@playwright/test';

interface CustomerData {
  readonly name: string;
  readonly country: string;
  readonly city: string;
  readonly card: string;
  readonly month: string;
  readonly year: string;
}

/** Formulario y confirmación de compra de la aplicación de demostración. */
export class CheckoutPage {
  readonly orderModal: Locator;
  readonly nameInput: Locator;
  readonly countryInput: Locator;
  readonly cityInput: Locator;
  readonly cardInput: Locator;
  readonly monthInput: Locator;
  readonly yearInput: Locator;
  readonly purchaseButton: Locator;
  readonly confirmationMessage: Locator;
  readonly confirmationDetails: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.orderModal = page.locator('#orderModal');
    // Los IDs evitan depender de un nombre accesible que incluye el total variable.
    this.nameInput = this.orderModal.locator('#name');
    this.countryInput = this.orderModal.locator('#country');
    this.cityInput = this.orderModal.locator('#city');
    this.cardInput = this.orderModal.locator('#card');
    this.monthInput = this.orderModal.locator('#month');
    this.yearInput = this.orderModal.locator('#year');
    this.purchaseButton = this.orderModal.getByRole('button', { name: 'Purchase', exact: true });
    this.confirmationMessage = page.locator('.sweet-alert h2');
    this.confirmationDetails = page.locator('.sweet-alert p');
    this.confirmButton = page.locator('.sweet-alert').getByRole('button', { name: 'OK', exact: true });
  }

  async completeForm(customer: CustomerData): Promise<void> {
    await this.nameInput.fill(customer.name);
    await this.countryInput.fill(customer.country);
    await this.cityInput.fill(customer.city);
    await this.cardInput.fill(customer.card);
    await this.monthInput.fill(customer.month);
    await this.yearInput.fill(customer.year);
  }

  async purchase(): Promise<void> {
    await this.purchaseButton.click();
  }

  async confirm(): Promise<void> {
    await this.confirmButton.click();
  }
}
