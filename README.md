# Agenda de Clases y Deberes

App web de una pantalla para el celular. Sirve cuando estudias y además trabajas: abre el día y ves qué hacer primero, el horario, los pendientes y el calendario del semestre. Se puede instalar y funciona sin conexión.

La dirección del sitio, cuando GitHub Pages usa la fuente **GitHub Actions**, es [https://andresez87.github.io/agenda-clases/](https://andresez87.github.io/agenda-clases/).

La primera vez hay que activarlo a mano: en el repositorio, **Settings → Pages → Build and deployment → Source: GitHub Actions**. El workflow intenta activarlo (`enablement: true`), pero el token de Actions de este repositorio no tiene permiso para crear el sitio. Después de activarlo, vuelve a ejecutar el workflow «GitHub Pages» o haz un push a `main`.

## Qué hace

- **Hoy.** La fecha, la semana del semestre y los días de clase que faltan. Una tarjeta amarilla con el pendiente de mayor puntaje, el motivo y los botones «Ya lo terminé» y «Ver detalle». Las clases de hoy (Ahora, En 25 min, Terminó), o la próxima si hoy no hay; si es feriado, lo dice. La carga de 7 días frente a las horas que puedes dedicar, con barra verde, naranja o roja. Evaluaciones en tarjetas que se deslizan, los cinco siguientes y las fechas académicas de 30 días.
- **Horario.** Cuadrícula de lunes a sábado (domingo solo si hay clase), bloques de color, línea roja de la hora actual y la lista por día. Tocar una clase la edita.
- **Pendientes.** Filtros Todos, Deberes, Pruebas y exámenes, Proyectos y Portafolio. Grupos «Necesitan atención hoy», «Pronto», «Con margen» y «Hechos».
- **Calendario.** Avance del semestre, mes con puntos de entrega y rombos de fechas académicas, feriados resaltados. Tocar un día muestra lo de ese día.
- El botón **+** agrega un deber o evaluación, una clase, una fecha académica o importa desde una foto.

La primera vez carga datos de ejemplo de un semestre de diseño, marcados **Ejemplo**. En Ajustes está **Borrar ejemplos**.

Las fechas se muestran en español de Ecuador y en la zona `America/Guayaquil`, por ejemplo `jue 12 dic`.

## Prioridad

El orden sale de una fórmula, no de una lista fija.

- Esfuerzo por defecto: deber 1,5 h, prueba 2 h, examen 4 h, proyecto 6 h, exposición 3 h, lectura 1 h. Si eliges un tramo, se usa 0,5 h, 1,5 h, 4 h o 6 h.
- Peso `w`: con porcentaje de la nota, `min(1 + %/25, 2,6)`. Si no, bajo 1, medio 1,5, alto 2,2.
- Días de trabajo = esfuerzo / horas al día (2 por defecto).
- Días que faltan = el tiempo exacto hasta la entrega. Holgura = días que faltan − días de trabajo.
- Puntaje = `w / max(holgura + 0,5, 0,2)`. Si vence en menos de 24 h, suma 10. Si ya venció, el puntaje es `100 + w`.
- Nivel: atrasado; urgente si la holgura es menor a 1 («Empieza hoy»); pronto si es menor a 3; tranquilo («Con margen»).
- La fecha cómoda para empezar es la entrega menos los días de trabajo y un día de colchón.

Un pendiente **sin fecha** no se adelanta a los demás: puntaje 0, nivel tranquilo y motivo «Sin fecha de entrega».

## Instalar en Android

1. Abre la agenda en Chrome.
2. Menú de Chrome (⋮) → **Instalar app** o **Añadir a la pantalla principal**.
3. Ábrela desde el ícono. Después de una visita con internet, las pantallas y las fuentes siguen disponibles sin conexión.

En iPhone, Safari → Compartir → Añadir a inicio.

## Estructura

```
index.html              pantalla
css/styles.css          estilos, modo claro y oscuro
js/priority.js          fórmula de prioridad, sin interfaz
js/dates.js             fechas en America/Guayaquil
js/data.js              esquema, ejemplos y localStorage
js/selectors.js         lo que cada pestaña necesita calcular
js/today.js             pestaña Hoy
js/tasks.js             pestaña Pendientes
js/schedule.js          pestaña Horario
js/calendar.js          pestaña Calendario
js/forms.js             hojas para crear y editar
js/settings.js          ajustes, respaldo, Sheets y Gemini
js/photo.js             vista previa de la foto
js/gemini.js            llamada a la API de Gemini
js/sync.js              llamada al Apps Script
js/backup.js            exportar e importar JSON
sw.js                   service worker
manifest.webmanifest    instalación
apps-script/Code.gs     sincronización con Sheets
tests/                  pruebas de prioridad y fechas
```

Los datos viven en `localStorage` con la clave `agenda-clases-v1` y `schemaVersion: 1`.

## Pruebas

Hace falta Node 20 o más nuevo. No hay dependencias.

```bash
node --test
```

Cubren un pendiente que vence hoy, uno atrasado, un examen en 10 días, un deber sin fecha y un proyecto de 6 h en 2 días, además del texto del motivo.

## Respaldo

En Ajustes: **Exportar JSON** e **Importar JSON**. El archivo no incluye la clave de Sheets ni la de Gemini.

## Sincronizar con Google Sheets

Así ves lo mismo en el celular y en la laptop. La clave y la URL se quedan en el dispositivo.

1. Crea una hoja de cálculo en Google Sheets.
2. Extensiones → Apps Script.
3. Borra el código de ejemplo y pega `apps-script/Code.gs`. El archivo `appsscript.json` indica la zona horaria; si el editor no lo trae, en Configuración del proyecto elige `America/Guayaquil`.
4. Configuración del proyecto → Propiedades del script → Agregar propiedad. Nombre: `AGENDA_KEY`. Valor: una clave que inventes.
5. Implementar → Nueva implementación → Tipo: Aplicación web.
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
6. Copia la URL que termina en `/exec`.
7. En la agenda, Ajustes → pega la URL y la misma clave → **Subir** o **Bajar**.

El punto del engranaje queda **verde** cuando esta copia y la hoja coinciden, y **naranja** cuando los datos están solo en este dispositivo. Subir reemplaza la hoja. Bajar reemplaza lo de este dispositivo. Las claves no viajan a la hoja.

La app envía `Content-Type: text/plain` para que el navegador pueda leer la respuesta del Apps Script.

## Importar desde una foto

1. En [Google AI Studio](https://aistudio.google.com/apikey) crea una clave de la API gratuita de Gemini.
2. Pégala en Ajustes. No se escribe en el código ni se sincroniza.
3. Botón **+** → **Desde una foto**. Elige la captura del horario o del sílabo.
4. Revisa la vista previa, deja marcadas las filas que quieras y pulsa **Agregar seleccionados**.

La llamada usa el modelo `gemini-flash-latest` y pide la respuesta en JSON.

## Modo oscuro

En Ajustes puedes dejar el tema del sistema, claro u oscuro. El fondo claro es `#F2F3EF`, el acento `#2944C7`, el resaltador `#FFD84A`.

## Desarrollo

No hay compilación. Sirve la carpeta con cualquier servidor estático, porque los módulos y el service worker no funcionan en `file://`.

```bash
python3 -m http.server 4173
```

Abre `http://localhost:4173`. En GitHub Pages la ruta es `/agenda-clases/`; los enlaces son relativos para que sirva en las dos.
