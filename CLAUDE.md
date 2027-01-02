# Nova Hub · reglas para Claude

Lee este archivo antes de tocar nada. Si lo que él pide choca con una regla, dilo en una línea y espera su confirmación; si confirma, actualiza la regla aquí.

App todo en uno para su vida personal: notas, proyectos, hábitos, agenda (PWA, JS puro + Firebase).

## Cómo trabajar (ahorro de límite)
- Responde siempre en español, corto y claro. No repitas estas reglas ni expliques cada paso.
- Lee solo lo que toca el cambio: usa el mapa de abajo y busca con grep antes de abrir archivos. Los archivos grandes se leen por tramos, nunca completos.
- No abras `vendor/`, imágenes, modelos, `node_modules/` ni JSON de datos.
- Haz solo lo que se pidió. No muevas, rediseñes ni «mejores» otra cosa; si ves una falla aparte, avísala en una línea.
- Arregla la causa, prueba lo que cambiaste y di con franqueza lo que no pudiste probar. No digas que algo funciona sin comprobarlo.
- Un cambio que se ve se revisa en celular y en PC.

## Reglas para todos los proyectos
- Nunca se pierden datos del usuario: nada de borrar, renombrar o migrar claves, colecciones o historial sin respaldo y sin que él lo apruebe.
- Este repositorio es PÚBLICO: ni llaves, ni correos, ni datos de personas en el código, en los registros o en los commits.
- La IA por defecto es gratis, sin cuentas ni ventanas; la IA propia del usuario solo se usa si él la configura, y si falla se regresa a la gratis.
- No inventar datos, resultados ni cifras. Lo simulado se marca como simulado.
- Rediseñar = identidad visual nueva y completa, sin tocar funciones. Si no pide rediseño, se respeta el aspecto actual.

## Datos (irrompible: ya se le perdieron antes)
- Todo lo que escribe se guarda en la nube, en su cuenta, y se queda hasta que ÉL lo borre. Ningún cambio puede vaciar, pisar o mezclar datos al sincronizar.
- Antes de subir cualquier cambio: `npm test` (sincronización y respaldo).

## Reglas del proyecto
- Los cambios van directo a `main`. Al cambiar archivos, sube `CACHE_NAME` en `sw.js` y el `?v=` en `index.html`.
- Nada de trading, salvo el veredicto breve del briefing: LONG, SHORT o esperar.
- Briefing a las 8:30 a. m., amigable y personal: clima, eventos y noticias de Orizaba y Veracruz, reflexión, idea de tatuaje, IA aplicada a sus proyectos y noticias globales resumidas.
- Las citas del calendario «🔥Tatuajes🔥» van resaltadas y con recordatorio.
- Avatar: Zelda, su agente personal (el mismo personaje y nombre en Mi IA, Neural Brain y Nova Agents). No cambiar el personaje. En PC vive en la barra lateral izquierda, sobre Ajustes, y sale junto a ella.

## Diseño
- Solo dos temas, «Claro» y «Oscuro» (él quitó Clásico y Agenda). Minimal Glass: liquid glass moderno, limpio y fluido, tipografía tipo Google/Android (nada de serif). Iconos, no emojis.
- Notas en cuadrícula tipo Keep con el color en toda la tarjeta. Fijadas en el orden en que se fijaron, pero sin huecos: si a una le tocaría quedar muy abajo por una larga, sube a la columna con espacio. Las largas salen minimizadas con una flecha; cómo la deja (`n.vista`) se guarda en la nota y sigue igual en todos sus dispositivos. Apilar tarjetas, no carpetas.
- Proyectos: tarjeta compacta; las tareas se ven al abrir. Se tacha solo con la palomita; tocar el texto lo edita.
- PC: todo en la barra lateral izquierda, tipo Notion: perfil, Crear, secciones por grupo, Zelda, Ajustes y tema. Sin barra de arriba; el saludo solo en el Dashboard.
- Calendario: vistas Día (cielo + rutina matutina, de la tarde y nocturna), Semana y Mes. El cielo del Día cambia con la hora (madrugada, amanecer, mañana, mediodía, tarde, atardecer, crepúsculo, anochecer y noche). El crepúsculo es el cielo original que le encanta: no cambiar sus colores ni quitarlo. El sol o la luna se arrastra para recorrer el día y ver qué hay a cada hora; al soltar regresa a la hora actual. El tatuaje manda: si una cita se encima con su horario, esa parte sale en pausa.
- Hábitos: el día de una palomita (`h.logs`, `AAAA-MM-DD`) es el día LOCAL (`localDateStr` / `habitKey`), nunca `toISOString()`. Las fechas ya guardadas no se migran.
- Diario: escena del color del ánimo, ola de 30 días, semanas, recuerdo y entradas. Los textos son privados: el Dashboard solo enseña ánimos. Recordatorios: radar de 24 horas, cuenta regresiva, Hecho (`r.hecho`) y Posponer.
- Todo mosaico se acomoda al ancho real (`NovaMosaico`), de 320 px a monitor grande.
- Apps: Panel (tarjeta por app con avances, versión, si está en línea y actividad), Pendientes (se palomean y se cierran en Neural Brain) y Conexiones (cielo de noche con las apps en órbita y luces que viajan; cada ruta dice qué dato lleva y debe existir de verdad en el código). Se actualiza sola.
- Celular: sin barra inferior. Las 14 secciones van juntas en el menú lateral (`menu-cel.*`), nunca unas a la vista y otras en «Más». Se abre con el botón «Menú» abajo a la izquierda o deslizando a la derecha; la pantalla se hace a un lado siguiendo al dedo. Mismos grupos que en PC: si cambia uno, cambia el otro. Lo que ya se desliza de lado (tareas, semana y cielo del calendario, tablero) conserva su gesto. El (+) flota abajo a la derecha. Se dice «Recordatorios», no «Avisos». Sin banner arriba: cada sección empieza con su título, e Inicio con el día y lo que sigue en la agenda (se desliza con la pantalla). Cuenta y Bandeja solo en el menú: nada de opciones dobles.
- Zelda en el celular: vive en el menú, en chiquito y con movimiento, junto a claro/oscuro. No flota sobre sus cosas ni sugiere sola; sale solo cuando él la toca.

## Mapa
- `index.html` (≈760 KB: casi toda la app; solo grep) · `nova-pro.*` (metas, revisión semanal, vistas) · `nova-flow.*` · `calendario.*` (calendario y horario) · `cielo.*` y `cielo/` (el cielo por horas y el astro; sus nubes y la vía láctea son imágenes) · `lateral.*` (barra lateral de PC) · `menu-cel.*` (menú del celular; la barra vieja `#tabbar` queda oculta como respaldo) · `dashboard-vivo.*` (Dashboard animado: una tarjeta por sección con su contenido real moviéndose detrás; Clásico y Bento siguen en Ajustes) · `diario.*` · `recordatorios.*` · `apps.*` (sección Apps; la lista y su ficha siguen en `index.html`) · `conexiones.*` (mapa de Conexiones y qué viaja en cada ruta, `VIAJA`) · `pixel.js` (Zelda) · `zelda/` (personaje 3D, igual en las cuatro apps) · `dictado.js`, `voz-limpia.js`
- Servidor: `worker/` (briefing, recordatorios, widget; `apps.mjs` = avances y pendientes de cada app desde Neural Brain, con la sesión de Nova Hub; `ias.mjs` = conector MCP «Mis IAs» de Neural Brain para Claude, ChatGPT y Gemini: conversaciones y archivos completos; `archivos.mjs` = buscar dentro de los archivos, idéntica a `archivos-lib.js` de Neural Brain) · `scripts/` (respaldo, recordatorios, `brain-sync.js` hacia Neural Brain) · guía en `SETUP.md`
