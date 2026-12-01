# Ropero de Ventas

Sistema web de catálogo y venta de prendas. Frontend en **React + Vite** con un
servicio PHP auxiliar para los cuadernos (`public/api/cuadernos.php`).

## Requisitos

- Node.js 18+
- PHP 8+ (o XAMPP instalado en `C:/xampp/php/php.exe`)

## Instalación

```bash
npm install
cp .env.example .env.local   # en Windows: copy .env.example .env.local
```

Luego edita `.env.local` con tu API key de Google Sheets y el ID del libro.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo (Vite + PHP en un puerto libre) |
| `npm run build` | Compila la versión de producción en `dist/` |
| `npm run preview` | Previsualiza la build de producción |

## Estructura

```
public/            Archivos estáticos (imágenes de prendas, API PHP)
src/
  components/      Componentes React
  data/            Datos y acceso a Google Sheets
  hooks/           Hooks personalizados
  app.jsx          Componente raíz
  main.jsx         Punto de entrada
```

## Despliegue (GitHub Pages)

El sitio se publica automáticamente en cada push a `main` mediante
`.github/workflows/deploy.yml`.

- URL: https://facturacion-jpg.github.io/ropero-ventas/
- La base de Vite se define con `VITE_BASE_PATH` en el workflow (`/ropero-ventas/`).
- GitHub Pages solo sirve archivos estáticos: **los cuadernos privados (PIN)
  necesitan el servicio PHP y solo funcionan en la versión local** con XAMPP.

## Nota sobre variables de entorno

`.env.local` contiene secretos y **no** se sube al repositorio. Solo se versiona
`.env.example` con valores de ejemplo.
