# Gulets 🍄

Aplicación para registrar las setas recogidas (especie, cantidad, fecha y ubicación) y verlas en un panel de gráficos.
Aplicació per registrar els bolets collits (espècie, quantitat, data i ubicació) i veure'ls en un tauler de gràfics.

- **Idiomas / Idiomes:** castellano y català (botón ES/CA arriba a la derecha).
- **Funciona en Android y en el portátil**: es una PWA (app web instalable). Funciona sin conexión.
- **37 especies predefinidas** habituales en España, con nombre en castellano, catalán y científico. Se pueden editar, ocultar y añadir nuevas.
- **Ubicaciones propias** con zona/comarca y coordenadas GPS opcionales.
- **Importar ubicaciones** desde Google My Maps o Google Earth (KML/KMZ), GPS (GPX), GeoJSON o CSV.
- **Mapa de salidas** (OpenStreetMap) con los mismos filtros del panel: año, temporada, mes, ubicación y especie.
- **Panel** con filtros (año, estación, ubicación, especie), indicadores y gráficos predefinidos
  (por especie, ubicación, estación, mes, año). Se pueden añadir gráficos propios:
  columnas, barras, donut, circular o líneas, agrupando por especie, ubicación, zona, estación,
  temporada (sep–ago), mes, año o comestibilidad, con desglose opcional (barras apiladas).
- **Ficha de cada especie** con foto y descripción de Wikipedia, meses de temporada y avisos de confusiones peligrosas.
- **Al Plat**: propiedades culinarias y nutricionales, y recetas por tipo de seta (también recetas propias), mostrando solo las setas seleccionadas
  (por defecto, las que has recogido).
- **Ajustes**: unidad de peso (kg o g) y temporadas personalizadas (nombre, mes de inicio y de fin).
- **Cuentas de usuario** (opcional, con Firebase): cada usuario tiene sus datos en la nube, sincronizados entre
  el móvil y el portátil y disponibles sin conexión. Ver [FIREBASE.md](FIREBASE.md).
- **Compartir con amigos** (con cuenta): cada usuario elige con quién comparte sus datos, en solo lectura, y si
  pueden ver sus ubicaciones exactas. Los amigos aparecen como pestañas «Yo · Anna · …» en Salidas y Panel.
- **Copias de seguridad**: exportar/importar JSON y exportar CSV para Excel.

> Sin Firebase configurado, los datos se guardan solo en el navegador de cada dispositivo. Para pasarlos entre
> el móvil y el portátil usa *Ajustes → Exportar copia* e *Importar copia*.

## Seguridad de los datos

- **Con cuenta**: cada usuario solo puede leer y escribir sus datos (reglas de Firestore). Los cambios se guardan
  primero en el dispositivo y se suben solos; sin conexión quedan pendientes y se suben al recuperarla, aunque se cierre la app.
  Si un envío falla, la app guarda una copia local, lo reintenta y lo recupera al volver a abrirla.
  El icono de la nube indica el estado: guardado, pendiente o error. Al cerrar sesión con cambios pendientes, avisa.
- **Al entrar por primera vez** en un dispositivo con datos guardados sin cuenta, la app ofrece añadirlos a la cuenta
  (sin duplicar). También se puede hacer después desde *Ajustes*.
- **Sin cuenta**: la app pide almacenamiento persistente al navegador y recuerda hacer una copia de seguridad cada 30 días.

## Probar en local

Requiere [Node.js](https://nodejs.org/) (sin dependencias):

```
node tools/serve.js
```

y abre <http://localhost:5173>.

## Publicar con GitHub Pages

1. Sube este repositorio a GitHub.
2. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
3. La app quedará en `https://<tu-usuario>.github.io/<repositorio>/`.

### Instalar en Android
Abre esa dirección en Chrome → menú **⋮ → Instalar aplicación** (o «Añadir a pantalla de inicio»).

### Instalar en el portátil
Abre la dirección en Chrome o Edge → icono **Instalar** en la barra de direcciones.

### APK opcional
Si en el futuro quieres un `.apk` (p. ej. para Google Play), puedes generarlo desde la URL publicada con
[PWABuilder](https://www.pwabuilder.com/) sin cambiar el código.

## Estructura

| Archivo | Contenido |
|---|---|
| `index.html` | Estructura de la app |
| `css/styles.css` | Estilos (tema claro/oscuro, móvil y escritorio) |
| `js/i18n.js` | Textos en castellano y catalán |
| `js/data.js` | Especies predefinidas, temporada y avisos, gráficos predefinidos |
| `js/culinary.js` | Propiedades culinarias y nutricionales |
| `js/recipes.js` | Recetas (castellano y catalán) |
| `js/cloud.js` | Cuentas y sincronización (Firebase) |
| `js/firebase-config.js` | Configuración de Firebase (vacía = modo local) |
| `firestore.rules` | Reglas de seguridad de Firestore |
| `js/charts.js` | Gráficos SVG (sin librerías externas) |
| `js/app.js` | Lógica: salidas, catálogo, panel, ajustes |
| `sw.js` | Service worker (modo sin conexión). **Sube `CACHE` al publicar cambios.** |
| `tools/make-icons.js` | Genera los iconos PNG |
| `tools/serve.js` | Servidor local de pruebas |

⚠ Los datos de comestibilidad son orientativos. No consumas ninguna seta sin la identificación segura de un experto.
