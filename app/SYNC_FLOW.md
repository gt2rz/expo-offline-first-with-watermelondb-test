# Flujo de Sincronización - Frontend (Expo/WatermelonDB)

Este documento explica cómo la aplicación móvil gestiona los datos de forma offline-first y cómo se sincroniza automáticamente con el servidor.

## 1. Arquitectura Local
La app no consulta directamente al API para mostrar datos. En su lugar:
1. Lee de la base de datos local (**WatermelonDB** con adaptador LokiJS).
2. Las vistas son **reactivas**: si los datos locales cambian (por sync o por el usuario), la UI se actualiza sola.

---

## 2. Estrategia de Sincronización Continua
La app está configurada para sincronizarse en cuatro momentos críticos:

1. **Al inicio**: En cuanto la app carga y detecta red, hace un Pull inicial.
2. **Tras Escritura Local**: Cada vez que el usuario cambia un estado (ej. "Change Status"), la app guarda el cambio localmente e inmediatamente dispara un proceso de Sync en segundo plano.
3. **Al recuperar Conexión**: Usamos `NetInfo` para detectar cuando el iPad/Móvil vuelve a estar online y forzar una sincronización.
4. **Polling Periódico**: Cada **30 segundos** se realiza un "Pull" silencioso para traer cambios hechos por otros usuarios desde el backend.

---

## 3. El Proceso de `sync()` (Paso a Paso)
Ubicación: `app/model/sync.js`

1. **Pull Step**:
   - La app le pregunta a WatermelonDB: "¿Cuándo fue la última vez que sincronizamos satisfactoriamente?" (`lastPulledAt`).
   - Envía ese timestamp al backend (`GET /pull?lastPulledAt=...`).
   - El backend responde con los nuevos datos.
   - WatermelonDB aplica esos cambios localmente de forma atómica.

2. **Push Step**:
   - La app identifica los registros marcados localmente como "pendientes de enviar" (sucios).
   - Los envía al backend (`POST /push`).
   - Si el backend confirma con un `OK`, la app limpia las marcas locales de "pendiente".

---

## 4. Manejo de Conexión (NetInfo)
En `App.js`, monitorizamos el estado:
```javascript
const unsubscribe = NetInfo.addEventListener(state => {
  setIsConnected(state.isConnected);
  if (wasOffline && state.isConnected) {
    handleSync(); // Auto-sync al volver online
  }
});
```

---

## 5. Ventajas de este Flujo
- **Latencia Cero**: El usuario nunca espera a que el API responda para ver sus cambios.
- **Robustez**: Si el servidor se apaga, la app sigue funcionando al 100%. Solo la sincronización se detiene y se reanudará automáticamente cuando el servidor vuelva a estar online.
