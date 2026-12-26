<div align="center">

<img src="public/icono.svg" width="88" alt="Ícono de ClinicMetrics">

# ClinicMetrics

**BI y analítica de accesos vasculares para una red de clínicas de hemodiálisis**

[![CI](https://github.com/ValeriaMendez/clinic-metrics/actions/workflows/ci.yml/badge.svg)](https://github.com/ValeriaMendez/clinic-metrics/actions/workflows/ci.yml)

### [Ver el dashboard en vivo](https://clinic-metrics.onrender.com)

Entra con **Entrar como visitante**, sin contraseña. La primera carga puede tardar alrededor de un minuto.

</div>

![Resumen: indicadores con su meta, tendencia y comparación con el año anterior](docs/resumen.png)

## El problema

Cada paciente en hemodiálisis depende de un acceso vascular: una fístula, un injerto o un catéter. El catéter prolongado se asocia con más infecciones, así que una red de clínicas necesita saber a tiempo quién sigue con uno y por qué.

ClinicMetrics reúne ese seguimiento en un solo lugar: desde el indicador de toda la red hasta la historia de accesos de cada paciente.

## Preguntas que responde

| Pregunta de negocio | Dónde se responde |
|---|---|
| ¿Cumplimos las metas y vamos mejor que el año pasado? | **Resumen:** seis indicadores con meta, tendencia y variación |
| ¿Qué unidad, turno o grupo de pacientes explica el resultado? | **Resumen:** mapa por mes y desgloses que filtran con un clic |
| ¿Por qué hay pacientes que siguen con catéter? | **Accesos:** motivo y días con el mismo catéter |
| ¿Las fístulas nuevas maduran a tiempo? | **Accesos:** resultado a los 180 días de su creación |
| ¿A quién hay que atender primero? | **Pacientes:** lista con alertas e historia de cada acceso |

## Capturas

| Accesos | Historia de un paciente |
|---|---|
| ![Vista de accesos con composición, motivos de catéter y maduración](docs/accesos.png) | ![Línea de tiempo con los accesos de un paciente](docs/historia.png) |
| **Entrada** | **Modo oscuro** |
| ![Pantalla de entrada](docs/entrada.png) | ![Resumen en modo oscuro](docs/oscuro.png) |

## Funciones

- **Un indicador manda en toda la página.** Al elegirlo cambian la tendencia, el mapa por mes y los desgloses.
- **Filtros cruzados** que quedan en la URL, para compartir una vista exacta.
- **Reportes:** PDF, imagen de cada tarjeta y CSV de pacientes.
- **Modo presentación**, con una tarjeta por pantalla para reuniones.
- **Usuarios y roles**, con registro de actividad.
- **Español e inglés**, tema claro y oscuro, y diseño adaptable al celular.

## Indicadores

| Indicador | Cálculo | Meta | Origen de la meta |
|---|---|---|---|
| Pacientes con fístula | Pacientes que usan fístula al cierre del mes ÷ pacientes en tratamiento | ≥ 66% | Fistula First [1] |
| Catéter de más de 90 días | Pacientes con el mismo catéter por más de 90 días ÷ pacientes en tratamiento | ≤ 10% | KDOQI 2006, límite general para catéteres [1] |
| Infecciones de catéter | Infecciones ÷ días de catéter × 1,000 | ≤ 1.5 | KDOQI 2019 [2] |
| Accesos con intervenciones de más | Fístulas e injertos con más de 3 intervenciones en 12 meses ÷ fístulas e injertos en uso | ≤ 5% | Límite de 3: KDOQI 2019 [2]. El 5% es un supuesto |
| Fístulas que maduran | Fístulas usadas dentro de los 180 días desde su creación ÷ fístulas que cumplieron ese plazo | ≥ 70% | Plazo: KDOQI 2019 [3]. El 70% es un supuesto |
| Plan de acceso al día | Pacientes con el plan revisado en los últimos 365 días ÷ pacientes en tratamiento | ≥ 90% | Revisión anual: KDOQI 2019 [3]. El 90% es un supuesto |

En un periodo de varios meses, los indicadores de pacientes promedian el cierre de cada mes. La alerta de "3 o más intervenciones en 6 meses" también sale de KDOQI 2019 [3].

El corte de 90 días es una simplificación: CMS cuenta tres meses completos seguidos con catéter y excluye algunos casos, como pacientes con expectativa de vida limitada [4].

<details>
<summary><b>Fuentes</b></summary>

1. [Artículo sobre la iniciativa Fistula First y las metas de KDOQI 2006](https://pmc.ncbi.nlm.nih.gov/articles/PMC5693683)
2. [Perspectiva coreana sobre las guías KDOQI 2019](https://www.krcp-ksn.org/journal/view.php?viewtype=pubreader&number=6004), Kidney Research and Clinical Practice
3. [KDOQI Clinical Practice Guideline for Vascular Access: 2019 Update](https://www.kidney.org/sites/default/files/2026-07/2019-kdoqi-guideline-vascular-access.pdf)
4. [CMS ESRD Measures Manual 12.0](https://www.cms.gov/files/document/esrd-measures-manual-v12-0.pdf)

</details>

## Arquitectura

```mermaid
flowchart LR
  G["Generador de datos<br/>semilla fija"] --> M["Modelo de indicadores<br/>shared/"]
  M --> A["API en Express<br/>sesión, roles y filtros"]
  U[("Usuarios")] <--> A
  A --> W["Dashboard en React"]
  W --> E["PDF, PNG y CSV"]
```

| Capa | Tecnologías |
|---|---|
| Interfaz | React 19, TypeScript, Vite, Tailwind CSS 4, Recharts |
| Servidor | Node 22, Express |
| Calidad | Vitest, Supertest, oxlint, GitHub Actions |
| Despliegue | Render, con `render.yaml` |

```text
shared/   indicadores, generador de datos, cálculo del reporte y reglas de usuarios
server/   API, sesiones, permisos y almacenamiento de usuarios
src/      interfaz
tests/    reglas clínicas, cálculos, permisos y gestión de usuarios
```

## Decisiones de diseño

- **Una sola definición por indicador.** El cálculo vive en `shared/` y lo usan el dashboard, los reportes y las pruebas.
- **Títulos que dicen la conclusión.** Cada tarjeta principal resume el hallazgo antes de mostrar el gráfico.
- **Color por tipo de acceso.** Azul para fístula, verde para injerto y naranja para catéter en todas las vistas que los comparan.
- **Permisos en el servidor.** Una jefatura solo recibe los datos de su unidad, aunque cambie la URL.
- **Movimiento sin distraer.** El fondo animado queda detrás de las tarjetas y se detiene si el sistema pide reducir el movimiento.

## Roles y seguridad

| Rol | Reporte y pacientes | Usuarios |
|---|---|---|
| Administración | Todas las unidades | Administra |
| Analista | Todas las unidades | Sin acceso |
| Jefatura de unidad | Solo su unidad; el servidor responde 403 si pide otra | Sin acceso |
| Visitante | Todas las unidades | Solo mira cuentas de ejemplo |

Los perfiles de visitante y de jefatura de Parque entran sin clave desde la portada. Las claves se guardan cifradas con scrypt, y un cambio de rol o una baja cierran las sesiones abiertas de esa cuenta.

El acceso usa una cookie firmada que el navegador no expone a los scripts, y los intentos de inicio de sesión tienen un límite.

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

El plan gratuito no tiene disco: los usuarios creados desde la pantalla se pierden cuando el servicio se reinicia, pero la cuenta de administración se conserva. Para guardarlos hace falta un plan con disco y la variable `DATOS_DIR`.

## Datos

Datos sintéticos, sin información de pacientes. `shared/generar.ts` los crea con una semilla fija, así que los resultados se pueden reproducir. No está pensado para decisiones clínicas.
