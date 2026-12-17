# DemoBlaze | Automatización QA funcional y E2E

Proyecto de automatización de pruebas funcionales sobre [DemoBlaze](https://demoblaze.com/), desarrollado con **Playwright y TypeScript** a partir de un ejercicio técnico de navegación y compra. La cobertura se amplió mediante pruebas exploratorias, validación de contratos HTTP y comprobación de consistencia entre la interfaz y el backend.

## Objetivo y alcance

Verificar la compra de una laptop y un monitor, desde la autenticación hasta la confirmación y la comprobación del carrito vacío. La suite también contempla autenticación, registro de usuarios, eliminación selectiva de productos, integridad del catálogo paginado y tratamiento de importes.

Se utilizan respuestas reales del backend, sin mocks, para contrastar los datos recuperados con los elementos representados en pantalla. Los precios y los identificadores de productos se obtienen durante la ejecución, evitando depender de valores fijos.

## Tecnologías y diseño

- Playwright Test 1.66.0 (versión fijada en el lockfile), TypeScript y Chromium.
- Page Object Model (POM): separación entre locators, acciones, datos y escenarios.
- Aserciones funcionales y de contratos observados; sincronización con solicitudes HTTP reales mediante `waitForResponse`, registrando la espera antes de la acción.
- Identificadores de producto y de renglón para verificar la trazabilidad de las incorporaciones al carrito.
- Cálculos monetarios en centavos enteros de USD y pruebas unitarias de la utilidad de importes.
- Pasos de prueba, reporte HTML y evidencias de diagnóstico.

## Estructura

```text
demoblaze-qa/
├── data/                     # Datos y configuración de cuenta de prueba
├── pages/                    # Page Objects
├── tests/
│   ├── authentication.spec.ts
│   ├── cart.spec.ts
│   ├── catalog.spec.ts
│   ├── money.spec.ts
│   ├── purchased.spec.ts
│   └── signup.spec.ts
├── utils/                    # Contratos, red, flujos, alertas e importes
├── docs/                     # Diseño de pruebas, defecto y evidencia
├── playwright.config.ts
├── tsconfig.json
├── package.json
├── package-lock.json
└── README.md
```

## Cobertura de pruebas

| ID | Escenario | Cobertura principal | Última ejecución |
|---|---|---|---|
| AUTH-001 | Inicio de sesión exitoso | Bienvenida y estado autenticado | PASS |
| AUTH-002 | Contraseña inválida | Rechazo y estado no autenticado | PASS |
| AUTH-003 | Cierre de sesión | Restitución del estado no autenticado | PASS |
| CART-001 | Eliminar una de dos unidades del mismo producto | Identidad del renglón, unidad restante y total | SKIPPED |
| API-001 | Catálogo y navegación Next | Contrato, IDs, títulos, precios, descripciones, imágenes y cursor | PASS |
| API-002 | Navegación Previous | Recuperación del conjunto original de productos | FAIL — DEF-001 |
| MONEY | Conversión, rechazo y suma de importes | 13 pruebas unitarias | 13 PASS |
| E2E-001 | Compra de laptop y monitor | Productos, importes, confirmación, retorno al catálogo y carrito vacío | PASS |
| REG-001 | Registro de usuario nuevo | Alta y autenticación posterior | SKIPPED |
| REG-002 | Registro de usuario existente | Rechazo por duplicidad | SKIPPED |

### Resultado de la última ejecución completa

**16/12/2026 · Chromium · 1 worker · 45,1 segundos**

| Total | PASS | FAIL | SKIPPED |
|---:|---:|---:|---:|
| 22 | 18 | 1 | 3 |

El único fallo observado corresponde a un defecto funcional de paginación reproducido por API-002. Los casos omitidos requieren una cuenta exclusiva de QA (CART-001) o habilitación explícita de operaciones de registro (REG-001 y REG-002). No se contabilizan como aprobados.

### Defecto identificado — DEF-001

Al navegar con Next y regresar mediante Previous, el catálogo no restituye los productos originales:

- IDs esperados al regresar: 1–9.
- IDs obtenidos: 2–10.
- Producto omitido: Samsung galaxy s6 (ID 1).
- Producto incorporado inesperadamente: Apple monitor 24 (ID 10).

Las respuestas del backend son HTTP 200, pero incumplen la expectativa funcional de reversibilidad de la paginación. La automatización confirma la diferencia entre conjuntos y la correspondencia con la UI.

[Reporte detallado de DEF-001](docs/bugs/DEF-001-paginacion-inconsistente.md) · [Evidencia anonimizada de la ejecución](docs/evidencias/DEF-001-comparacion.json)

El caso se mantiene con la aserción funcional correcta y la etiqueta `@known-issue`. No se modifica la expectativa para aceptar el defecto.

## Requisitos e instalación

- Node.js 20 o superior (compatible con las dependencias efectivamente fijadas).
- npm.
- Acceso a DemoBlaze y sus servicios públicos.

Desde la raíz del repositorio, en PowerShell:

```powershell
npm ci
npx playwright install chromium
npx playwright test --list
```

`npm ci` utiliza las versiones del `package-lock.json`. Playwright transpila los archivos TypeScript al ejecutarlos; la comprobación estática completa con `tsc --noEmit` requiere instalar TypeScript expresamente como dependencia de desarrollo. No forma parte del resultado de ejecución informado.

## Ejecución

### Suite y filtros

```powershell
# Suite completa, incluido el defecto conocido y los casos con precondiciones
npx playwright test --headed

# Regresión funcional (excluye el defecto conocido por su etiquetado)
npx playwright test --grep "@regression" --headed

# Suite sin el defecto conocido; conserva las precondiciones de cada prueba
npx playwright test --grep-invert "@known-issue"

# Pruebas unitarias de importes
npx playwright test --grep "@unit"

# Validación de catálogo
npx playwright test tests/catalog.spec.ts --grep "API-001" --headed

# Reproducción deliberada de DEF-001
npx playwright test tests/catalog.spec.ts --grep "API-002" --headed
```

La etiqueta `@known-issue` permite identificar y filtrar el caso, pero no lo omite automáticamente de la suite completa. Mientras persista el defecto, su ejecución puede finalizar con código de salida distinto de cero.

### Cuenta exclusiva para compra y carrito

El proyecto admite la cuenta pública de la consigna por defecto. Si su carrito no está vacío, la compra se omite para evitar interferir con datos de terceros. El escenario CART-001 requiere una cuenta propia, exclusiva para pruebas.

Registrar manualmente un usuario ficticio en **Sign up**, comprobar que su carrito esté vacío y configurar ambas variables únicamente en la sesión local de PowerShell:

```powershell
$env:DEMO_USERNAME = Read-Host "Usuario de prueba"
$env:DEMO_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host "Clave de prueba" -AsSecureString)).Password

npx playwright test tests/purchased.spec.ts --headed
npx playwright test tests/cart.spec.ts --headed
```

No deben utilizarse cuentas personales, contraseñas reales reutilizadas ni tarjetas de pago reales. Si una ejecución se interrumpe, revisar el estado del carrito propio antes de repetir; no eliminar datos ajenos.

### Registro de usuarios (opt-in)

Los escenarios de registro crean datos persistentes en el ambiente público y permanecen deshabilitados por defecto.

```powershell
$env:DEMO_ALLOW_SIGNUP = "1"
npx playwright test tests/signup.spec.ts --headed
Remove-Item Env:DEMO_ALLOW_SIGNUP
```

Al finalizar, retirar las credenciales de la sesión:

```powershell
Remove-Item Env:DEMO_USERNAME -ErrorAction SilentlyContinue
Remove-Item Env:DEMO_PASSWORD -ErrorAction SilentlyContinue
```

## Reportes y diagnóstico

```powershell
npx playwright show-report
npx playwright test tests/purchased.spec.ts --debug
npx playwright test --ui
```

El reporte HTML organiza los pasos funcionales, aserciones y evidencias. Ante un fallo se conservan capturas, video y trace. Las evidencias JSON complementan los importes, identificadores y diferencias de catálogo.

El repositorio incluye únicamente documentación y evidencia funcional seleccionada. No publicar reportes completos, traces, videos, cookies, credenciales ni archivos de sesión sin revisar y sanitizar su contenido.

## Límites y decisiones de alcance

- Se ejecuta secuencialmente con un worker y sin reintentos automáticos, ya que las operaciones de compra y registro alteran el estado remoto.
- El entorno público no garantiza aislamiento entre usuarios que comparten una cuenta; se prioriza el uso de cuentas exclusivas y se valida el estado inicial.
- Los contratos corresponden al comportamiento relevado mediante Network, no a una especificación OpenAPI oficial.
- La confirmación visible y la limpieza del carrito acreditan el flujo funcional del demo, no la persistencia de una orden, ni el procesamiento real de pagos.
- El alcance de paginación comprende las dos páginas relevadas y su reversibilidad.
- No se habilitan automáticamente operaciones de escritura en CI ni los registros persistentes.

## Documentación complementaria

- [Diseño y cobertura de pruebas](docs/diseno-pruebas.md)
- [Validaciones UI/backend y trazabilidad de operaciones](docs/validaciones-backend.md)
- [DEF-001: reporte y criterios de retest](docs/bugs/DEF-001-paginacion-inconsistente.md)
