import { test, expect } from '@playwright/test';
import { parseMoney } from '../utils/money';

/** Pruebas unitarias aisladas de conversión monetaria, sin navegador. */
test.describe('Utilidad de importes - USD a centavos', () => {
  const validCases = [
    { input: '$790 *includes tax', expected: 79000 },
    { input: '$230 *includes tax', expected: 23000 },
    { input: '1020', expected: 102000 },
    { input: '$10.25', expected: 1025 },
    { input: '1.2', expected: 120 },
    { input: '0', expected: 0 }
  ];

  for (const item of validCases) {
    test(`MONEY - Convierte "${item.input}"`, { tag: ['@unit'] }, () => {
      expect(parseMoney(item.input)).toBe(item.expected);
    });
  }

  for (const input of ['', '-1', '10.999', 'ABC', '1,000', '9007199254740991']) {
    test(`MONEY - Rechaza "${input}"`, { tag: ['@unit'] }, () => {
      expect(() => parseMoney(input)).toThrow();
    });
  }

  test('MONEY - Suma de precios sin pérdida de precisión', { tag: ['@unit'] }, () => {
    const total = ['0.10', '0.20'].map(parseMoney).reduce((sum, price) => sum + price, 0);
    expect(total).toBe(30);
  });
});
