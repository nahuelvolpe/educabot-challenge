# Bookshop API

Pequeña API en Node.js + TypeScript que expone métricas sobre un catálogo de libros obtenido desde un servicio externo.

## Requisitos

- Node.js 20+
- npm

## Instalación

```bash
npm install
```

## Ejecución

Modo desarrollo (recarga en caliente):

```bash
npm run dev
```

Build y ejecución productiva:

```bash
npm run build
npm start
```

El servidor levanta por defecto en `http://localhost:3000`.

### Endpoint

- `GET /` — devuelve `MetricsResponse`. Acepta el query param opcional `?author=<nombre>`.

## Tests

```bash
npm test            # ejecución única
npm run test:watch  # modo watch
npm run test:coverage
```

Los tests viven en `tests/`, espejando la estructura de `src/`.

## Arquitectura

Separación en capas, con composition root en `src/index.ts`:

```
src/
  models/        # Tipos de dominio y DTOs (Book, MetricsResponse)
  providers/     # Acceso a datos: contrato BooksProvider + implementación HTTP
  services/      # Lógica de negocio pura (cómputo de métricas)
  handlers/      # Capa HTTP: parsea request, invoca service, formatea response
  index.ts       # Wiring de dependencias y arranque del servidor

tests/
  services/      # Tests unitarios de la lógica de negocio
  handlers/      # Tests del handler HTTP (éxito + manejo de errores)
  providers/     # Tests del provider con axios mockeado
  mocks/         # Mocks reutilizables (p. ej. BooksProvider in-memory)
```

Flujo de una request: `handler` → `service` (lógica pura) ← `provider` (datos). El handler solo se encarga de HTTP y mapeo de errores (502 ante fallos del upstream, 500 ante errores inesperados).

## Nota sobre configuración

La URL del servicio externo de libros está **hardcodeada** en `src/providers/booksProvider.ts` únicamente porque esto es un challenge. En un proyecto real debería leerse desde variables de entorno (por ejemplo `BOOKS_API_URL`) y validarse al arranque.
