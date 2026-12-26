# ClinicMetrics: accesos vasculares en hemodiálisis

**Ver el dashboard: https://clinic-metrics.onrender.com**

Puedes entrar como visitante, sin contraseña. Usa el plan gratuito de Render, así que la primera carga puede tardar alrededor de un minuto.

Dashboard para seguir las fístulas, los injertos y los catéteres de una red de hemodiálisis **inventada**, con pacientes **ficticios**. Es un proyecto personal de portafolio y no sirve para tomar decisiones clínicas.

## Qué se puede hacer

- **Un indicador manda en toda la página:** al elegirlo cambian la tendencia, el mapa por mes y los desgloses por unidad, turno y tiempo en diálisis.
- **Filtros cruzados:** un clic en una barra o en un mes filtra todo. Los filtros quedan en la URL.
- **Pacientes:** lista con alertas y la historia de accesos de cada uno en una línea de tiempo.
- **Usuarios y roles:** crear, editar, activar, desactivar y eliminar cuentas, con registro de actividad.
- **Exportar:** PDF del reporte, imagen de cada tarjeta y CSV de pacientes.
- **Modo presentación**, tema claro y oscuro, español e inglés.

## Indicadores

| Indicador | Cálculo | Meta | Origen de la meta |
|---|---|---|---|
| Pacientes con fístula | Pacientes que usan fístula al cierre del mes ÷ pacientes en tratamiento | ≥ 66% | Fistula First [1] |
| Catéter de más de 90 días | Pacientes con el mismo catéter por más de 90 días ÷ pacientes en tratamiento | ≤ 10% | KDOQI 2006, límite general para catéteres [1] |
| Infecciones de catéter | Infecciones ÷ días de catéter × 1,000 | ≤ 1.5 | KDOQI 2019 [2] |
| Accesos con intervenciones de más | Fístulas e injertos con más de 3 intervenciones en 12 meses ÷ fístulas e injertos en uso | ≤ 5% | Límite de 3: KDOQI 2019 [2]. El 5% es interno de la demo |
| Fístulas que maduran | Fístulas usadas dentro de los 180 días desde su creación ÷ fístulas que cumplieron ese plazo | ≥ 70% | Plazo: KDOQI 2019 [3]. El 70% es interno de la demo |
| Plan de acceso al día | Pacientes con el plan revisado en los últimos 365 días ÷ pacientes en tratamiento | ≥ 90% | Revisión anual: KDOQI 2019 [3]. El 90% es interno de la demo |

En un periodo de varios meses, los indicadores de pacientes promedian el cierre de cada mes. La alerta de "3 o más intervenciones en 6 meses" también sale de KDOQI 2019 [3].

El corte de 90 días es una simplificación: CMS cuenta tres meses completos seguidos con catéter y excluye algunos casos, como pacientes con expectativa de vida limitada [4].

**Fuentes**

1. [Artículo sobre la iniciativa Fistula First y las metas de KDOQI 2006](https://pmc.ncbi.nlm.nih.gov/articles/PMC5693683)
2. [Perspectiva coreana sobre las guías KDOQI 2019](https://www.krcp-ksn.org/journal/view.php?viewtype=pubreader&number=6004), Kidney Research and Clinical Practice
3. [KDOQI Clinical Practice Guideline for Vascular Access: 2019 Update](https://www.kidney.org/sites/default/files/2026-07/2019-kdoqi-guideline-vascular-access.pdf)
4. [CMS ESRD Measures Manual 12.0](https://www.cms.gov/files/document/esrd-measures-manual-v12-0.pdf)

## Roles

| Rol | Reporte y pacientes | Usuarios |
|---|---|---|
| Administración | Todas las unidades | Administra |
| Analista | Todas las unidades | Sin acceso |
| Jefatura de unidad | Solo su unidad; el servidor responde 403 si pide otra | Sin acceso |
| Visitante | Todas las unidades | Solo mira cuentas de ejemplo |

Los perfiles de visitante y de jefatura de Parque entran sin clave desde la portada. Las claves se guardan cifradas con scrypt, y un cambio de rol o una baja cierran las sesiones abiertas de esa cuenta.

## Tecnologías

React 19, TypeScript, Vite, Tailwind CSS 4 y Recharts. Node 22 y Express. Vitest y Supertest.

```text
shared/   indicadores, generador de datos, cálculo del reporte y reglas de usuarios
server/   API, sesiones, permisos y almacenamiento de usuarios
src/      interfaz
tests/    reglas clínicas, cálculos, permisos y gestión de usuarios
```

## Ejecutarlo

Necesita Node 22.18 o superior.

```bash
npm install
npm run build
ADMIN_CORREO=tu-correo@example.com ADMIN_CLAVE='12 caracteres o más' DATOS_DIR=./datos npm start
```

Se abre en http://localhost:4000. Las variables están explicadas en `.env.example`. Para desarrollar, usa dos terminales: `npm run dev:api` y `npm run dev`.

```bash
npm test
npm run lint
npm run build:estatico   # versión sin servidor en dist-estatico/
```

## Publicarlo en Render

En Render: **New → Blueprint** y elige este repositorio. `render.yaml` crea un servicio gratuito y pide el correo y la clave de administración.

**Límite del plan gratuito:** no tiene disco, así que los usuarios creados desde la pantalla se pierden cuando el servicio se reinicia. La cuenta de administración no se pierde. Para conservarlos hace falta un plan con disco y la variable `DATOS_DIR`.

## Sobre los datos

`shared/generar.ts` crea los pacientes con una semilla fija: siempre salen los mismos números. Solo tienen un código, sin nombre, documento ni fecha de nacimiento, y ningún dato proviene de una persona o institución real.
