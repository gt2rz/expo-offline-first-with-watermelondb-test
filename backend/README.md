# Backend - Express & PostgreSQL

Este es el módulo de backend para el sistema de órdenes. Utiliza Express como servidor y PostgreSQL como base de datos.

## Tecnologías

- **Runtime:** Node.js (v20+)
- **Framework:** Express
- **Base de Datos:** PostgreSQL
- **Contenerización:** Docker

## Estructura de Archivos

- `index.js`: Punto de entrada del servidor y definición de rutas.
- `init.sql`: Script de inicialización de la base de datos (tablas y datos iniciales).
- `Dockerfile`: Configuración para construir la imagen del backend.
- `package.json`: Dependencias y scripts del módulo.

## API Endpoints

El servidor escucha en el puerto `8082`.

### 1. Obtener Órdenes
Muestra todas las órdenes registradas con el detalle de su estado.

- **URL:** `/api/orders`
- **Método:** `GET`
- **Respuesta Exitosa (200 OK):**
  ```json
  [
    {
      "id": 1,
      "date_delivery": "2024-02-20T10:00:00.000Z",
      "status_id": 1,
      "status_name": "creada"
    },
    ...
  ]
  ```

### 2. Actualizar Estado de Orden
Cambia el estado de una orden específica.

- **URL:** `/api/orders/:id/status`
- **Método:** `PATCH`
- **Cuerpo de la petición (JSON):**
  ```json
  {
    "status_id": 2
  }
  ```
- **IDs de Estado Permitidos:**
  - `1`: creada
  - `2`: en camino
  - `3`: entregada

### 3. Sincronización (WatermelonDB Protocol)
Estos endpoints permiten la sincronización offline-first.

#### Pull Changes
- **URL:** `/api/sync/pull`
- **Método:** `GET`
- **Query Params:** `lastPulledAt` (timestamp en ms)
- **Respuesta:** Objeto con `changes` (created, updated, deleted) y `timestamp` del servidor.

#### Push Changes
- **URL:** `/api/sync/push`
- **Método:** `POST`
- **Cuerpo:** Objeto con `changes` locales para aplicar en el servidor.

## Configuración de Base de Datos
La tabla `orders` ahora utiliza:
- `id`: UUID (VARCHAR(36)) generado por el cliente o servidor.
- `created_at` / `updated_at`: Para rastrear versiones.
- `deleted_at`: Para soft deletes (necesario para informar eliminaciones al cliente).

## Scripts Disponibles

Desde la carpeta `backend/`:
- `npm start`: Inicia el servidor con Node.
- `npm run dev`: Igual que start (preparado para futuras extensiones como nodemon).

## Ejecutar con Docker
Para levantar todo el entorno (DB + Backend), ejecuta esto desde la **raíz del proyecto**:
```bash
docker compose up --build
```

## Inicializar la Base de Datos manualmente
Si prefieres inicializar o resetear la base de datos sin recrear el contenedor (o si corres la DB localmente), ejecuta esto desde la carpeta `backend/`:
```bash
npm run init-db
```

# EJEMPLOS DE USO

## Obtener todas las órdenes
```bash
curl http://localhost:8082/api/orders
```

## Cambiar el estado de una orden
Ejemplo: Cambiar orden con ID 1 a estado "en camino" (`status_id: 2`).
```bash
curl -X PATCH \
  -H "Content-Type: application/json" \
  -d '{"status_id": 2}' \
  http://localhost:8082/api/orders/1
```