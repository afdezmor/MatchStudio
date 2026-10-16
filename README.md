# MatchStudio

Aplicación React + Vite para gestionar equipos y crear diseños deportivos. La aplicación mantiene la vista previa y exportación PNG actuales; el acceso privado, la persistencia multi-dispositivo y los archivos se ofrecen mediante Supabase.

## Requisitos y desarrollo local

- Node.js 20.19+ o 22.12+
- npm
- Un proyecto Supabase propio

```bash
npm install
Copy-Item .env.example .env.local
npm run dev
```

Completa `.env.local` con la URL del proyecto y su clave publicable/anon. No uses ni copies `service_role` al frontend. Reinicia Vite después de cambiar las variables. `npm run build` genera `dist/` y `npm run preview` sirve esa compilación localmente.

## Preparar Supabase

1. Crea un proyecto en Supabase y guarda su URL y clave publicable en `.env.local`.
2. En **SQL Editor**, ejecuta `supabase/migrations/202606230001_private_workspaces.sql`. La migración crea perfiles, espacios, membresías, documentos de MatchStudio, políticas RLS y el bucket privado `workspace-assets`.
3. En **Authentication → Sign In / Providers** (ajustes de autenticación), desactiva **Allow new users to sign up / Enable Sign Ups**. No habilites el registro público: MatchStudio no implementa una ruta de registro.
4. En **Authentication → URL Configuration**, configura:
   - **Site URL** local: `http://localhost:5173`
   - **Redirect URLs** local: `http://localhost:5173/**`
   - Añade la URL de producción exacta, por ejemplo `https://tu-dominio.vercel.app`, y su patrón `https://tu-dominio.vercel.app/**`. Sustitúyelos por el dominio real de Vercel y añade también cualquier dominio personalizado.
   - Para las invitaciones y recuperación de contraseña, usa la raíz del sitio (`/`), que es donde MatchStudio procesa el enlace de Supabase.
5. Invita a cada persona desde **Authentication → Users → Invite user**. La persona establece su contraseña desde el enlace recibido. No existe una pantalla de registro público ni un panel de administración propio. Cada cuenta obtiene su espacio privado; solo una membresía añadida explícitamente en Supabase da acceso a otro espacio.
6. Copia el valor de **Project URL** y la clave **Publishable key** (o la clave anon en proyectos que aún la muestran) a `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Son valores del cliente; nunca publiques la clave `service_role`.

## Datos y sincronización

Equipos, jugadores, diseños editables, partidos, clasificación, ajustes de escudos y el equipo activo se guardan como documentos JSON versionables por espacio. RLS limita su lectura y escritura a miembros autorizados. Escudos, fotografías y logotipos que MatchStudio guarda localmente como imágenes se suben al bucket privado; en la base de datos se conserva su referencia, y la aplicación usa URLs temporales de objeto mientras la sesión está abierta para mantener compatibles el editor y la exportación PNG. Las copias JSON convierten esas imágenes temporales de nuevo a datos de imagen para que el archivo de respaldo sea portable.

En el primer inicio con sesión, MatchStudio une los datos locales existentes con los datos de la nube por identificador (si hay conflicto, prevalece la versión remota) y conserva los archivos locales hasta confirmar la escritura en Supabase. Si falla la migración o una subida, la aplicación informa del error y mantiene los datos locales para reintentar. Al cerrar sesión, el caché local se retira del área activa; si la sincronización no pudo completarse, se conserva una copia local privada asociada a esa cuenta para el siguiente inicio en ese navegador.

Los datos que el cliente de AFADE consulta para partidos/clasificación también se sincronizan como parte del documento de partidos. La clave de sesión de Supabase persiste en el navegador mediante el SDK oficial.

## Publicación con GitHub privado y Vercel

1. Sube el proyecto a un repositorio **privado** de GitHub. `.gitignore` excluye `.env*` (excepto `.env.example`), `node_modules`, `dist` y `.vercel`. Revisa que no haya credenciales reales antes de subirlo.
2. En Vercel, selecciona **Add New → Project**, concede acceso al repositorio privado e impórtalo.
3. Usa los valores estándar detectados por Vercel: instalación `npm install`, compilación `npm run build` y directorio de salida `dist`.
4. En **Project Settings → Environment Variables**, añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` para Production y, cuando proceda, Preview. Usa los valores del mismo proyecto Supabase; no subas `.env.local` a GitHub.
5. Despliega y añade el dominio asignado por Vercel a **Authentication → URL Configuration** en Supabase. Añade el dominio personalizado allí si lo utilizas.
6. `vercel.json` dirige las rutas de cliente a `index.html` para que funcionen las recargas directas.

## Verificación

El build local (`npm run build`) comprueba TypeScript y genera el bundle de producción. Después de configurar Supabase, verifica:

1. Sin sesión, abrir directamente la raíz o recargar una URL privada mantiene la pantalla de acceso.
2. En **Authentication → Settings**, deja el registro público desactivado. Una petición directa `POST /auth/v1/signup` con la clave publicable debe devolver error de registro desactivado y no crear el usuario.
3. Invita una cuenta desde **Authentication → Users**, completa la contraseña desde el correo e inicia sesión; prueba también recuperación y cierre de sesión.
4. Crea o edita equipo, jugadores y diseños; cierra e inicia sesión y confirma que siguen disponibles.
5. Inicia sesión en otro dispositivo/navegador e incluye una imagen; verifica que el contenido y la imagen aparecen allí.
6. Repite con dos cuentas invitadas en perfiles de navegador separados y confirma que los documentos y objetos privados de una no son accesibles por la otra.
7. Prueba escudos, fotos, vista previa, edición, exportación PNG y descarga/restauración de un respaldo JSON con imágenes.
8. Comprueba que el despliegue de Vercel compila y que la recarga de una URL de cliente sigue funcionando.

Estas pruebas de extremo a extremo, las políticas RLS/Storage y los enlaces de producción requieren un proyecto Supabase y su dominio real. Sin credenciales no se pueden certificar desde este checkout.
