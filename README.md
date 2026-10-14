# MatchStudio

Base de MatchStudio, una aplicación local para identidad y diseño de equipos de fútbol sala.

## Requisitos

- Node.js 20.19+ o 22.12+
- npm

## Desarrollo

```bash
npm install
npm run dev
```

Vite mostrará la dirección local en la que puedes abrir la aplicación. Para generar la versión de producción, ejecuta `npm run build`; `npm run preview` permite revisarla localmente.

## Funciones implementadas

La navegación, el inicio, el perfil del equipo y la plantilla de jugadores están implementados. Jugadores y diseños se conservan en `localStorage` por equipo. El escudo del equipo admite PNG, JPEG, WebP y SVG filtrado localmente.

El estudio permite crear Matchday, convocatorias desde la plantilla, alineaciones, resultados y MVP; cambiar entre tres composiciones, previsualizar, guardar, editar y exportar PNG de 1080 × 1920. Las fotografías de jugador y escudos adicionales aceptan PNG, JPEG y WebP y se quedan en el navegador.

La gestión estructurada de partidos y la vinculación de diseños a partidos se incorporarán en fases posteriores.
