/**
 * Datos de prueba, independientes de los locators.
 * Por defecto se conserva la cuenta pública de la consigna.
 * Para regresiones aisladas, configurar una cuenta de prueba propia.
 */
const username = process.env.DEMO_USERNAME;
const password = process.env.DEMO_PASSWORD;

if ((username === undefined) !== (password === undefined) ||
  username === '' || password === '') {
  throw new Error('Configurar DEMO_USERNAME y DEMO_PASSWORD juntas y sin valores vacíos.');
}

const credentials = {
  username: username ?? 'test',
  password: password ?? 'test'
};

export const testData = {
  credentials,
  isPublicAccount: credentials.username === 'test',

  // Un valor derivado garantiza que no coincida con la clave configurada.
  invalidCredentials: {
    username: credentials.username,
    password: credentials.password + '_INVALID'
  },

  products: [
    { category: 'Laptops', name: 'Sony vaio i5' },
    { category: 'Monitors', name: 'ASUS Full HD' }
  ],

  // Datos ficticios; nunca utilizar una tarjeta o datos personales reales.
  customer: {
    name: 'QA Automation Test',
    country: 'Argentina',
    city: 'Buenos Aires',
    card: '4111111111111111',
    month: '03',
    year: '2030'
  },

  messages: {
    welcome: `Welcome ${credentials.username}`,
    productAdded: 'Product added.',
    purchaseSuccess: 'Thank you for your purchase!',
    invalidPassword: 'Wrong password.',
    signupSuccess: 'Sign up successful.',
    existingUser: 'This user already exist.'
  }
} as const;
