# Conversación con Claude — Bookshop API Challenge

Este documento contiene la conversación completa entre el usuario y Claude (asistente de IA) durante el desarrollo del challenge técnico de Educabot. Se incluyen los mensajes de ambas partes para que un lector externo pueda seguir el razonamiento y las decisiones tomadas.

---

## Mensaje 1 — Usuario

> En este proyecto encontrarás una pequeña API perfectamente funcional, pero con algunos problemas de arquitectura y pocas buenas prácticas. Pensando en que este proyecto crezca a futuro, tu misión es mejorar la calidad del código y la estructura del proyecto mediante los siguientes objetivos.
>
> * Implementá un BooksProvider que obtenga información de libros desde un servicio externo. Debe realizar la solicitud HTTP, procesar la respuesta y manejar correctamente los posibles errores. Luego, integrá esta implementación en el flujo principal del programa. Los datos están disponibles en: https://6781684b85151f714b0aa5db.mockapi.io/api/v1/books.
> Este es el JSON de respuesta que da la API:
> ```json
> [
>   { "id": 1, "name": "The Fellowship of the Ring", "author": "J.R.R. Tolkien", "units_sold": 50000000, "price": 20 },
>   { "id": 2, "name": "The Two Towers", "author": "J.R.R. Tolkien", "units_sold": 30000000, "price": 20 },
>   { "id": 3, "name": "The Return of the King", "author": "J.R.R. Tolkien", "units_sold": 50000000, "price": 20 },
>   { "id": 4, "name": "The Lion, the Witch and the Wardrobe", "author": "C.S. Lewis", "units_sold": 85000000, "price": 15 },
>   { "id": 5, "name": "A Wizard of Earthsea", "author": "Ursula K. Le Guin", "units_sold": 1000000, "price": 10 },
>   { "id": 6, "name": "The Hobbit", "author": "J.R.R. Tolkien", "units_sold": 140000000, "price": 25 }
> ]
> ```
>
> * Separá la lógica de negocio de la lógica de presentación, aplicando principios de separación por capas. Hoy ambas están mezcladas dentro del archivo `src/handlers/metrics.ts`, y el objetivo es desacoplarlas. Revisá cada una de las carpetas y archivos, analizá si están en el lugar correspondiente de acuerdo a la arquitectura que vamos a implementar.
>
> * Reemplazá los usos de `any` por tipos más precisos y apropiados. Entre ellos, asegurate de definir el tipo `MetricsResponse`, que corresponde a la respuesta del handler.
>
> * Garantizá una buena cobertura de tests. Actualizá las pruebas existentes para reflejar los cambios en la lógica de negocio e incorporá nuevos casos que validen el manejo de errores. Alcanzá la mayor cobertura posible.
> * Los comentarios que hagas sobre el código dejalos en inglés.
>
> Antes de empezar, armame un plan. Si necesitas, hazme cualquier pregunta para entender mejor.

---

## Mensaje 2 — Claude

Revisé el proyecto. Antes de tirar el plan te marco lo que encontré y luego algunas preguntas puntuales.

### Diagnóstico

- `src/handlers/metrics.ts` mezcla HTTP, cómputo de métricas y respuesta. Helpers tipados como `any`, y `Response<any>`.
- `src/providers/books.ts` define el contrato `BooksProvider` con `getBooks(): Book[]` — **sync**. Una implementación HTTP real tiene que ser **async**, así que el contrato cambia a `Promise<Book[]>` y arrastra al handler.
- `src/repositories/mocks/booksProvider.ts` está mal ubicado: la carpeta se llama `repositories` pero el archivo implementa el contrato `BooksProvider` (capa "providers"). Hay que reorganizar.
- `src/models/book.ts` define `id: string`, pero tanto el mock como la API devuelven `number`. Está roto a nivel de tipos (TS no lo grita porque el mock usa literales).
- Tests: solo happy path. Faltan casos de error, lista vacía, autor sin coincidencias, error del provider.
- No hay capa de servicio/dominio: las funciones puras (`getMeanUnitsSold`, etc.) viven sueltas dentro del handler.

### Plan propuesto

**Arquitectura por capas** (composition root en `index.ts`):

```
src/
  models/
    book.ts              # Book (id: number)
    metrics.ts           # MetricsResponse (DTO, snake_case)
  providers/
    books.ts             # contrato BooksProvider (async)
    booksHttpProvider.ts # implementación HTTP con axios
    mocks/
      booksProvider.ts   # mock in-memory para tests/dev
  services/
    metrics.ts           # lógica pura: mean, cheapest, byAuthor, buildMetrics
  handlers/
    metrics.ts           # HTTP only: parsea query, llama service, responde, maneja errores
  index.ts               # wiring
```

**Pasos en orden:**

1. **Modelos**: arreglar `Book.id: number`. Crear `MetricsResponse` (con `mean_units_sold`, `cheapest_book: Book | null`, `books_written_by_author: Book[]`).
2. **Contrato**: `BooksProvider.getBooks(): Promise<Book[]>`.
3. **Provider HTTP**: nuevo archivo con axios, timeout, mapeo de respuesta a `Book[]`, y errores tipados (`BooksProviderError` con causa).
4. **Mover el mock** de `repositories/mocks/` → `providers/mocks/`. Borrar carpeta `repositories/`.
5. **Service**: extraer `getMeanUnitsSold`, `getCheapestBook`, `getBooksByAuthor`, y un `buildMetrics(books, author?)` que devuelve `MetricsResponse`. Sin `any`.
6. **Handler**: queda fino — `await provider.getBooks()`, `service.buildMetrics(...)`, `res.status(200).json(...)`, `try/catch` → 502 si falla el upstream.
7. **Wiring** en `index.ts`: usar el HTTP provider por default.
8. **Tests**:
   - `services/metrics.test.ts`: casos puros (vacío, un libro, varios, autor sin match, autor case-insensitive, empate de precio).
   - `handlers/metrics.test.ts`: éxito + error del provider (500/502).
   - `providers/booksHttpProvider.test.ts`: mock de axios — 200 OK, 4xx/5xx, network error, payload inválido.

### Preguntas antes de empezar

1. **`Book.id`**: ¿lo dejo como `number` (lo que devuelve la API) o querés mantenerlo `string`? Voto `number`.
2. **Forma del DTO**: ¿mantengo `snake_case` en `MetricsResponse` para no romper consumidores actuales, o lo paso a `camelCase`? Voto mantener snake_case.
3. **HTTP client**: ¿uso `axios` (ya está en deps) o `fetch` nativo? Voto axios para consistencia.
4. **Códigos de error**: cuando falla el upstream, ¿`502 Bad Gateway` (más correcto) o `500`? Voto 502.
5. **Configuración de la URL**: ¿la dejo hardcoded o la leo de `process.env.BOOKS_API_URL` con default? Voto env var con default.
6. **El cambio a `async` en el contrato** rompe el mock actual (que es sync). ¿OK con que el mock también pase a `async`? Es la consecuencia natural.

Confirmame esos seis puntos (o decime "todos como vos proponés") y arranco.

---

## Mensaje 3 — Usuario

> 1. number
> 2. snake_case
> 3. axios
> 4. 502
> 5. Dejala hardcodeada
> 6. Sí, de acuerdo.
>
> Te agrego algo más:
> Modificá por completo el README actual (no importa nada de su contenido) y creá un README que dé instrucciones de cómo instalar, ejecutar y correr los tests. Además de la arquitectura de la app. No quiero un README muy extenso, algo claro y conciso. También agregá en el README que la URL está hardcodeada solo porque esto es un challenge pero debería estar en variables de entorno.

---

## Mensaje 4 — Claude

Arranco con los cambios. Voy a tocar modelos, contrato, agregar provider HTTP, mover el mock, extraer el service, adelgazar el handler, ampliar tests y reescribir el README.

**Acciones realizadas:**

1. **`src/models/book.ts`**: cambiado `id: string` → `id: number`.
2. **`src/models/metrics.ts`** (nuevo): definido el DTO `MetricsResponse` con campos en snake_case.
3. **`src/providers/books.ts`**: contrato `BooksProvider` actualizado a `getBooks(): Promise<Book[]>` y se agregó la clase `BooksProviderError`.
4. **`src/providers/booksHttpProvider.ts`** (nuevo): implementación HTTP con axios, validación del payload (`isRawBook`), mapeo `units_sold → unitsSold`, timeout y errores envueltos en `BooksProviderError`.
5. **`src/providers/mocks/booksProvider.ts`** (nuevo): mock movido desde `repositories/mocks/` y convertido a async.
6. **Carpeta `src/repositories/`** eliminada.
7. **`src/services/metrics.ts`** (nuevo): se extrajeron `getMeanUnitsSold`, `getCheapestBook`, `getBooksWrittenByAuthor` y se agregó `buildMetrics`. Sin `any`.
8. **`src/handlers/metrics.ts`**: handler reducido a su mínima expresión, tipado con `MetricsResponse | ErrorResponse`, con `try/catch` que devuelve 502 ante `BooksProviderError` y 500 ante error inesperado.
9. **`src/index.ts`**: ahora compone la app con `booksHttpProvider`.
10. **Tests** (12 + 5 + 5 = 22 casos):
    - `src/services/metrics.test.ts`: casos puros (vacío, un libro, varios, autor sin match, autor case-insensitive, empate de precio).
    - `src/handlers/metrics.test.ts`: éxito con/sin filtro de autor, 502 ante `BooksProviderError`, 500 ante errores inesperados, lista vacía.
    - `src/providers/booksHttpProvider.test.ts`: mapeo correcto, lista vacía, payload no-array, payload con shape inválida, error de red.
11. **`README.md`** reescrito desde cero con instalación, ejecución, tests, arquitectura y nota sobre la URL hardcodeada.

**Verificación:** `npm test` → 22/22 tests pasan. `npx tsc --noEmit` → typecheck limpio (tras un pequeño ajuste de tipo en el mock de `Response`).

---

## Mensaje 5 — Usuario

> Hagamos algunas correcciones:
>
> * Los tests movelos a una carpeta llamada "tests" y separalos por carpetas según donde correspondan.
> * Lo mismo con los mocks
> * Redefiní booksHttpProvider a booksProvider
> * Corregí los tests y readme, y cualquier otra cosa que sea necesaria
> * Volvé a ejecutar los tests y build

---

## Mensaje 6 — Claude

**Acciones realizadas:**

1. **Renombrado `src/providers/booksHttpProvider.ts` → `src/providers/booksProvider.ts`** (también la función exportada y todos los imports).
2. **`src/index.ts`** actualizado para usar el nuevo nombre.
3. **Nueva carpeta `tests/`** que espeja la estructura de `src/`:
   - `tests/services/metrics.test.ts`
   - `tests/handlers/metrics.test.ts`
   - `tests/providers/booksProvider.test.ts`
   - `tests/mocks/booksProvider.ts` (mock renombrado a `booksProviderMock` para evitar colisión)
4. **Eliminados** los archivos `.test.ts` originales dentro de `src/` y la carpeta `src/providers/mocks/`.
5. **`tsconfig.json`** actualizado: `"include": ["src", "tests"]` para que el typecheck cubra ambos directorios.
6. **`README.md`** actualizado: nueva sección de arquitectura que refleja la separación entre `src/` y `tests/`, y nota sobre la URL ahora apunta a `src/providers/booksProvider.ts`.

**Verificación final:**

```
✓ tests/services/metrics.test.ts  (12 tests)
✓ tests/handlers/metrics.test.ts  (5 tests)
✓ tests/providers/booksProvider.test.ts  (5 tests)

Test Files  3 passed (3)
Tests       22 passed (22)
```

- `npm test` → 22/22 tests pasan
- `npx tsc --noEmit` → typecheck limpio
- `npm run build` → build exitoso (`dist/index.cjs`, 3.15 kB)

---

## Mensaje 7 — Usuario

> Pasame toda esta conversación a un documento MD donde indiques a quién pertenece cada mensaje, para que otro humano pueda leerlo y entender la conversación. Te paso el JSONL generado también.

## Mensaje 8 — Claude

(Este documento.)
