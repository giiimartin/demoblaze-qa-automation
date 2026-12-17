# DEF-001 | Previous no restituye el conjunto original de productos del catálogo

## 1. Información general

| Atributo | Detalle |
|---|---|
| Identificador | DEF-001 |
| Aplicación | DemoBlaze — Product Store |
| Ambiente | Demo público — https://demoblaze.com/ |
| Módulo | Catálogo de productos / paginación |
| Componente | Integración frontend–backend |
| Servicio involucrado | POST https://api.demoblaze.com/pagination |
| Servicio de referencia | GET https://api.demoblaze.com/entries |
| Tipo | Defecto funcional — consistencia de datos y navegación |
| Fecha de detección | 16/12/2026 |
| Navegador | Google Chrome |
| Técnica de detección | Testing exploratorio y análisis de tráfico HTTP con DevTools |
| Severidad propuesta | Media |
| Prioridad propuesta | Media, sujeta a evaluación de producto |
| Estado | Reproducido manual y automáticamente; pendiente de resolución |
| Reproducibilidad | Consistente en las navegaciones alternadas ejecutadas |
| Caso automatizado asociado | API-002; fallo funcional confirmado el 16/12/2026 |

## 2. Descripción

Al avanzar desde la primera página del catálogo mediante **Next** y regresar con **Previous**, la aplicación recupera un conjunto de productos distinto del inicial. Se omite el primer producto y se incorpora el primero de la segunda página.

La inconsistencia se mantiene al repetir las navegaciones y afecta también el conjunto recuperado al avanzar nuevamente. Las solicitudes analizadas responden HTTP 200 OK, aunque el resultado no cumple la expectativa funcional de reversibilidad de la paginación.

## 3. Precondiciones

- Acceder al catálogo general de DemoBlaze, sin aplicar filtros por categoría.
- Disponer de un catálogo con al menos dos páginas de productos.
- Abrir Chrome DevTools, pestaña **Network**, seleccionar **Fetch/XHR** y activar **Preserve log**.
- Ejecutar las acciones de manera secuencial, esperando la respuesta y la actualización de la interfaz antes del siguiente clic.
- El escenario no requiere agregar productos ni modificar el carrito.

## 4. Pasos detallados para reproducir

| Paso | Acción | Verificación / evidencia de la ejecución relevada |
|---:|---|---|
| 1 | Ingresar en https://demoblaze.com/ (o /index.html). | Se visualiza el catálogo general sin filtros. |
| 2 | Limpiar el registro de Network y recargar la página. Esperar la carga del catálogo. | Identificar GET /entries; HTTP 200 OK. |
| 3 | Abrir la pestaña Response de /entries. Registrar Items[*].id, títulos y LastEvaluatedKey.id. | 9 productos, IDs 1 a 9. Cursor recibido: "9". El primero es Samsung galaxy s6 (ID 1). |
| 4 | Desplazarse al final del catálogo y presionar **Next** una vez. | Se genera POST /pagination. En Payload, verificar {"id":"9"}. |
| 5 | Esperar la actualización del catálogo y revisar Response. Registrar los IDs y el cursor. | 6 productos, IDs 10 a 15. Cursor "15"; ScannedCount: 6; HTTP 200 OK. |
| 6 | Presionar **Previous** una vez. | Se genera POST /pagination. Payload observado: {"id":"1"}. |
| 7 | Esperar la respuesta y comparar Items[*].id y los productos representados con la primera página capturada en el paso 3. | El response devuelve 9 productos, IDs 2 a 10, cursor "10"; ScannedCount: 9; HTTP 200 OK. Se omite Samsung galaxy s6 (ID 1) y se incorpora Apple monitor 24 (ID 10). |
| 8 | Presionar **Next** nuevamente. Revisar Payload y Response. | Payload {"id":"10"}. Se recuperan 5 productos, IDs 11 a 15, cursor "15"; ScannedCount: 5; HTTP 200 OK. El producto ID 10 ya no forma parte de esta página. |
| 9 | Alternar Previous y Next varias veces, esperando cada actualización. | El comportamiento se mantiene en las pruebas realizadas: los payloads alternan entre "1" y "10", sin recuperar el conjunto inicial. |
| 10 | Guardar capturas de Network y del catálogo; comparar los IDs de las páginas con el registro inicial. | Registrar las diferencias, la secuencia de acciones y los cursores. |

Los valores concretos de IDs y cantidades corresponden al catálogo observado durante el relevamiento; no son constantes que deban codificarse en las aserciones automatizadas.

## 5. Resultado esperado

- **Next** recupera la página siguiente del catálogo sin superposición con la anterior.
- **Previous**, después de avanzar una página, permite recuperar el mismo conjunto de productos de la primera página.
- Al avanzar nuevamente con **Next**, se recupera el mismo conjunto de productos de la segunda página original, bajo la condición de que el catálogo no haya cambiado entre acciones.
- Todos los productos recibidos se presentan correctamente en la UI, sin omisiones, incorporaciones inesperadas ni duplicaciones.
- El comportamiento es consistente en navegaciones sucesivas.

En la muestra relevada, el retorno debería restituir IDs 1–9 y el avance siguiente IDs 10–15.

## 6. Resultado obtenido

| Acción | Método y endpoint | Request: id | Response: Items[*].id | Cantidad | LastEvaluatedKey.id | ScannedCount | HTTP |
|---|---|---|---|---:|---|---:|---|
| Carga inicial | GET /entries | — | 1–9 | 9 | "9" | No informado | 200 |
| Next | POST /pagination | "9" | 10–15 | 6 | "15" | 6 | 200 |
| Previous | POST /pagination | "1" | 2–10 | 9 | "10" | 9 | 200 |
| Next nuevamente | POST /pagination | "10" | 11–15 | 5 | "15" | 5 | 200 |

### Diferencias identificadas

| Transición | Producto faltante respecto de la página esperada | Producto incorporado inesperadamente |
|---|---|---|
| Previous | ID 1 – Samsung galaxy s6 | ID 10 – Apple monitor 24 |
| Next posterior a Previous | ID 10 – Apple monitor 24 | Ninguno |

La coincidencia en la cantidad de productos al retroceder no garantiza la integridad: ambos conjuntos contienen nueve registros, pero sus identidades difieren.

## 7. Evidencia técnica

Servicio:

```http
POST https://api.demoblaze.com/pagination
```

Solicitud observada al presionar Previous:

```json
{"id":"1"}
```

Respuesta HTTP 200, resumen de campos relevantes (no response literal):

```json
{
  "idsRecibidos": [2,3,4,5,6,7,8,9,10],
  "LastEvaluatedKey": {"id":"10"},
  "ScannedCount": 9
}
```

Solicitud del siguiente Next:

```json
{"id":"10"}
```

Respuesta HTTP 200, resumen de campos relevantes (no response literal):

```json
{
  "idsRecibidos": [11,12,13,14,15],
  "LastEvaluatedKey": {"id":"15"},
  "ScannedCount": 5
}
```

**Evidencia disponible:** captura de DevTools con múltiples solicitudes /pagination y payload {"id":"10"}, más los responses relevados manualmente para las transiciones iniciales.

Conservar las capturas sin cookies, tokens, datos de autenticación ni información de pago. La evidencia automatizada del 16/12/2026 confirma tanto las diferencias de las respuestas HTTP como la correspondencia del catálogo visualizado con las respuestas recibidas en las tres transiciones verificadas.

## 8. Impacto y análisis técnico

La inconsistencia afecta la navegación del usuario y puede dejar productos fuera de la página que esperaba recuperar. Un único control de HTTP 200 o de cantidad de tarjetas no detectaría el defecto.

El comportamiento observado es compatible con una consulta por cursor exclusivo: al enviar "1", se recuperan los productos posteriores al ID 1. El frontend parece reutilizar el cursor retornado por esa consulta al avanzar nuevamente.

La causa raíz no está determinada. Se recomienda revisar:

- La construcción del cursor enviado por Previous.
- La semántica de inclusión/exclusión del identificador en el servicio de paginación.
- El manejo del historial de cursores y la correspondencia entre estado de navegación y consulta al backend.

No se acreditó pérdida de datos persistidos, ni se atribuye el defecto definitivamente al frontend o backend. Se propone severidad media porque la navegación es incorrecta, sin evidencia de bloqueo total del catálogo o de la compra.

## 9. Trazabilidad y criterios de cierre

- **API-001:** contrato y consistencia UI/API de las dos páginas observadas al avanzar. Forma parte de @regression.
- **API-002:** verifica que Previous restituya el conjunto inicial. Está identificado con @known-issue hasta resolver y validar el defecto. No se modifica la aserción para aceptar el comportamiento incorrecto.
- Ejecutar el caso automatizado con:

```powershell
npx playwright test tests/catalog.spec.ts --grep "API-002" --headed
```

**Criterios de aceptación del retest:**

1. La secuencia Inicio → Next → Previous recupera exactamente los IDs de la primera página, sin omisiones, incorporaciones inesperadas o duplicados.
2. Un nuevo Next recupera los IDs de la segunda página original, con el catálogo sin cambios.
3. El comportamiento se conserva al repetir la navegación.
4. La UI representa la respuesta correspondiente a cada navegación.
5. La regresión de catálogo y el caso API-002 finalizan correctamente; una vez resuelto el defecto, retirar @known-issue e incorporar API-002 a @regression.

**Fuera del alcance del hallazgo:** comportamiento al presionar Next desde la última página sin haber utilizado Previous; requiere una prueba de límite independiente.

## 10. Resultado automatizado

**API-002: FAIL — DEF-001 confirmado.** Ejecución en Chromium del 16/12/2026, duración del caso 5,6 s. Los tres estados del catálogo superaron sus comprobaciones UI/API. El fallo se produce en la aserción de igualdad exacta de IDs al regresar, no en un locator ni en un timeout. Se adjunta [evidencia JSON seleccionada](../evidencias/DEF-001-comparacion.json).
