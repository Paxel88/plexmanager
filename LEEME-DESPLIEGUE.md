# PlexManager

App de gestión de usuarios y suscripciones, desplegada en Vercel.

---

## Novedades de la versión 3

La interfaz está reescrita de cero. Los datos de siempre siguen donde estaban:
al cargar, la app detecta el formato antiguo y le añade los campos nuevos sola.

**Siete secciones** en vez de seis, cada una con lo suyo:

| Sección | Qué hace |
| --- | --- |
| Resumen | Ingresos del mes, ingreso recurrente, beneficio neto y quién necesita atención |
| Usuarios | Búsqueda, filtros, orden por columnas y **ficha completa** de cada uno |
| Pagos | Historial filtrable por mes, método y usuario; editar y borrar |
| Gastos | **Nuevo**: lo que te cuesta el servidor, para ver el beneficio real |
| Estadísticas | Comparativa interanual, beneficio neto, top de usuarios, retención |
| Avisos | Calendario de vencimientos y recordatorios listos para WhatsApp o email |
| Ajustes | Preferencias, copias de seguridad y revisión de datos |

**Lo que cambia en el día a día:**

- **Móvil de verdad**: navegación inferior, las tablas se vuelven tarjetas y
  botón flotante para registrar un pago en dos toques.
- **Pagos por meses, no por plan**: un pago dice cuántos meses cubre, así que
  cobrar cinco meses de golpe ya se registra bien. La fecha de vencimiento se
  calcula sola y la ves antes de confirmar.
- **Ficha de usuario**: historial completo, total pagado, antigüedad, notas,
  etiquetas, y un botón para pausar a alguien sin borrarlo.
- **Recordatorios**: la app redacta el mensaje con el nombre, la fecha y el
  importe puestos. Copiar, o abrir WhatsApp directamente.
- **Gráficas propias**, sin librerías externas: ingresos contra gastos, beneficio
  neto mes a mes y comparativa con el año anterior. Todas con vista de tabla.
- **Tema claro y oscuro**, y guardado automático con aviso de si ha fallado.
- **Revisión de datos** en Ajustes: avisa de los precios que parecen el total de
  un plan en vez del precio mensual.

### Sobre tus datos

Nada se pierde ni se reescribe al vuelo salvo un campo nuevo: cada pago pasa a
guardar **cuántos meses cubre**. Se deduce dividiendo el importe entre el precio
mensual del usuario (36 € con precio de 6 € → 6 meses). Si alguno no te cuadra,
se corrige a mano desde Pagos → Editar.

---

## Por qué la primera versión no funcionaba en Vercel

El proyecto original era un servidor de escritorio, no una web desplegable:

1. **`server.js` hacía `server.listen(3000)`.** En Vercel no hay un servidor que
   quede encendido escuchando un puerto: hay *funciones serverless* que se
   despiertan con cada petición. Un `listen()` nunca se ejecuta, así que la API
   simplemente no existía.
2. **Los datos se guardaban con `fs.writeFileSync('datos.json')`.** El disco de
   Vercel es de **solo lectura** y además se descarta en cada invocación. Aunque
   el servidor hubiera arrancado, guardar habría fallado siempre.
3. **`index.html` llamaba a `http://localhost:3000/api/data`.** Desde la web
   desplegada, "localhost" es el ordenador del visitante, no el servidor.
4. **No había `package.json`**, así que Vercel no sabía qué tipo de proyecto era.

## Qué he cambiado

```
plexmanager/
├── public/
│   └── index.html          ← la app (ahora llama a /api/data, ruta relativa)
├── api/
│   ├── data.js             ← función serverless: GET y POST de los datos
│   └── _storage.js         ← capa de almacenamiento (Redis en nube / fichero en local)
├── server.js               ← servidor local, para seguir usándola sin internet
├── INICIAR.bat             ← lanzador de Windows (igual que antes)
├── package.json
├── vercel.json
└── .gitignore
```

> **`datos.json` no debe estar en el repositorio.** Está en `.gitignore` porque
> contiene los emails de tus usuarios y el repositorio es público.

- La API vive en `api/data.js` como función serverless (sin `listen`).
- Los datos se guardan en **Upstash Redis** (plan gratuito) en vez de un fichero.
- `_storage.js` detecta el entorno solo: si encuentra las variables de Redis las
  usa; si no, escribe en `datos.json` como antes. Así la misma carpeta te sirve
  en local y en la nube.
- Contraseña opcional (`APP_PASSWORD`) para que tu URL pública no quede abierta.
- Cero dependencias que instalar: todo usa `fetch` nativo de Node.

---

## Desplegar en Vercel — paso a paso

### 1. Sube el proyecto a GitHub

```bash
cd plexmanager
git init
git add .
git commit -m "PlexManager listo para Vercel"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/plexmanager.git
git push -u origin main
```

> `datos.json` está en `.gitignore` a propósito: tus datos no deben subirse al
> repositorio. Los importarás luego desde la propia app.

### 2. Importa el repo en Vercel

En [vercel.com/new](https://vercel.com/new) → elige el repositorio → **Deploy**.
No hay que tocar nada de la configuración; `vercel.json` ya la trae puesta.

El primer despliegue funcionará, pero los datos **aún no se guardarán**. Falta la
base de datos.

### 3. Añade la base de datos (Upstash Redis, gratis)

En el proyecto de Vercel → pestaña **Storage** → **Create Database** →
**Upstash → Redis** → plan **Free** → **Connect to Project**.

Vercel inyecta automáticamente `KV_REST_API_URL` y `KV_REST_API_TOKEN`. No tienes
que copiar nada a mano.

Este paso es obligatorio: Vercel no conserva `datos.json` entre ejecuciones. Si
Redis no está conectado, PlexManager bloqueará el guardado y mostrará el motivo
en pantalla en lugar de indicar falsamente que los datos se han guardado.

### 4. Pon una contraseña (recomendado)

Settings → **Environment Variables** → añade:

| Name           | Value                  |
| -------------- | ---------------------- |
| `APP_PASSWORD` | la contraseña que uses |

Sin esta variable, cualquiera con la URL puede ver y editar tus datos.

### 5. Vuelve a desplegar

Deployments → el último → **⋯** → **Redeploy**. Las variables de entorno solo se
aplican a despliegues nuevos.

### 6. Carga tus datos actuales

Abre tu URL (`https://tu-proyecto.vercel.app`), introduce la contraseña cuando la
pida y pulsa **Importar** → selecciona tu `datos.json` de siempre. A partir de
ahí todo se guarda en Redis automáticamente.

Después de importar, recarga la página y pulsa **Actualizar** para comprobar que
los datos vuelven desde la nube. En la esquina inferior izquierda debe aparecer
`Guardado HH:MM` después de cada cambio.

---

## Seguir usándola en local

Doble clic en `INICIAR.bat` (o `node server.js`) → http://localhost:3000.
Sin variables de entorno guarda en `datos.json`, exactamente como antes.

Si quieres que la versión local lea y escriba **los mismos datos que la web**,
crea un fichero `.env` con las credenciales de Upstash y arranca con
`node --env-file=.env server.js`.

---

## Si algo falla

| Síntoma                       | Causa habitual                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------- |
| "Sin servidor" en la esquina  | La función `/api/data` devuelve error → mira Vercel → Deployments → Runtime Logs |
| Los cambios no se guardan     | Falta la base de datos, o desplegaste antes de conectarla → Redeploy             |
| Pide la contraseña sin parar  | `APP_PASSWORD` en Vercel no coincide con la que escribes                          |
| Error 404 en `/api/data`      | La carpeta `api/` no llegó a subirse al repositorio                              |
