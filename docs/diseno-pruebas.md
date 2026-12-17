# Diseño y cobertura de pruebas

## Estrategia

El alcance combina pruebas funcionales de sistema, integración UI/API y pruebas unitarias de importes. La priorización considera el impacto en autenticación, integridad del carrito, precios y navegación comercial. Se aplican particiones de equivalencia, transición de estados y validaciones de consistencia de datos.

## Diseño de escenarios

| ID | Objetivo | Precondición | Resultado esperado | Prioridad |
|---|---|---|---|---|
| AUTH-001 | Validar inicio de sesión | Cuenta válida | Bienvenida y sesión visible | Alta |
| AUTH-002 | Validar credenciales inválidas | Cuenta existente y contraseña incorrecta | Mensaje de rechazo y ausencia de sesión | Alta |
| AUTH-003 | Validar cierre de sesión | Sesión autenticada | Estado no autenticado tras logout | Alta |
| CART-001 | Eliminar una de dos unidades del mismo producto | Cuenta exclusiva y carrito vacío | Solo se elimina el renglón seleccionado; total recalculado | Alta |
| API-001 | Validar integridad del catálogo y Next | Catálogo con dos páginas como mínimo | Contrato válido, representación fiel, cursor correlacionado y sin IDs repetidos entre las páginas | Alta |
| API-002 | Validar reversibilidad de Previous | Catálogo disponible; avanzar una página | Restitución exacta del conjunto inicial | Media |
| MONEY | Validar importes | Datos unitarios controlados | Conversión exacta a centavos, rechazo de formatos inválidos y sumatoria sin pérdida de precisión | Alta |
| E2E-001 | Validar compra de laptop y monitor | Cuenta válida y carrito vacío | Identidad, importes y confirmación consistentes; retorno al catálogo y carrito vacío | Alta |
| REG-001 | Validar registro de usuario nuevo | Registro expresamente habilitado y usuario único | Alta y autenticación posterior | Media |
| REG-002 | Validar rechazo de duplicados | Registro expresamente habilitado y usuario existente | Mensaje de usuario ya registrado | Media |

MONEY comprende trece pruebas unitarias; el total de la suite es de veintidós pruebas.

## Trazabilidad del flujo de compra — E2E-001

| Control | Acción | Resultado esperado |
|---|---|---|
| CA-01 | Autenticar y verificar precondición | Usuario correcto; consulta /viewcart con Items vacío |
| CA-02 | Seleccionar categoría y producto | Consulta /bycat exitosa; /view con identidad y precio coherentes |
| CA-03 | Agregar productos | /addtocart exitoso, ID de renglón registrado y alerta de éxito |
| CA-04 | Recuperar carrito | IDs de renglones y productos coinciden con las incorporaciones |
| CA-05 | Comprobar importes | Precio de detalle, precio de carrito, suma y total visible consistentes |
| CA-06 | Revalidar estado antes de comprar | Identidad e importes sin cambios |
| CA-07 | Completar formulario y presionar Purchase | Confirmación visible y /deletecart exitoso |
| CA-08 | Validar confirmación y aceptar | Nombre, importe y referencia visible consistentes; retorno al catálogo |
| CA-09 | Consultar nuevamente el carrito | /viewcart devuelve Items vacío y UI sin filas |

## Última ejecución completa — 16/12/2026

18 PASS, 1 FAIL por DEF-001 y 3 SKIPPED (CART-001, REG-001 y REG-002), sobre 22 casos. Chromium, un worker, 45,1 segundos. El caso E2E-001 finalizó correctamente.

## Riesgos y controles

| Riesgo | Control | Limitación residual |
|---|---|---|
| Carrito de terceros o datos residuales | Precondición, cuenta exclusiva y correlación de IDs | Cuenta pública susceptible a concurrencia externa |
| Falso vacío durante la carga | Espera de respuesta real de /viewcart | Disponibilidad del entorno |
| Falso éxito por HTTP 200 | Validación de datos, mensajes e identidad del estado | Contratos basados en observación, no especificación formal |
| Precios inconsistentes | Comparación de UI/API, centavos enteros y sumatoria | No se validan reglas comerciales externas |
| Duplicación de operaciones | Un worker, sin retries automáticos | No controla otros procesos |
| Registros persistentes | Opt-in explícito; usuarios ficticios | No se implementa borrado de usuarios |
| Exposición de información | Variables de entorno; evidencia seleccionada | Revisar reportes y traces antes de compartir |

Véase [DEF-001](bugs/DEF-001-paginacion-inconsistente.md) para el hallazgo funcional confirmado.
