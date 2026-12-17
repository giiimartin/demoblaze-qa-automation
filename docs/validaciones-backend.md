# Validaciones UI/backend y trazabilidad

## Contratos observados

Relevamiento manual mediante DevTools Network y automatización Playwright. Las expectativas se basan en las respuestas observadas; no constituyen un contrato OpenAPI oficial.

| Servicio | Método | Validaciones |
|---|---|---|
| /entries | GET | HTTP 200; Items, IDs únicos, datos de productos y cursor opcional; correspondencia con UI en catálogo |
| /pagination | POST | HTTP 200; cursor enviado al avanzar, productos, ScannedCount y consistencia de las páginas |
| /bycat | POST | Espera sincronizada de la consulta y HTTP 200; durante el relevamiento se confirmó cat=notebook y cat=monitor |
| /view | POST | HTTP 200; ID solicitado y devuelto, título y precio; estructura de producto |
| /addtocart | POST | HTTP 200, cuerpo vacío observado, ID de renglón, prod_id correspondiente al producto, cookie no vacía y flag de autenticación; alerta de éxito |
| /viewcart | POST | HTTP 200; Items, identificadores de renglón únicos, asociación de cuenta y correlación de productos incorporados |
| /deleteitem | POST | ID de renglón y mensaje de eliminación; validación del renglón restante y recálculo de total (CART-001 pendiente de ejecución) |
| /deletecart | POST | Cuenta asociada a la limpieza y mensaje de confirmación; consulta posterior de carrito vacío |

La preparación del filtro por categoría sincroniza la navegación con /bycat. La validación integral de cada producto filtrado por categoría no se presenta como cobertura automatizada independiente.

## Correlación de identidad e importes

La identidad de producto (id o prod_id) no es equivalente a la identidad del renglón del carrito. Se admite que un mismo producto se incorpore dos veces con IDs de renglón distintos. El request /view puede representar el ID como entero o cadena decimal positiva y segura; el parser normaliza estas representaciones sin flexibilizar los IDs numéricos esperados en las respuestas.

Los importes se convierten a centavos enteros de USD para contrastar precio del detalle, filas, total y confirmación, sin depender de precios fijos.

La cookie utilizada por /addtocart puede ser un token, mientras que /viewcart asocia los renglones al usuario. No se presume igualdad literal entre ambos valores ni se adjuntan cookies al reporte.

## Checkout y postcondición

Purchase dispara /deletecart. Se comprueba la limpieza y la confirmación visible; al aceptar con OK se valida el retorno al catálogo y su consulta /entries. Una navegación explícita al carrito permite comprobar una nueva respuesta /viewcart y la ausencia de filas.

El identificador visible de confirmación es una referencia de la interfaz. No se identificó ni verificó un servicio de persistencia de órdenes, ni un procesamiento real de pagos.

## Catálogo y defecto conocido

API-001 valida todos los productos de las dos páginas observadas, comparando los datos del backend con la interfaz. API-002 detectó la inconsistencia al retroceder; véase [DEF-001](bugs/DEF-001-paginacion-inconsistente.md).

La presencia de LastEvaluatedKey no garantiza por sí sola que exista una página adicional. La validación de ScannedCount contra Items se limita a la consulta de paginación sin filtros relevada.

## Evidencia y ejecución

La ejecución completa del 16/12/2026 dio 18 PASS, 1 FAIL por DEF-001 y 3 SKIPPED. E2E-001 y API-001 finalizaron correctamente. Los estados de los casos no ejecutados no se presentan como aprobados.
