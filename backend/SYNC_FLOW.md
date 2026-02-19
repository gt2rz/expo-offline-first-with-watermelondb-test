# Flujo de Sincronización - Backend (Node.js/Express)

Este documento explica cómo el backend maneja el protocolo de sincronización de WatermelonDB para mantener la consistencia con la aplicación móvil.

## 1. El Protocolo de Sincronización
El backend implementa dos endpoints principales que siguen el estándar de WatermelonDB:
- `GET /api/sync/pull`: Envía los cambios del servidor al cliente.
- `POST /api/sync/push`: Recibe los cambios del cliente y los aplica en el servidor.

---

## 2. Flujo de Lectura (Pull) - `GET /api/sync/pull`
Cuando el cliente solicita cambios, el backend realiza los siguientes pasos:

1. **Recibir `lastPulledAt`**: El cliente envía un timestamp (número de ms). Si es la primera vez, envía `0`.
2. **Consultar Cambios**:
   - **Creados/Actualizados**: Busca registros donde `updated_at > lastPulledAt` y `deleted_at IS NULL`.
   - **Eliminados**: Busca registros donde `deleted_at > lastPulledAt`.
3. **Clasificar Datos**: 
   - El código separa los registros encontrados en `created` (si `created_at > lastPulledAt`) y `updated` (si `created_at <= lastPulledAt`).
4. **Enviar Respuesta**: Retorna un objeto con los cambios y el timestamp actual del servidor (`serverTime`).

```javascript
// Ejemplo de respuesta
{
  "changes": {
    "orders": {
      "created": [...],
      "updated": [...],
      "deleted": ["uuid-1", "uuid-2"]
    }
  },
  "timestamp": 1708350000000
}
```

---

## 3. Flujo de Escritura (Push) - `POST /api/sync/push`
Cuando el cliente envía sus cambios locales:

1. **Extraer Cambios**: El body contiene un objeto `changes` con las listas `created`, `updated` y `deleted`.
2. **Transacción SQL**: Se abre una transacción para asegurar la integridad.
3. **Aplicar Operaciones**:
   - **Created**: Se insertan usando `ON CONFLICT (id) DO UPDATE` por seguridad.
   - **Updated**: Se actualizan los campos y se pone `updated_at = NOW()`.
   - **Deleted**: Se realiza un "Soft Delete" poniendo `deleted_at = NOW()`.
4. **Commit**: Si todo es correcto, se confirman los cambios.

---

## 4. Conceptos Clave
- **UUIDs**: Es fundamental que el cliente genere los IDs (UUID v4) para evitar colisiones y permitir la creación de registros sin conexión.
- **Soft Deletes**: Los registros nunca se borran físicamente de la tabla `orders` para que otros clientes puedan "saber" que deben eliminarlos de su base de datos local.
- **Timestamps**: Se usa `updated_at` como el reloj maestro para determinar qué datos son "nuevos" para el cliente.
