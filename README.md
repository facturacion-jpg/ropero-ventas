# Ropero de Ventas

Sistema web de catálogo y venta de prendas. Frontend en **React + Vite**.
Los cuadernos privados se guardan en **Google Sheets** a través de un Web App
de **Google Apps Script** (`apps-script/cuadernos.gs`).

## Requisitos

- Node.js 18+
- Una hoja de Google Sheets
- Una cuenta de Google para publicar el Web App de Apps Script
- PHP 8+ (opcional, solo para desarrollo local con XAMPP)

## Instalación

```bash
npm install
copy .env.example .env.local   # en Windows
```

Luego edita `.env.local` si quieres cambiar el libro o la API key.

## Configuración del libro

El libro por defecto ya está configurado en `src/data/config.js`:

- Libro: `11_xET5Bs31VnfH6ANKCVfcaWthA2Wpg0k8VjwZff8gs`
- Hoja principal (`gid`): `10555521`

También puedes cambiarlo en `.env.local`:

```env
VITE_SHEET_ID=11_xET5Bs31VnfH6ANKCVfcaWthA2Wpg0k8VjwZff8gs
VITE_SHEET_GID=0
```

## Configurar Apps Script (necesario para guardar en la hoja)

1. Abre el libro:
   https://docs.google.com/spreadsheets/d/11_xET5Bs31VnfH6ANKCVfcaWthA2Wpg0k8VjwZff8gs/edit
2. Entra a **Extensiones → Apps Script**.
3. Pega el contenido de `apps-script/cuadernos.gs`.
4. Pulsa **Implementar → Nueva implementación → Aplicación web**.
   - **Ejecutar como:** yo
   - **Quién tiene acceso:** Cualquier persona
5. Copia la URL que termina en `/exec`.
6. Pégala en `public/config.js`:

```js
window.ROPERO_CONFIG = {
  cuadernosUrl: "https://script.google.com/macros/s/XXXXXXXX/exec",
};
```

7. Haz commit y push a `main` para que GitHub Pages publique el cambio.

### PIN de cada cuaderno

Los PIN son fijos y no se registran desde la aplicación:

| Cuaderno | PIN |
| --- | --- |
| Compras | 2123 |
| Corte | 6574 |
| Integración | 3036 |
| Gerencia | 4040 |
| Diseño Gustavo | 4569 |
| Diseño Samara | 2130 |
| Diseño Yeny | 5236 |
| Diseño Julitza | 0147 |
| Diseño Alex | 7896 |
| Estefanía (Administradora) | 2028 |
| Analista | 8520 |

**4040 (Gerencia)**, **2028 (Estefanía)** y **8520 (Analista)** son PIN
maestros: abren cualquier cuaderno. Los demás PIN solo abren su propio cuaderno.

Los cambios se guardan únicamente al presionar **Guardar**, tanto en la ficha
como en la ventana de notas. No hay guardado automático.

> Si actualizas `apps-script/cuadernos.gs`, no basta con guardar el archivo:
> en Apps Script usa **Implementar → Administrar implementaciones → editar
> (lápiz) → Versión: Nueva versión → Implementar**. Si no, el Web App sigue
> ejecutando el código anterior.

> Si pegas la URL en `public/config.js` no hace falta recompilar: el archivo se
> publica tal cual. Si prefieres usar una variable, también existe
> `VITE_CUADERNOS_URL` (el workflow la lee de la variable de repositorio
> `VITE_CUADERNOS_URL`).

### Error "CORS policy" o "Failed to fetch"

Síntoma en la consola:

```
Access to fetch at 'https://script.google.com/macros/s/.../exec' ... blocked by CORS policy
No 'Access-Control-Allow-Origin' header is present
```

Casi siempre significa que el Web App **no quedó público**: Google redirige la
petición a `accounts.google.com` y ahí no hay cabeceras CORS.

1. Abre la URL del Web App (`.../exec`) en una **ventana de incógnito**.
   - Debe mostrar un JSON parecido a `{"ok":true,"servicio":"Cuadernos..."}`.
   - Si te pide iniciar sesión, el acceso sigue restringido.
2. En Apps Script: **Implementar → Administrar implementaciones → editar (lápiz)**.
   - **Ejecutar como:** yo
   - **Quién tiene acceso:** **Cualquier persona** (no "Cualquier persona con
     cuenta de Google")
   - Pulsa **Implementar** y vuelve a probar el incógnito.
3. Si tu cuenta es de Google Workspace y la opción "Cualquier persona" no
   aparece o sigue pidiendo login, el administrador de la organización lo está
   bloqueando. En ese caso publica el Web App desde una cuenta personal de
   Gmail, o comparte el libro con esa cuenta.

No uses la URL de "Implementación de prueba" (`/dev`): esa siempre exige sesión.
Usa la URL que termina en `/exec`.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (Vite + PHP en un puerto libre) |
| `npm run build` | Compila la versión de producción en `dist/` |
| `npm run preview` | Previsualiza la build de producción |

## Estructura

```
public/            Archivos estáticos (imágenes, config.js, API PHP)
src/
  components/      Componentes React
  data/            Datos, configuración y acceso a Google Sheets
  hooks/           Hooks personalizados
  app.jsx          Componente raíz
  main.jsx         Punto de entrada
apps-script/
  cuadernos.gs     Web App que lee y escribe en Google Sheets
```

## Despliegue (GitHub Pages)

El sitio se publica automáticamente en cada push a `main` mediante
`.github/workflows/deploy.yml`.

- URL: https://facturacion-jpg.github.io/ropero-ventas/
- La base de Vite se define con `VITE_BASE_PATH` en el workflow (`/ropero-ventas/`).

### Lectura del catálogo

La forma recomendada es mediante el mismo Web App de Apps Script (no necesitas
hacer público el libro). Si en cambio usas `VITE_GOOGLE_API_KEY`, la hoja debe
estar compartida como **Cualquier persona con el enlace → Lector**, porque las
API keys solo acceden a datos públicos.

## Nota sobre variables de entorno

`.env.local` contiene secretos y **no** se sube al repositorio. Solo se versiona
`.env.example` con valores de ejemplo.
