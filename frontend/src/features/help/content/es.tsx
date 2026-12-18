import React from 'react';
import {
  Layers,
  FileText,
  SquareCheckBig,
  Keyboard,
  Pin,
  Sparkles,
  Command,
  Users,
  Mic,
  ShoppingCart,
  Columns2,
  Tag,
  Link as LinkIcon,
  Bell,
  Lock,
  Heading1,
  ListTodo,
  Code,
  Download,
  KeyRound,
  Shapes,
  CloudOff,
  Table as TableIcon,
  LayoutTemplate,
} from 'lucide-react';
import type { HelpContent } from './types';
import { InDesktop, NotInDesktop, Only } from './desktop';

const kbd = 'px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent';

// Spanish help: the same cards and shortcut table as the English and German ones
const es: HelpContent = {
  cards: [
    // WORKSPACE & OUTLINER
    {
      id: 'workspace-architecture',
      category: 'workspace',
      title: 'Outliner jerárquico y sincronización sin conexión',
      subtitle: 'Almacenamiento atómico con sincronización colaborativa en tiempo real',
      without: { cap: 'install', title: 'Outliner jerárquico', subtitle: 'Almacenamiento atómico, local en tu ordenador' },
      icon: FileText,
      keywords: [
        'título',
        'pegar',
        'chatgpt',
        'claude',
        'código',
        'workspace',
        'outliner',
        'base de datos',
        'sqlite',
        'offline',
        'indexeddb',
        'exportar',
        'markdown',
        'guardar',
        'sin conexion',
      ],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            En MindSift cada nota es un outliner jerárquico y estructurado. Tus notas se almacenan de forma segura y versionada en la{' '}
            <strong className="text-main">base de datos SQLite</strong> y se guardan en caché en el navegador mediante{' '}
            <strong className="text-main">IndexedDB</strong>.
          </p>
          <ul className="space-y-1 list-disc list-inside">
            <Only can="install">
              <li>
                <strong className="text-main">Totalmente funcional sin conexión:</strong> puedes seguir trabajando sin conexión a internet;
                los cambios se sincronizan automáticamente en cuanto vuelvas a estar en línea.
              </li>
            </Only>
            <li>
              <strong className="text-main">Título:</strong> El título de una nota tiene como máximo 60 caracteres, para que quepa en una línea y siga siendo un nombre de archivo útil al exportar. Cerca del límite, el campo muestra el recuento.
            </li>
            <li>
              <strong className="text-main">Pegar:</strong> Un texto de varias líneas se convierte en viñetas separadas. El código copiado de páginas de chat como ChatGPT o Claude, o de una documentación, se convierte en un bloque de código con el lenguaje correspondiente.
            </li>
            <li>
              <strong className="text-main">Exportación a Markdown:</strong> mediante el icono de descarga (<Download className="w-3 h-3 inline text-accent" />) en la cabecera de la nota puedes exportar el estado actual como archivo Markdown estándar (<code className="font-mono text-accent">.md</code>) a tu equipo en cualquier momento.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-keyboard',
      category: 'workspace',
      title: 'Uso del teclado en el editor de notas',
      subtitle: 'Escribe y estructura con fluidez sin tocar el ratón',
      icon: Keyboard,
      keywords: [
        'teclado',
        'atajos',
        'enter',
        'tab',
        'shift',
        'retroceso',
        'outliner',
        'sangrar',
        'reducir sangria',
        'deshacer',
        'rehacer',
        'flechas',
      ],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <kbd className={kbd}>Enter</kbd> : crea inmediatamente un nuevo punto en el mismo nivel. Al principio de un punto, Enter añade una línea vacía encima; el punto baja con su tipo y sus hijos. Si el punto está vacío y sangrado, se desplaza un nivel a la izquierda. Después de una casilla viene otra (sin marcar y sin tarea propia); Enter en una casilla vacía la convierte en un punto normal.
            </li>
            <li>
              <kbd className={kbd}>Tab</kbd> : sangra el punto actual hacia la derecha y lo anida bajo el anterior.
            </li>
            <li>
              <kbd className={kbd}>Shift + Tab</kbd> : anula la sangría del punto hacia la izquierda (reduce el nivel de anidación).
            </li>
            <li>
              <kbd className={kbd}>Shift + Enter</kbd> : inserta un salto de línea suave dentro del mismo bloque de texto.
            </li>
            <li>
              <kbd className={kbd}>Backspace</kbd> : en un bloque vacío, lo elimina de inmediato. Al inicio del texto, fusiona el bloque con el anterior.
            </li>
            <li>
              <kbd className={kbd}>↑ / ↓</kbd> : salta al bloque anterior o siguiente cuando el cursor está al principio o final del texto.
            </li>
            <li>
              <kbd className={kbd}>Ctrl + Z</kbd> / <kbd className={kbd}>Cmd + Z</kbd> : deshacer de múltiples pasos para notas. Rehacer con <kbd className={kbd}>Ctrl + Y</kbd> o <kbd className={kbd}>Ctrl + Shift + Z</kbd>.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-slash-and-autoformat',
      category: 'workspace',
      title: 'Comandos de barra inclinada (/) y formato automático',
      subtitle: 'Cambia tipos de bloque y formatea Markdown mientras escribes',
      icon: Command,
      keywords: [
        'slash',
        'comandos',
        'todo',
        'enlace',
        'h1',
        'h2',
        'h3',
        'codigo',
        'callout',
        'warn',
        'fail',
        'separador',
        'imagen',
        'extraer',
        'fusionar',
        'audio',
        'archivo',
        'adjunto',
        'nota de voz',
        'dictado',
        'foto',
        'formato automatico',
        'valor oculto',
        'contraseña',
      ],
      content: (
        <div className="space-y-3 text-muted leading-relaxed">
          <div>
            <p className="mb-1.5">
              Escribe <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/</code> en un bloque para abrir el menú de tipos de bloque:
            </p>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <ListTodo className="w-3.5 h-3.5 text-accent" />
                <span>/todo (tarea con casilla)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <LinkIcon className="w-3.5 h-3.5 text-accent" />
                <span>/link (enlazar una nota)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Heading1 className="w-3.5 h-3.5 text-accent" />
                <span>/h1, /h2, /h3 (encabezados)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Code className="w-3.5 h-3.5 text-accent" />
                <span>/code (bloque de código; Enter dos veces al final lo deja)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">1.</span>
                <span>/number o «1. » al principio (lista numerada; Intro sigue contando, un punto vacío la termina)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <TableIcon className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/table o /tabla (tabla con fila de encabezado)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <KeyRound className="w-3.5 h-3.5 text-accent" />
                <span>/hidden (ocultar un valor, p. ej. una contraseña)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">💬</span>
                <span>/callout (cuadro destacado)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-status-warn font-bold">⚠</span>
                <span>/warn, /fail (advertencia, error)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">—</span>
                <span>/divider, /hr (separador)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🖼️</span>
                <span>/image (subir, fotografiar, pegar o enlazar una imagen; solo en un punto vacío). Una imagen copiada o una captura de pantalla también se pega directamente en la nota con Ctrl+V (Cmd+V, en el móvil mantener pulsado y Pegar), o en el ordenador arrastrando archivos de imagen (desde el gestor de archivos, o una imagen de una pestaña del navegador) sobre un punto: se convierte en un punto de imagen propio debajo, un punto vacío se convierte en la imagen; arrastradas junto a los puntos o sobre el título, las imágenes van al final de la nota. Arrastra la esquina inferior derecha de una imagen para agrandarla o reducirla (se mantienen las proporciones, como máximo tan ancha como la nota); el botón de arriba a la derecha la devuelve al tamaño predeterminado</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <Shapes className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/canvas (dibujo con formas, flechas, texto y trazo libre)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📤</span>
                <span>/extract (mover el punto con todos sus subpuntos a una nota nueva o existente, elegida como con el botón, dejando un [[enlace]]; el botón «Recuperar nota» en el enlace lo revierte)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🎙️</span>
                <span>/audio (grabar una nota de voz: el botón verde inicia, el rojo guarda; o subir un archivo de audio)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📎</span>
                <span>/file o /archivo (adjuntar un archivo: log, ZIP, PDF … – o simplemente arrástralo a la nota; un clic lo descarga; en un PDF la tarjeta muestra la primera página, un clic en ella lo abre en grande para hojearlo y hacer zoom)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🗣️</span>
                <span>/diktat (hablar en lugar de escribir: empieza al instante, pulsar «Detener» inserta el texto en el punto)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <LayoutTemplate className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/plantilla o /template (insertar aquí el contenido de una de tus plantillas)</span>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Valores ocultos (/hidden, también /oculto o /secret):</span>
            <p className="text-xs">
              Mantienen valores como contraseñas fuera de la pantalla y fuera de notas compartidas o públicas; no son un gestor de contraseñas. El texto solo muestra ••••, y un clic muestra el valor un momento a quien pueda ver la nota (nunca a través de un enlace público). Si copias el punto a otra nota, esa nota recibe su propia copia del valor.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Resaltar:</span>
            <p className="text-xs">
              Selecciona texto en un punto y escribe <code className="text-accent font-mono">/</code>: se abre el menú para la selección y la selección se mantiene. <code className="text-accent font-mono">/highlight</code> (también /resaltar) la resalta en color, <code className="text-accent font-mono">/bold</code> (/negrita) y <code className="text-accent font-mono">/italic</code> (/cursiva) le dan formato, <code className="text-accent font-mono">/code</code> la convierte en código en línea, <code className="text-accent font-mono">/link</code> en texto del enlace. Aplicado otra vez, el mismo comando quita el formato; Esc cierra el menú. Sin selección, /highlight resalta todo el punto y /code sigue siendo el bloque de código. En el texto se escribe <code className="text-accent font-mono">==texto==</code>, como en Obsidian.
            </p>
            <p className="text-xs mt-1">
              En los bloques de código y en la vista previa de archivos adjuntos, un doble clic (doble toque en el móvil) en un número de línea marca toda la línea, con Mayús un rango; otro doble clic quita la marca. Todos los que ven la nota ven las marcas. Una vista previa plegada empieza en la primera línea marcada. Desplegada, «Cargar líneas anteriores» y «Cargar más líneas» muestran el resto del archivo, donde también puedes marcar líneas. «Quitar marcas» en las acciones del punto las quita todas. Arrastra el borde inferior para hacer el código y la vista previa más altos o más bajos; un doble clic ahí recupera la altura automática.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Formato instantáneo al escribir:</span>
            <ul className="space-y-1 text-xs">
              <li><code className="text-accent font-mono">[] </code> o <code className="text-accent font-mono">[ ] </code> al inicio de una línea lo convierte en casilla de verificación al instante.</li>
              <li><code className="text-accent font-mono">[x] </code> lo convierte en casilla de verificación marcada.</li>
              <li><code className="text-accent font-mono"># </code>, <code className="text-accent font-mono">## </code> o <code className="text-accent font-mono">### </code> al inicio de una línea da formato de encabezado al bloque de inmediato.</li>
            </ul>
          </div>
        </div>
      ),
    },
    // WORKSPACE: DRAWINGS
    {
      id: 'workspace-drawings',
      category: 'workspace',
      title: 'Dibujos (/canvas)',
      subtitle: 'Bocetos, diagramas de flujo y mapas mentales directamente en la nota',
      icon: Shapes,
      keywords: ['dibujo', 'canvas', 'boceto', 'diagrama', 'diagrama de flujo', 'mapa mental', 'diagrama de secuencia', 'diagrama de estados', 'flecha', 'formas', 'trazo libre', 'cuadrícula', 'mermaid', 'en vivo', 'dibujar en equipo'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Crear uno:</strong> Escribe <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/canvas</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/draw</kbd>, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/sketch</kbd>) en un punto vacío; el editor se abre a pantalla completa. Esc o «Listo» guarda y cierra.
            </li>
            <li>
              <strong className="text-main">Herramientas:</strong> Seleccionar <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">V</kbd>, desplazar <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">H</kbd> (o mantener la barra espaciadora), rectángulo <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">R</kbd>, elipse <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">O</kbd>, rombo <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">D</kbd>, flecha <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">A</kbd>, trazo libre <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">P</kbd>, texto <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">T</kbd>, borrador <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">E</kbd>. Con Mayús, rectángulos y elipses se vuelven cuadrados y círculos; <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">G</kbd> activa y desactiva la cuadrícula con ajuste. Color de línea, relleno, grosor y discontinuo se ajustan en la forma seleccionada.
            </li>
            <li>
              <strong className="text-main">Texto y flechas:</strong> Doble clic (o Intro) en una forma para escribir dentro, doble clic en una flecha para ponerle una etiqueta como «sí» o «no». Las flechas se acoplan a las formas y las siguen al moverlas; pueden ser rectas, curvas o en ángulo. En las flechas en ángulo eliges dónde se acoplan arrastrando el extremo a un lado de la forma (en el centro se ajusta); cada tramo tiene un tirador para moverlo, doble clic en un tirador lleno quita el tramo. Las flechas acopladas solo se sueltan por su extremo.
            </li>
            <li>
              <strong className="text-main">Editar:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Z</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Y</kbd> deshacen y rehacen, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + D</kbd> duplica, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + C</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + V</kbd> copian y pegan, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Supr</kbd> borra, las flechas del teclado mueven la selección.
            </li>
            <li>
              <strong className="text-main">En la nota:</strong> El dibujo ocupa el ancho de la nota. Haz clic dentro; luego arrastrar mueve la vista y Ctrl + rueda o dos dedos hacen zoom; la rueda sola sigue desplazando la página. Otro clic lo termina, una vista sin guardar vuelve suavemente. Arrastra el borde inferior para cambiar la altura. «Guardar vista» fija sección, zoom y altura para todos, El botón de tamaño cambia entre el tamaño recomendado y «todo en grande» (dibujos altos) o la altura recomendada para desplazar de lado (dibujos anchos). Doble clic o «Editar» abre el editor; empieza con la mano (solo se mueve la vista), elige otra herramienta para cambiar algo. El botón de las flechas junto a «Listo» sale sin guardar y pregunta antes si hay cambios.
            </li>
            <Only can={['sharing', 'liveDrawing']}>
              <li>
                <strong className="text-main">Dibujar en equipo:</strong> Quien abre un dibujo dibuja solo; los demás ven el punto bloqueado («… está editando») y solo pueden mirar el dibujo. En notas compartidas, «Dibujar juntos» arriba en el editor inicia un dibujo en vivo con lo que hay hasta ahora (en el móvil, el icono de personas); quien lo inicia es el anfitrión y la nota muestra «Dibujo en vivo: …». Quien lo abre entonces elige «Dibujar también» o «Mirar» y ve las formas, los punteros y las selecciones de los demás en su color, con todos los participantes arriba en el editor. El anfitrión guarda con «Listo» para todos; los demás tienen «Salir». Quien cierra sin guardar mientras otros dibujan solo sale del dibujo, también el anfitrión: toma el relevo quien lleva más tiempo. Solo el último en irse descarta (con pregunta si hay cambios) y puede recuperarlo unos segundos después con «Deshacer». Deshacer solo revierte tus propios cambios. Dibujar juntos necesita una conexión WebSocket; sin ella (algunos proxys de empresa) puedes mirar en vivo.
              </li>
            </Only>
            <li>
              <strong className="text-main">Sin conexión y borradores:</strong> Lo dibujado sin conexión se guarda en cuanto vuelve la conexión; un borrador sin guardar se ofrece para restaurar la próxima vez que abras el dibujo. Si todos salen de un dibujo en vivo sin «Listo», el servidor guarda su estado unos 10 minutos; quien vuelve a elegir «Dibujar juntos» en ese tiempo sigue donde estaba.
            </li>
            <li>
              <strong className="text-main">En todas partes:</strong> La búsqueda encuentra las palabras de los dibujos, copiar y pegar conserva el dibujo y la exportación Markdown lo incluye como imagen SVG (al importarlo vuelve a ser un dibujo). Los agentes de IA (MCP) leen una descripción del dibujo y pueden crear dibujos a partir de Mermaid: diagramas de flujo, mapas mentales, diagramas de secuencia y de estados, y gráficos de Git.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TABLES
    {
      id: 'workspace-tables',
      category: 'workspace',
      title: 'Tablas (/table)',
      subtitle: 'Filas y columnas directamente en la nota',
      icon: TableIcon,
      keywords: ['tabla', 'table', 'filas', 'columnas', 'encabezado', 'líneas', 'marco', 'alinear', 'centrar', 'markdown'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Crear una:</strong> Escribe <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/table</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/tabla</kbd>) en un punto: aparece una tabla de 2 columnas y 2 filas, el texto que ya había en el punto pasa a la primera celda. La primera fila es el encabezado (en negrita).
            </li>
            <li>
              <strong className="text-main">Escribir:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Enter</kbd> pasa a la fila de abajo mientras siga vacía; si no, añade una fila debajo de la actual, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Tab</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Shift + Tab</kbd> saltan de celda en celda (Tab en la última celda añade una fila), las flechas cambian de fila y salen de la tabla por arriba y por abajo. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Backspace</kbd> en una fila vacía la elimina; en una tabla totalmente vacía, la tabla. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Enter</kbd> en una última fila vacía la elimina y añade un punto nuevo debajo de la tabla. Negrita, cursiva, enlaces y #hashtags funcionan como en el texto.
            </li>
            <li>
              <strong className="text-main">Columnas:</strong> El <strong className="text-main">+</strong> a la derecha de la tabla añade una columna (en el escritorio aparece al pasar el ratón por la tabla). Debajo, los tres puntos abren el menú: alinear la columna del cursor a la izquierda, al centro o a la derecha (se conserva en la tabla Markdown), insertar una columna a la izquierda o a la derecha, eliminar la fila o la columna del cursor, aumentar o reducir la sangría del punto.
            </li>
            <li>
              <strong className="text-main">Líneas:</strong> En el mismo menú: <em>Estándar</em> muestra solo las líneas interiores, que se desvanecen hacia el borde, sin marco; <em>Marco completo</em> todas las líneas con marco exterior (esquinas como en el tema); <em>Encabezado y columnas</em> solo la línea bajo el encabezado y las líneas de columna.
            </li>
            <li>
              <strong className="text-main">Móvil:</strong> Las tablas anchas se desplazan de lado, la página se queda quieta. Las celdas, el + y los tres puntos son lo bastante grandes para tocarlos.
            </li>
            <li>
              <strong className="text-main">En todas partes:</strong> Copiar, pegar, la exportación Markdown y los agentes de IA (MCP) ven la tabla como tabla Markdown; las tablas Markdown pegadas y las de hojas de cálculo vuelven a ser una tabla.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TEMPLATES
    {
      id: 'workspace-templates',
      category: 'workspace',
      title: 'Plantillas (/plantilla)',
      subtitle: 'Empezar notas recurrentes desde una plantilla',
      icon: LayoutTemplate,
      keywords: ['plantilla', 'plantillas', 'template', 'vorlage', 'reunión', 'plan semanal', 'marcador', 'fecha'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Crear una plantilla:</strong> Cualquier nota puede ser una plantilla. Escríbela como siempre y elige «Usar como plantilla» en el menú ⋯ de la nota («Dejar de usar como plantilla» lo deshace). Tú decides dónde está; una carpeta «Plantillas» las mantiene juntas. Una pequeña marca en el árbol de carpetas y junto al título indica que es una plantilla.
            </li>
            <li>
              <strong className="text-main">Insertar:</strong> Escribe <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/plantilla</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/template</kbd>) en un punto y elige la plantilla; la búsqueda ayuda cuando hay muchas. Su contenido entra como puntos pegados: un punto vacío se convierte en el primer punto de la plantilla; si no, la plantilla sigue debajo del punto en su nivel. Títulos, código, tablas, dibujos, imágenes y valores ocultos se copian; las casillas de tareas empiezan abiertas y no están vinculadas a ninguna tarea. Las casillas de la propia plantilla no cuentan como tareas pendientes.
            </li>
            <li>
              <strong className="text-main">Nueva nota:</strong> Si tienes plantillas, «Nueva nota» pide nombre, emoji y plantilla; la nota nueva empieza con el contenido de la plantilla. Sin plantillas, en el escritorio la nota se crea al instante, como antes.
            </li>
            <li>
              <strong className="text-main">Marcadores:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{date}}'}</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{datum}}'}</kbd>) se convierte al insertar en la fecha de hoy, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{title}}'}</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{titel}}'}</kbd>) en el título de la nota. En bloques de código y dibujos se quedan como están.
            </li>
            <li>
              <strong className="text-main">Personal:</strong> Las plantillas son tu propia elección: puedes usar como plantilla cualquier nota que puedas leer, también una compartida contigo. Los demás no ven tu elección, y una nota compartida no es una plantilla para ellos solo porque tú la uses así.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-wikilinks-tags',
      category: 'workspace',
      title: 'WikiLinks ([[...]]), hashtags (#) y páginas de etiquetas',
      subtitle: 'Conecta el conocimiento bidireccionalmente y filtra por temas',
      icon: Tag,
      keywords: ['wikilinks', 'enlaces', 'vincular', 'hashtags', 'etiquetas', 'filtrar', 'palabras clave'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>En MindSift, las notas y pensamientos pueden conectarse entre sí de múltiples formas:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Wiki links:</strong> Con <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + L</kbd> o <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/link</code> enlazas otra nota o un punto concreto; un clic lo abre. El enlace muestra siempre el título actual de la nota y sigue funcionando si la renombras o la mueves, incluso con dos notas del mismo nombre. El texto que marques antes será el texto del enlace. A mano también vale <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">[[Nombre de la nota]]</code>. Si la nota enlazada ya no existe, al hacer clic se pregunta si crearla o quitar el enlace.
            </li>
            <li>
              <strong className="text-main">Hashtags:</strong> escribe <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">#proyecto</code> o <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">#importante</code> en cualquier lugar del texto. Los hashtags se resaltan en color y se indexan.
            </li>
            <li>
              <strong className="text-main">Vista «Etiquetas y filtros»:</strong> el resumen de etiquetas está en las pestañas del Workspace, arriba. Muestra todos los hashtags en uso, permite buscar sus apariciones en todos los documentos e incluso añadir notas libres en las páginas de etiquetas.
            </li>
            <li>
              <strong className="text-main">Hashtags en la barra de carpetas:</strong> un clic en un hashtag debajo de las carpetas filtra el árbol: solo quedan las notas con ese hashtag, sus carpetas se abren y las demás se ocultan. Con varios hashtags elegidos se ven las notas que los contienen todos; un segundo clic quita uno, la ✕ roja junto a «Hashtags» quita el filtro. Mientras está activo, la barra sobre la papelera brilla ligeramente en rojo; al recargar desaparece.
            </li>
            <li>
              <strong className="text-main">Enlaces entrantes (backlinks):</strong> al final de cada nota, «Vinculado a esta nota» muestra qué otras notas la enlazan mediante <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">[[título]]</code>. Al hacer clic en un lugar, se salta directamente allí.
            </li>
            <li>
              <strong className="text-main">Papelera:</strong> tus propias notas se eliminan con ⋯ → «Eliminar nota» o con el botón de papelera que aparece al pasar el ratón sobre una nota en la barra de carpetas (en el móvil, en la nota abierta; pregunta antes). Las notas eliminadas (también las de carpetas eliminadas) van a la «Papelera» en la parte inferior de la barra de carpetas o en el menú móvil. Allí puedes verlas en modo de solo lectura, restaurarlas o eliminarlas definitivamente. Mientras una nota está en la papelera, las personas con las que se compartió tampoco la ven. Tras el periodo establecido en Ajustes de la cuenta → Retención (por defecto 30 días) se elimina de forma permanente. Las tareas eliminadas se encuentran en la pestaña «Papelera» de tareas, y los pensamientos descartados en la papelera de triage.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-zoom-drag',
      category: 'workspace',
      title: 'Enfoque (zoom hoisting), arrastrar y soltar, y favoritos',
      subtitle: 'Mantén la concentración y organiza notas libremente',
      icon: Pin,
      keywords: ['otra nota', 'extraer', 'hoisting', 'zoom', 'arrastrar', 'soltar', 'carpetas', 'mover', 'fijar', 'migas de pan'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Enfoque (zoom hoisting):</strong> haz clic directamente en el punto (<code className="text-accent">•</code>) de un bloque para hacer zoom únicamente en esa rama. La navegación de migas de pan en la parte superior te permite retroceder paso a paso en cualquier momento; en el móvil, el icono de la casa te lleva al principio de la nota y el botón atrás sube un nivel.
            </li>
            <li>
              <strong className="text-main">Mover bloques:</strong> mantén pulsado el botón del ratón sobre un punto para arrastrarlo a una nueva ubicación. Un punto desplegado se mueve solo: sus subpuntos se quedan donde están y suben a su lugar. Un punto plegado se lleva todos sus subpuntos. Toma el nivel del punto delante del que lo sueltas y pasa a ser su hermano; la línea con el punto muestra ese nivel antes de soltar. Arrastrado debajo del último punto, va al final en el nivel superior. Si mueves el ratón más a la derecha, queda más sangrado, hasta ser el último subpunto del punto de arriba. Ctrl+Z deshace el movimiento en un solo paso.
            </li>
            <li>
              <strong className="text-main">A otra nota:</strong> arrastra el punto sobre una nota de la barra lateral y toda la rama pasa al final de esa nota. Si lo sueltas sobre el botón + de nota nueva, arriba en la barra lateral, se convierte en una nota nueva propia. El aviso posterior ofrece «Abrir» y «Deshacer», Ctrl+Z también funciona; las tareas vinculadas van con ella.
            </li>
            <li>
              <strong className="text-main">Extraer:</strong> el botón «Convertir en nota propia» a la derecha del punto pregunta el destino: Intro crea una nota nueva, escribiendo buscas una existente. En el lugar anterior queda un enlace al punto movido.
            </li>
            <li>
              <strong className="text-main">Navegación por carpetas:</strong> las notas del explorador de la izquierda se pueden organizar en subcarpetas arrastrando y soltando.
            </li>
            <li>
              <strong className="text-main">Favoritos fijados:</strong> el icono de chincheta mantiene las notas importantes siempre arriba del todo en el explorador.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-collab-locks',
      category: 'workspace',
      title: 'Colaboración en tiempo real, bloqueos y conflictos',
      subtitle: 'Trabajad juntos sin sobrescribir contenido por accidente',
      icon: Lock,
      keywords: ['colaboracion', 'bloqueos', 'candado', 'conflictos', 'en vivo', 'presencia', 'compartir'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>MindSift permite trabajar en documentos de forma colaborativa con protección integrada frente a la pérdida de datos:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Bloqueos de bloques:</strong> mientras alguien edita un punto, se muestra un icono de candado y el nombre del usuario. Los demás no pueden sobrescribir ese punto en ese momento.
            </li>
            <li>
              <strong className="text-main">Copias de conflicto:</strong> si se producen cambios al mismo tiempo o sin conexión, el servidor nunca sobrescribe silenciosamente tus cambios. En su lugar, justo debajo del punto original aparece un bloque de conflicto resaltado en amarillo con tres botones: <em>«Usar»</em> sustituye el texto original (Ctrl+Z lo deshace), <em>«Conservar ambos»</em> solo quita la marca y deja los dos puntos, <em>«Descartar»</em> borra la copia. Mientras alguien edita el punto original, «Usar» aparece en gris y debajo se indica quién lo tiene. Hasta que decidas, la copia va pegada a su punto: Intro en el punto original crea el nuevo punto debajo de la copia, y al sangrar o mover el punto la copia lo acompaña.
            </li>
            <li>
              <strong className="text-main">Indicador de conexión:</strong> junto al título de la nota verás siempre el modo de conexión (p. ej. <em>En vivo</em>, <em>long polling</em> o <em>Sin conexión</em>).
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-global-todos',
      category: 'workspace',
      title: 'Resumen global de tareas y enlaces a tareas',
      subtitle: 'Todas las tareas pendientes de todas las notas en un solo lugar',
      icon: SquareCheckBig,
      keywords: ['rollup', 'tareas', 'casillas', 'tarea ampliada', 'global', 'pendientes'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            La pestaña del Workspace <strong className="text-main">«Tareas»</strong> recopila automáticamente todas las casillas sin marcar (<code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">- [ ]</code>) de todas tus notas.
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Sincronización bidireccional:</strong> tacha una tarea en la lista global y el bloque en la nota de origen se actualizará en tiempo real.
            </li>
            <li>
              <strong className="text-main">Tareas vinculadas (tareas ampliadas):</strong> las casillas de verificación seleccionadas en las notas también se pueden gestionar como tareas completas en el área de tareas y Kanban.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-search-cmdk',
      category: 'workspace',
      title: 'Búsqueda global y paleta de comandos (Cmd+K)',
      subtitle: 'Búsqueda de texto completo FTS5 en notas, bloques, tareas y listas',
      icon: Command,
      keywords: ['busqueda', 'comando', 'paleta', 'cmdk', 'buscar', 'fts', 'texto completo', 'teclado'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Pulsa <kbd className={kbd}>Cmd + K</kbd> / <kbd className={kbd}>Ctrl + K</kbd> o <kbd className={kbd}>/</kbd> (cuando ningún campo de texto esté activo) para abrir la búsqueda global:
          </p>
          <ul className="space-y-1.5 list-disc list-inside">
            <li>
              <strong className="text-main">Búsqueda de texto completo (FTS5):</strong> busca en títulos de notas, bloques, tareas y elementos de lista al instante, con clasificación por relevancia (BM25) y búsqueda por prefijo.
            </li>
            <li>
              <strong className="text-main">Seguridad:</strong> solo muestra contenido al que realmente tienes acceso (tanto tus notas, listas de tareas y listas propias como las compartidas).
            </li>
            <li>
              <strong className="text-main">Navegación con teclado:</strong> navega con <kbd className={kbd}>↑</kbd> y <kbd className={kbd}>↓</kbd>, abre un resultado con <kbd className={kbd}>Enter</kbd> (las notas se abren justo en el bloque encontrado).
            </li>
          </ul>
        </div>
      ),
    },

    // TRIAGE & QUICK DUMP
    {
      id: 'triage-capture',
      category: 'triage',
      title: 'Barra de captura rápida',
      subtitle: 'Apunta pensamientos en menos de un segundo: por teclado o voz',
      icon: Layers,
      keywords: ['fecha', 'vencimiento', 'mañana', 'hora', 'captura', 'captura rapida', 'dictado', 'voz', 'microfono', 'inbox', 'c'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>El Quick Dump garantiza que ningún pensamiento fugaz se pierda. En el escritorio, el <strong className="text-main">+</strong> redondo de la barra de la izquierda lo abre como ventana sobre todo lo demás; en el móvil, el <strong className="text-main">+</strong> abajo en el centro:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Con el teclado:</strong> pulsa <kbd className={kbd}>C</kbd> en cualquier parte de la aplicación (salvo si estás escribiendo en un campo de texto). <kbd className={kbd}>Intro</kbd> guarda y la ventana sigue abierta para la siguiente idea; <kbd className={kbd}>Esc</kbd> o un clic fuera la cierra.
            </li>
            <li>
              <strong className="text-main">Dictado por voz:</strong> haz clic en el icono de micrófono (<Mic className="w-3.5 h-3.5 inline text-accent" />) para entrada continua de voz. Los pensamientos dictados reciben automáticamente la etiqueta <code className="text-accent font-mono">#diktat</code>. En el móvil también puedes mantener pulsado el botón redondo <strong className="text-main">+</strong> de la barra inferior para hablar al instante, y en el escritorio el <strong className="text-main">+</strong> redondo de la barra izquierda: al soltar, el texto va al inbox; un toque o clic corto sigue abriendo la entrada. Si al mantenerlo deslizas hacia arriba o te alejas del botón, la grabación se bloquea (como en WhatsApp): sigue sin mantener pulsado, y un toque o clic en el botón rojo con el símbolo de parar la termina. La pequeña <strong className="text-main">×</strong> de su esquina descarta la grabación en curso sin preguntar; en el escritorio también <kbd className={kbd}>Esc</kbd>. Con tu propio servidor Whisper puedes volver a mantener pulsado el <strong className="text-main">+</strong> enseguida mientras los dictados anteriores aún se reconocen: se guardan en el orden en que los dijiste, y un pequeño número en el <strong className="text-main">+</strong> muestra cuántos esperan todavía. Si uno falla, la grabación se conserva hasta que recargues la página, y el aviso de al lado ofrece <strong className="text-main">Reintentar</strong>. Si el servidor no logra transcribir una grabación que ya recibió, esta espera sobre el Quick Dump para reintentar, escucharla o descartarla; se elimina 30 días después del último intento, igual que una que espera tanto porque el reconocimiento de voz del servidor está desactivado. Una fecha en el dictado («dentista mañana a las 14») se convierte en la fecha de vencimiento y sale del texto, como al escribir; el aviso posterior la muestra (<em>Vence: Mañana, 14:00</em>), y <strong className="text-main">Deshacer</strong> deja el texto tal como lo dictaste, sin fecha. Si se fuera a perder una grabación en curso o aún no guardada, por ejemplo al recargar la página, volver atrás o cerrar una ventana, MindSift pregunta antes.
            </li>
            <li>
              <strong className="text-main">Elegir destino:</strong> los pensamientos van al inbox por defecto. Con las opciones puedes enviarlos directamente como <strong className="text-main">tarea</strong> (con prioridad y fecha de vencimiento), <strong className="text-main">elemento de lista</strong> (p. ej. en la lista de la compra) o <strong className="text-main">nueva nota</strong>.
            </li>
            <li>
              <strong className="text-main">Fecha en el texto:</strong> escribe «Dentista mañana a las 14» y el Quick Dump reconoce la fecha: la expresión se resalta en el campo y una etiqueta muestra <em>Mañana, 14:00</em>. Al guardar se quita del texto y pasa a ser el vencimiento; la <strong className="text-main">×</strong> de la etiqueta deja el texto tal cual, sin fecha. Se reconocen <em>hoy</em>, <em>mañana</em>, <em>pasado mañana</em>, los días de la semana (<em>viernes</em>, <em>el próximo martes</em>; el día de hoy significa el de la semana siguiente), <em>en 3 días</em>, <em>en una semana</em>, <em>24.12.</em>, <em>24/12/2026</em>, <em>24 de diciembre</em>, <em>2026-12-24</em> y horas como <em>a las 14</em> o <em>14:30</em>. Una hora sola vale para hoy si aún no ha pasado, si no para mañana. Una fecha elegida en el campo de fecha tiene prioridad. Funciona para la bandeja de entrada y las tareas directas, también tras un dictado, en el idioma de la app. Si no lo quieres, desactívalo en <em>Ajustes de la cuenta → Idioma → Reconocer fechas y cantidades al escribir</em>; entonces el texto queda tal cual, también al dictar, en todos tus dispositivos.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'triage-deck-decisions',
      category: 'triage',
      title: 'Pila de triage: decide con una sola tecla o deslizamiento',
      subtitle: 'Procesa la bandeja de entrada en tiempo récord y mantén la mente despejada',
      icon: Sparkles,
      keywords: ['triage', 'pila', 'h', 'l', 't', 'd', 'espacio', 'deslizar', 'papelera', 'gestos'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>La pila de triage presenta cada pensamiento recopilado tarjeta por tarjeta. Decides en un instante:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Teclado (escritorio):</span>
              <ul className="space-y-1 font-mono text-[11px]">
                <li><strong className="text-status-err">H</strong> o <strong>←</strong> : descartar (a la papelera)</li>
                <li><strong className="text-accent">L</strong> o <strong>→</strong> : crear como tarea</li>
                <li><strong className="text-main">T</strong> : con fecha de vencimiento</li>
                <li><strong className="text-main">D</strong> : convertir en documento de nota en el Workspace</li>
                <li><strong className="text-muted">Espacio</strong> : más tarde (al final de la pila)</li>
              </ul>
            </div>
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Gestos de deslizamiento (táctil y móvil):</span>
              <ul className="space-y-1 text-xs">
                <li><strong className="text-status-err">Deslizar a la izquierda:</strong> descartar</li>
                <li><strong className="text-accent">Deslizar a la derecha:</strong> asumir como tarea</li>
                <li><strong className="text-main">Mantener pulsado:</strong> abrir el menú (fecha, lista, nota)</li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'triage-webhooks',
      category: 'triage',
      title: 'API: curl, domótica y agentes de IA (MCP)',
      subtitle: 'Consulta y modifica tareas y listas mediante curl o Home Assistant, envía pensamientos y conecta agentes de IA como Claude Code.',
      without: { cap: 'publicAddress', title: 'API: curl y agentes de IA (MCP)', subtitle: 'Consulta y modifica tareas y listas mediante curl, envía pensamientos y conecta agentes de IA como Claude Code.' },
      icon: Bell,
      keywords: [
        'webhooks',
        'api',
        'token',
        'home assistant',
        'siri',
        'atajos',
        'automatizacion',
        'curl',
        'mcp',
        'ia',
        'agente',
        'claude',
        'codex',
      ],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            MindSift cuenta con una API. En <em className="text-main">Ajustes de la cuenta → API</em> puedes crear claves personales e indicar mediante interruptores qué acciones puede realizar cada una: leer, crear o modificar tareas, listas, notas y la bandeja de entrada. Estos permisos se aplican por igual a ambos tipos de acceso; las notas y la lectura/clasificación de la bandeja de entrada solo están disponibles mediante MCP. Una clave nunca tiene acceso a los ajustes.
          </p>
          <InDesktop>
            <p>
              <strong className="text-main">En la app de escritorio:</strong> la API existe de entrada solo para la propia app. En <em className="text-main">Ajustes de la cuenta → API</em> activa «Accesible para programas locales» y los programas de este ordenador accederán a MCP y a la API REST en <code className="font-mono">127.0.0.1</code> (el puerto y los ejemplos listos aparecen allí). No es accesible desde la red, p. ej. desde Home Assistant en otro dispositivo, y no hay conexión mediante claude.ai ni ChatGPT.
            </p>
          </InDesktop>
          <p>
            <strong className="text-main">curl y domótica:</strong> con acceso de lectura, <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">GET /api/v1/tasks?due=today&amp;status=open</code> devuelve todo lo que vence hoy, p. ej. para un sensor de Home Assistant. Más filtros: <code className="font-mono">due=overdue</code>, una fecha, <code className="font-mono">taskListId</code>. Las listas se obtienen mediante <code className="font-mono">GET /api/v1/lists</code>. Con acceso de modificación puedes tachar elementos mediante <code className="font-mono">PATCH /api/v1/thoughts/ID</code>. Los ajustes muestran ejemplos listos para usar.
          </p>
          <p>
            <strong className="text-main">Envío:</strong> <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">POST /api/v1/webhooks/ingest</code> acepta pensamientos desde Atajos de iOS, Home Assistant o n8n. El campo <code className="font-mono">"target"</code> selecciona el destino: <code className="font-mono">triage</code> (por defecto), <code className="font-mono">task</code> (opcionalmente con <code className="font-mono">taskListId</code>) o <code className="font-mono">list_item</code> (con <code className="font-mono">listId</code>).
          </p>
          <p>
            <strong className="text-main">Agentes de IA:</strong> mediante MCP (<code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">POST /api/v1/mcp</code>), Claude Code, OpenAI Codex, Claude Desktop, Cursor y tus propios agentes pueden leer, crear, modificar, tachar y eliminar tareas, listas y notas, así como clasificar la bandeja de entrada. Los ajustes muestran el comando preparado para cada agente; un agente solo ve las herramientas permitidas por la clave. Un agente añade imágenes (p. ej. una que ha generado o una captura de pantalla) a una nota como punto propio: como archivo o desde una dirección https que MindSift copia en la nota (JPEG, PNG, GIF, WebP). En las notas, los agentes también añaden bloques de código con su lenguaje y separadores, mueven puntos con sus subpuntos (también sangrar y quitar sangría) y, como /extract, convierten un punto en una nota propia con un enlace en su lugar.
          </p>
          <p>
            <strong className="text-main">Origen:</strong> cualquier elemento creado o modificado por una clave lleva un distintivo permanente con su nombre, precedido por un icono de webhook (API) o un robot (MCP). Al pasar el cursor o pulsar sobre él se muestra quién lo creó, quién lo modificó por última vez y cuándo.
          </p>
        </div>
      ),
    },

    // TASKS & KANBAN
    {
      id: 'tasks-kanban',
      category: 'tasks',
      title: 'Vista de lista y tablero Kanban flexible',
      subtitle: 'Visualiza tareas y gestiónalas con columnas personalizadas',
      icon: Columns2,
      keywords: ['tareas', 'kanban', 'tablero', 'columnas', 'arrastrar', 'soltar', 'listas'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Las tareas se pueden gestionar en una <strong className="text-main">vista de lista</strong> clásica o en el interactivo{' '}
            <strong className="text-main">tablero Kanban</strong>:
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Cambiar de vista:</strong> en el escritorio, el conmutador arriba a la derecha cambia entre lista, Kanban y calendario. En el móvil, la pequeña etiqueta junto a la lista de tareas muestra la vista; tócala para pasar a la siguiente (Kanban → calendario → lista). Pendientes, hechas y papelera se eligen en la vista de lista con el conmutador de arriba.
            </li>
            <li>
              <strong className="text-main">Columnas Kanban personalizadas:</strong> en la configuración de columnas puedes definir etapas individuales para cada lista de tareas (p. ej. <em>Backlog</em>, <em>En progreso</em>, <em>Revisión</em>, <em>Hecho</em>), incluidos colores y estado de finalización.
            </li>
            <li>
              <strong className="text-main">Arrastrar y soltar:</strong> mueve fácilmente tarjetas de tareas entre columnas. Mover una tarjeta a una columna de tareas completadas la marca automáticamente como hecha.
            </li>
            <li>
              <strong className="text-main">Escribir la fecha al momento:</strong> en el campo de una nueva tarea (en el móvil, en el panel tras el +) «Informe el viernes a las 9» crea la tarea «Informe» con vencimiento el viernes a las 09:00. La etiqueta junto al campo muestra la fecha reconocida y su × la descarta; una fecha elegida en el campo de fecha tiene prioridad. Las formas reconocidas se describen en <em>Barra de captura rápida</em>.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'tasks-details-alarms',
      category: 'tasks',
      title: 'Subtareas, fechas de vencimiento y avisos automáticos',
      subtitle: 'Listas de verificación con barra de progreso, notas en Markdown y notificaciones',
      icon: SquareCheckBig,
      keywords: [
        'subtareas',
        'avisos',
        'notificaciones',
        'correo',
        'discord',
        'zona horaria',
        'fecha',
        'vencimiento',
        'prioridad',
        'asignar',
        'asignado',
        'calendario',
        'suscripción',
        'ical',
      ],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Subtareas:</strong> crea una lista de comprobación dentro de cualquier tarea con barra de progreso visible (p. ej. «3 de 5 hechas»). El tirador a la izquierda permite reordenar las subtareas con el ratón o el dedo; las teclas de flecha lo hacen con el teclado.
            </li>
            <li>
              <strong className="text-main">Nueva tarea en una columna Kanban:</strong> «Añadir tarea» en la parte inferior de la columna abre la ventana de la tarea de inmediato con la columna y la lista preseleccionadas; solo tienes que escribir el título. Si cierras la ventana sin título, la tarea vacía desaparece.
            </li>
            <li>
              <strong className="text-main">Prioridades y notas:</strong> asigna prioridades (<em className="text-accent">Urgente</em>, <em className="text-main">Importante</em>, <em>Normal</em>) y añade notas detalladas en Markdown.
            </li>
            <Only can="sharing">
              <li>
                <strong className="text-main">Asignaciones:</strong> en listas de tareas compartidas puedes asignar una tarea a una o varias personas con acceso (escribe un nombre, Enter). Las personas asignadas aparecen como fotos de perfil pequeñas en la tarea; quien pierda acceso a la lista se desasigna automáticamente.
              </li>
            </Only>
            <li>
              <strong className="text-main">Tareas periódicas:</strong> elige una repetición en la ventana de detalle (diaria, días laborables de lunes a viernes, semanal, mensual o anual). Al completarla se crea automáticamente la siguiente tarea al ritmo de la fecha anterior; si la completas tarde, las fechas perdidas se saltan (diaria, vence el sábado, completada el lunes: la siguiente vence el martes). La reconocerás por el icono 🔁.
            </li>
            <li>
              <strong className="text-main">Fecha de vencimiento con hora:</strong> en la ventana de detalle puedes indicar una hora junto a la fecha; «✕ Hora» vuelve a hacer la tarea para todo el día. Muestra p. ej. «Hoy, 14:30», y los elementos vencidos en rojo.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Avisos automáticos:</strong> a la hora de vencimiento (tareas de todo el día a las 9:00, menos tu tiempo de antelación), MindSift te notifica por <strong className="text-main">correo electrónico</strong>, <strong className="text-main">webhook de Discord</strong> o tu propio webhook HTTP. Si pospones la fecha o reabres la tarea, el aviso vuelve a programarse. Configurable en los ajustes de tu cuenta. Los avisos por correo van a tu dirección de inicio de sesión. Una nueva dirección de inicio de sesión solo vale cuando pulsas el enlace del correo de confirmación que se le envía; hasta entonces sigue la anterior. Todas las horas están en la zona horaria del servidor, que la administración del servidor ajusta en <em>Administración → Instancia</em>.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Avisos automáticos:</strong> a la hora de vencimiento (las tareas de todo el día a las 9:00, menos tu antelación) MindSift te avisa por <strong className="text-main">notificación del sistema</strong> (al hacer clic se abre la tarea), <strong className="text-main">webhook de Discord</strong> o por un webhook HTTP propio, mientras la app de escritorio esté abierta. Si cambias el vencimiento o reabres la tarea, el aviso vuelve a saltar. Se configura en los ajustes de tu cuenta, en «Avisos». Todas las horas usan la zona horaria de la instancia, que se fija en <em>Administración → Instancia</em> (si no, la del sistema).
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Recordatorios por tarea:</strong> En la ventana de detalles, marca una o varias horas en «Recordatorio», p. ej. 2 semanas antes y el día de vencimiento. Para esta tarea sustituyen tu antelación y valen para todos los que reciben su alarma de vencimiento; «Predeterminado» vuelve a la antelación de los ajustes. Sin hora, MindSift recuerda días enteros antes a las 9:00. Las tareas con recordatorios propios llevan una pequeña 🔔.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Más notificaciones:</strong> Cuando alguien te asigna una tarea, llega una tarea nueva a una lista compartida o se completa una allí, MindSift puede avisarte; cada evento se activa o desactiva por separado en los ajustes, en “Avisos”. Las tareas que <strong className="text-main">sigues</strong> notifican cada cambio (estado, prioridad, vencimiento, texto, descripción, subtareas, asignación …), también si se marcan en una nota. MindSift nunca te avisa de lo que haces tú. Varios eventos llegan juntos en un solo mensaje. La <strong className="text-main">campana</strong> (escritorio: abajo en la barra de la izquierda; móvil: junto a la búsqueda) reúne todo lo de los últimos 14 días, aunque no tengas canales activados; un clic en una entrada abre la tarea o la nota.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Más notificaciones:</strong> La <strong className="text-main">campana</strong> (abajo en la barra de la izquierda) reúne los avisos de los últimos 14 días, por ejemplo tareas vencidas; un clic en una entrada abre la tarea o la nota. <Only can="watch">Las tareas que <strong className="text-main">sigues</strong> también avisan de tus propios cambios si lo activas en los ajustes, en «Avisos».</Only>
              </li>
            </InDesktop>
            <Only can="publicAddress">
              <li>
                <strong className="text-main">Suscripción de calendario:</strong> En <em className="text-main">Ajustes de la cuenta → Suscripción de calendario</em> obtienes un enlace secreto para suscribirte en Google Calendar, Calendario de Apple, Thunderbird u Outlook. Muestra tus tareas abiertas con fecha de vencimiento y las de listas de tareas compartidas (con vencimiento desde hace 30 días hasta dentro de un año): las de todo el día como eventos de todo el día, las que tienen hora como eventos de 30 minutos y las repetitivas con su próxima fecha. El calendario solo las muestra, los cambios se hacen en MindSift; las apps de calendario actualizan la suscripción cada pocas horas. Quien conozca el enlace ve tus tareas: «Crear enlace nuevo» invalida el anterior y desactivarlo lo elimina.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Menciones con @:</strong> En la descripción de una tarea, en subtareas y en notas, <strong className="text-main">@</strong> abre una lista de personas (flechas, Enter). Quien no tiene acceso aparece en gris. La persona mencionada recibe un aviso (Ajustes → Avisos, “Me han mencionado”), también desde una lista silenciada; guardar de nuevo no envía otro.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Menú de la lista (⋯):</strong> A la derecha sobre la lista: <strong className="text-main">Silenciar</strong> (solo listas compartidas: sin avisos de esta lista; asignaciones, menciones y tareas seguidas siguen llegando), Compartir, Cambiar nombre y Eliminar. Si no caben todas las listas en la fila, las demás están tras “⋯ n”. En una lista compartida, una tarea nueva se te asigna primero a ti; el aviso de vencimiento va a las personas asignadas o, si no hay nadie, a todos los miembros.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Menú de la lista (⋯):</strong> A la derecha sobre la lista: Renombrar y Eliminar. Si no caben todas las listas en la fila, las demás están tras «⋯ n».
              </li>
            </Only>
            <li>
              <strong className="text-main">Calendario:</strong> Una tercera vista junto a lista y Kanban: mes o semana en el escritorio, la semana en el móvil. Las tareas sin fecha están en “Sin fecha”; arrastra una a un día para ponerle fecha (la hora se mantiene) o de vuelta a “Sin fecha” para quitarla, <strong className="text-main">Ctrl + Z</strong> lo deshace. Las tareas que se repiten muestran también sus próximas fechas, en gris con ↻. A la izquierda, una columna alterna entre el día elegido (hoy, hasta que hagas clic en otro) con sus tareas y las tareas sin fecha. ← → para pasar, T salta a hoy. En el escritorio, de lunes a viernes ocupan el ancho; el fin de semana está a un desplazamiento lateral o con “sáb – dom ›”. Mes o semana se elige a la derecha de los hashtags; un paso de la rueda del ratón oculta las barras de arriba.
            </li>
          </ul>
        </div>
      ),
    },

    // LISTS & SHOPPING
    {
      id: 'lists-shared-shopping',
      category: 'lists',
      title: 'Listas, cantidades y categorías por hashtag',
      subtitle: 'Listas de la compra, equipaje y verificación',
      icon: ShoppingCart,
      keywords: ['listas', 'compra', 'supermercado', 'verificacion', 'cantidades', 'categorias', 'hashtag', 'tiempo real', 'sugerencias'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <Only can="sharing">
            <p>Las listas compartidas son ideales para compras, equipaje y recados en común:</p>
          </Only>
          <Only not="sharing">
            <p>
              Las listas son ideales para compras, equipaje y recados:
            </p>
          </Only>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Escribe la cantidad junto al artículo:</strong> con <code className="text-accent font-mono">2x leche bio</code>, <code className="text-accent font-mono">500g pasta</code>, <code className="text-accent font-mono">3 manzanas</code> o <code className="text-accent font-mono">tomates 2 latas</code> el campo resalta la cantidad y la pasa enseguida al campo de cantidad; un pequeño bocadillo junto al campo de cantidad te la señala. Al añadir, el nombre va a la lista sin ella. Toca la × del bocadillo o vacía el campo de cantidad para dejar el texto tal cual; una cantidad que escribas tú en ese campo tiene prioridad. Se reconocen un número con x, un número con unidad (g, kg, l, ml, uds, paquete, lata, botella, manojo …) y un número al principio. Un número al final sin unidad forma parte del nombre (<code className="text-accent font-mono">iPhone 15</code>, <code className="text-accent font-mono">cola 0,5</code>), igual que uno pegado a una palabra (<code className="text-accent font-mono">7up</code>). En el campo de cantidad también puedes escribir unidades, por ejemplo <code className="text-accent font-mono">500 g</code>. El interruptor <em>Reconocer fechas y cantidades al escribir</em> en Ajustes de la cuenta → Idioma también lo desactiva.
            </li>
            <li>
              <strong className="text-main">Categorías por hashtag:</strong> añade un hashtag como <code className="text-accent font-mono">#nevera</code> o <code className="text-accent font-mono">#verduras</code>. La lista agrupa automáticamente los elementos en secciones correspondientes.
            </li>
            <li>
              <strong className="text-main">Sugerencias al escribir:</strong> a partir de dos letras, la lista muestra debajo del campo lo que ya añadiste aquí antes, también elementos marcados y borrados hace tiempo: primero lo que empieza así, luego lo que lo contiene, con lo frecuente y lo reciente delante. Lo que ya está abierto en la lista no aparece. Tócalo, o elígelo con las flechas y Enter, para añadirlo con su hashtag; Escape cierra las sugerencias y seguir escribiendo funciona como siempre. Mientras escribes un #hashtag aparecen las sugerencias de hashtags. <Only can="sharing">{' '}Las listas compartidas tienen un historial común; funciona también sin conexión y desaparece con la lista.</Only>
            </li>
            <Only can="sharing">
              <li>
                <strong className="text-main">Sincronización en vivo y borrado de completados:</strong> los elementos marcados se sincronizan en tiempo real y muestran quién los tachó. El botón de borrado elimina los elementos completados todos a la vez.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Borrado de completados:</strong> El botón de limpiar elimina de una vez los artículos marcados.
              </li>
            </Only>
          </ul>
        </div>
      ),
    },

    // APPEARANCE: CUSTOM THEMES
    {
      id: 'workspace-custom-themes',
      category: 'account',
      title: 'Apariencia y temas personalizados',
      subtitle: 'Elige un diseño listo para usar o sube tu propio tema CSS',
      icon: Sparkles,
      keywords: ['tema', 'diseno', 'colores', 'css', 'oscuro', 'claro', 'apariencia'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Cambiar de tema:</strong> en el menú de perfil (tu foto de perfil; en el escritorio, abajo en la barra de la izquierda) o en <em>Ajustes de la cuenta → Apariencia y temas</em>.
            </li>
            <li>
              <strong className="text-main">Temas propios:</strong> en <em>Temas personalizados</em>, «+» crea un tema con los colores de la plantilla; el nombre y las casillas de color se cambian directamente en la fila (se aplica al instante si el tema está activo), y exportar lo descarga como archivo <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">.css</code> que se puede volver a importar y compartir. Los temas propios están disponibles en todos tus dispositivos.
            </li>
          </ul>
        </div>
      ),
    },

    // ACCOUNT: OFFLINE, BACKUPS & PASSWORD
    {
      id: 'account-offline-backups',
      category: 'account',
      title: 'Sin conexión, copias de seguridad y contraseña',
      subtitle: 'Seguir trabajando sin internet, restaurar copias, restablecer la contraseña',
      without: { cap: 'signIn', title: 'Copias de seguridad', subtitle: 'Crear copias y restaurarlas' },
      icon: CloudOff,
      keywords: ['sin conexión', 'offline', 'internet', 'obsidian', 'copia de seguridad', 'restaurar', 'contraseña', 'olvidada', 'cuenta', 'dos pasos', '2fa', 'autenticación', 'seguridad', 'llave de acceso', 'passkey', 'huella', 'sso', 'oidc'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <NotInDesktop>
              <li>
                <strong className="text-main">Copias de seguridad del servidor:</strong> si la administración ha activado las copias automáticas, encontrarás las copias diarias de tus datos en <em>Ajustes de la cuenta → Exportar e importar</em>. Puedes descargarlas o restaurarlas, incluso para áreas individuales como listas o tareas. Cada copia incluye además tus notas, tareas y listas en Markdown en la carpeta <em>Obsidian</em>, legibles en Obsidian o en cualquier editor de texto, incluso sin MindSift.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Copias de seguridad:</strong> en <em>Administración → Datos</em> activas copias diarias y eliges la carpeta donde se guardan. En <em>Ajustes de la cuenta → Exportar e importar</em> las encuentras; puedes descargarlas o restaurarlas, también solo para áreas concretas como listas o tareas. Cada copia contiene además, en la carpeta <em>Obsidian</em>, tus notas, tareas y listas como Markdown, legible en Obsidian o en cualquier editor de texto, incluso sin MindSift. Una copia también se puede restaurar en un servidor si más adelante te pasas a uno.
              </li>
              <li>
                <strong className="text-main">Tomar una cuenta de un servidor:</strong> en <em>Administración → Datos</em> eliges una copia de seguridad de un servidor MindSift y una de sus cuentas. Sus imágenes y grabaciones vienen con ella si eliges la carpeta de datos del servidor o su carpeta <em>backups</em> como archivo (.zip, .tar o .tar.gz); una copia de la base de datos (.db.gz) sola trae todo menos ellas. Solo llega lo que es de la cuenta: lo compartido con ella, los valores ocultos y los ajustes del servidor se quedan fuera.
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Importar Obsidian:</strong> En <em>Ajustes de la cuenta → Exportar e importar</em>, MindSift acepta un vault en .zip. Las notas van a una carpeta propia con el nombre del vault, las subcarpetas se mantienen, las casillas siguen siendo casillas y las etiquetas del frontmatter se convierten en #hashtags. Las imágenes y audios incrustados se incluyen; otros adjuntos, como los PDF, no.
            </li>
            <li>
              <strong className="text-main">Eliminar tus datos o tu cuenta:</strong> En <em>Ajustes de la cuenta → Perfil</em>, «Eliminar todos mis datos» elimina tus notas, carpetas, tareas, pensamientos y listas; la cuenta y los ajustes se conservan.
              <Only can="accounts">
                {' '}
                El contenido que otros compartieron contigo se mantiene. «Eliminar cuenta» elimina tu cuenta con todos los datos y cierra tu sesión. La última cuenta de administrador solo se puede eliminar cuando otra cuenta es administradora.
              </Only>
            </li>
            <Only can="restore">
              <li>
                <strong className="text-main">Restaurarlo todo:</strong> los administradores restauran toda la instancia, con imágenes y grabaciones, en <em>Administración → Datos</em> con <em>Restaurar</em>; antes se guarda el estado actual. Para una mudanza, descarga una copia y cárgala en el nuevo servidor con <em>Subir copia</em>.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Sin internet:</strong> instalada como app (o en el navegador), MindSift también arranca sin conexión con el último estado cargado. Puedes seguir capturando pensamientos y tachando tareas y elementos de listas; un aviso abajo indica cuántos cambios están pendientes, y se enviarán automáticamente en cuanto vuelva la conexión.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Dónde quedan los cambios sin conexión:</strong> Las notas que ya has abierto en este dispositivo se pueden leer y editar sin conexión. Lo que aún no se ha enviado solo está guardado en este navegador: sobrevive a cerrar, reiniciar y apagar, y se envía automáticamente la próxima vez que MindSift arranque con conexión. Se pierde si cierras sesión (MindSift pregunta antes), borras los datos del navegador o trabajas en una ventana privada. Por eso, después de trabajar sin conexión, vuelve a conectarte pronto con el mismo dispositivo. Si alguien cambió el mismo punto mientras tanto, no se pierde nada: tu versión aparece debajo como copia de conflicto.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Contraseña olvidada:</strong> si la administración ha configurado el envío de correo, la pantalla de inicio de sesión mostrará «¿Has olvidado tu contraseña?». Recibirás un enlace válido durante una hora; al establecer la nueva contraseña se cerrará la sesión en todos tus dispositivos.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Inicio de sesión en dos pasos:</strong> en <em>Ajustes de la cuenta → Seguridad</em> conectas una app de autenticación (escanear el código QR, introducir el primer código); a partir de entonces, después de la contraseña se pide el código de seis dígitos de la app. Los diez códigos de recuperación que aparecen una sola vez ayudan si no tienes el móvil: cada uno funciona una vez. Con «Confiar en este dispositivo durante 30 días» un dispositivo propio no pide el código durante un mes. «¿Has olvidado tu contraseña?» no desactiva el inicio de sesión en dos pasos.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Llaves de acceso:</strong> en <em>Ajustes de la cuenta → Seguridad → Llaves de acceso</em> creas una llave de acceso (confirmar la contraseña, darle un nombre, huella, rostro o PIN del dispositivo). A partir de entonces, «Iniciar sesión con una llave de acceso» te permite entrar sin contraseña; algunos navegadores también la ofrecen directamente en el campo de inicio de sesión. Si inicias sesión con la contraseña, después se pide la llave de acceso: una llave de acceso cuenta como segundo factor, incluso sin app de autenticación. Los códigos de recuperación aparecen con la primera llave de acceso. Si quitas el último segundo factor, el inicio de sesión en dos pasos se desactiva de nuevo. Las llaves de acceso solo están disponibles si el servidor tiene una dirección https fija (BASE_URL).
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Iniciar sesión con un proveedor (SSO):</strong> Si la administración ha configurado un proveedor como Authentik, Authelia o Keycloak, la pantalla de inicio de sesión muestra «Iniciar sesión con …». La primera vez se crea tu cuenta, o se vincula una existente con la misma dirección verificada; una cuenta con otra dirección la vinculas en <em>Ajustes de la cuenta → Seguridad</em>. El inicio de sesión en dos pasos queda entonces en manos del proveedor. Los cambios delicados, como una dirección nueva, una contraseña, claves de API o borrar, los confirmas iniciando sesión de nuevo allí; después tienes cinco minutos. Si el inicio de sesión con contraseña está desactivado, solo queda este botón, y la administración tiene un acceso de emergencia en <em>/?login=password</em>.
              </li>
            </Only>
          </ul>
        </div>
      ),
    },

    // COLLABORATION: ORGANIZATIONS, GROUPS & SHARING
    {
      id: 'collab-teams-sharing',
      category: 'collaboration',
      title: 'Organizaciones, grupos y opciones de compartir',
      subtitle: 'Quién puede compartir con quién, y cómo compartir notas, carpetas y listas de forma segura',
      icon: Users,
      keywords: [
        'equipos',
        'grupos',
        'organizacion',
        'visibilidad',
        'privado',
        'compartir',
        'permisos',
        'editor',
        'lector',
        'carpetas',
        'público',
        'enlace',
      ],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Quién puede compartir con quién:</strong> lo decide la administración del servidor: con todos, solo con personas con las que tienes al menos una <em>organización</em> en común, o con nadie (modo «Privado»: sin compartir ni grupos). En el modo intermedio, quien no pertenece a ninguna organización no puede compartir con nadie. Puedes pertenecer a varias organizaciones; las gestionan la administración y la gestión de usuarios. Si la búsqueda de personas está desactivada, al compartir introduces la dirección de correo o el nombre de usuario exactos. Quien trabaja contigo en algo aparece siempre allí con su nombre.
            </li>
            <li>
              <strong className="text-main">Zona horaria del servidor:</strong> la administración del servidor la ajusta en <em>Administración → Instancia → Zona horaria</em>. Vale al instante para todos: vencimientos con hora, avisos, el resumen diario y la hora de las copias de seguridad.
            </li>
            <li>
              <strong className="text-main">Calidad de imagen:</strong> antes de subirlas, la app reduce las imágenes a 2048 píxeles como máximo. Cuánto las comprime lo ajusta la administración del servidor en <em>Administración → Multimedia → Calidad de imagen</em>: Alta (predeterminada), Media o Ahorro. El tamaño es el mismo en todos los niveles, el texto de las capturas sigue legible; el ajuste vale para las imágenes nuevas.
            </li>
            <li>
              <strong className="text-main">Grupos:</strong> agrupa a personas que puedes ver (p. ej. familia, compañeros de piso, un proyecto) y comparte contenido con todos ellos a la vez. Quien crea un grupo es su administrador; solo los miembros pueden compartir con el grupo.
            </li>
            <li>
              <strong className="text-main">Solo el propietario comparte:</strong> los editores pueden modificar contenido, pero no volver a compartirlo. Puedes abandonar un recurso compartido en cualquier momento. Si alguien deja una organización o un grupo, los elementos compartidos que solo estaban permitidos por ellos finalizan automáticamente.
            </li>
            <li>
              <strong className="text-main">Enlace público:</strong> en el diálogo de compartir puedes compartir una nota propia de solo lectura mediante enlace, también con personas sin cuenta y, opcionalmente, con contraseña. El enlace siempre caduca (de 1 hora a 14 días), se puede retirar en cualquier momento y no aparece en buscadores. Las visitas ven los cambios en vivo, pero ni valores ocultos ni nombres. Si está disponible lo decide la administración del servidor.
            </li>
            <li>
              <strong className="text-main">Roles (editor vs. lector):</strong> al compartir notas, carpetas o listas puedes elegir entre <em>Editor</em> (acceso completo a contenidos y listas de tareas) y <em>Solo lectura</em> (solo ver, con actualizaciones en vivo).
            </li>
            <li>
              <strong className="text-main">Estructura de carpetas propia:</strong> cada persona receptora puede organizar los documentos y carpetas compartidos en su propia estructura de carpetas sin alterar la organización del propietario.
            </li>
          </ul>
        </div>
      ),
    },
  ],
  shortcuts: [
    { key: 'Cmd + K / Ctrl + K o /', scope: 'Global', desc: 'Abrir la búsqueda global de texto completo (paleta de comandos)' },
    { key: 'C', scope: 'Global', desc: 'Abrir el Quick Dump (en el escritorio como ventana sobre todo lo demás)' },
    { key: 'Enter', scope: 'Quick Dump', desc: 'Guardar el pensamiento; la ventana sigue abierta para el siguiente' },
    { key: 'Esc', scope: 'Quick Dump', desc: 'Borrar la entrada y cerrar la ventana' },
    { key: 'Enter', scope: 'Outliner del Workspace', desc: 'Crear un nuevo punto (o anular sangría de un bloque vacío)' },
    { key: 'Tab', scope: 'Outliner del Workspace', desc: 'Sangrar el punto hacia la derecha (anidar)' },
    { key: 'Shift + Tab', scope: 'Outliner del Workspace', desc: 'Anular la sangría del punto hacia la izquierda' },
    { key: 'Shift + Enter', scope: 'Outliner del Workspace', desc: 'Salto de línea suave dentro del bloque' },
    { key: 'Backspace', scope: 'Outliner del Workspace', desc: 'En un bloque vacío: eliminar el bloque; al inicio: fusionar' },
    { key: '↑ / ↓', scope: 'Outliner del Workspace', desc: 'Ir al bloque anterior / siguiente' },
    { key: 'Ctrl + L / Cmd + L', scope: 'Outliner del Workspace', desc: 'Insertar un enlace (nota, viñeta o enlace web); el texto seleccionado pasa a ser el texto del enlace' },
    { key: 'Ctrl + Mayús + ↓', scope: 'Outliner del Workspace', desc: 'Desplegar todas las viñetas plegadas de la nota, a cualquier profundidad (con zoom, solo en la rama)' },
    { key: 'Ctrl + Mayús + ↑', scope: 'Outliner del Workspace', desc: 'Plegar el nivel superior de la vista (con zoom, las viñetas justo debajo); las más profundas quedan como estaban' },
    { key: 'Ctrl + clic en ▸ / ▾', scope: 'Outliner del Workspace', desc: 'Desplegar o plegar una viñeta junto con todas sus subviñetas' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Outliner del Workspace', desc: 'Deshacer la última acción en notas' },
    { key: 'Ctrl + Y / Ctrl + Shift + Z', scope: 'Outliner del Workspace', desc: 'Rehacer una acción deshecha' },
    { key: 'Arrastrar el ratón sobre varios puntos', scope: 'Outliner del Workspace', desc: 'Seleccionar texto a través de varios puntos; Supr/Retroceso lo elimina, escribir lo reemplaza, Ctrl + C lo copia como Markdown (sangrías, tareas, encabezados), Tab / Mayús + Tab sangra o quita la sangría de todos los puntos seleccionados con sus subpuntos' },
    { key: 'Ctrl + A dos veces', scope: 'Outliner del Workspace', desc: 'La primera vez selecciona el punto, la segunda la nota entera; Ctrl + C lo copia como Markdown, pegar recrea los mismos puntos' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Tareas', desc: 'Deshacer eliminación, movimiento o marcado de completada' },
    { key: '/', scope: 'Outliner del Workspace', desc: 'Abrir el menú de barra inclinada (/todo, /link, /h1, /code, ...)' },
    { key: '[] o [ ] al inicio', scope: 'Outliner del Workspace', desc: 'Convertir en casilla de tarea de inmediato' },
    { key: '[x] al inicio', scope: 'Outliner del Workspace', desc: 'Convertir en casilla de tarea completada de inmediato' },
    { key: '#, ##, ### al inicio', scope: 'Outliner del Workspace', desc: 'Convertir en encabezado H1, H2 o H3 de inmediato' },
    { key: '[[Título de la nota]]', scope: 'Outliner del Workspace', desc: 'Incrustar un WikiLink interactivo a una nota' },
    { key: '#etiqueta', scope: 'Workspace / listas', desc: 'Hashtag en línea para enlazar o categorizar' },
    { key: 'V, H, R, O, D, A, P, T, E · G', scope: 'Dibujo', desc: 'Elegir herramienta (seleccionar, desplazar, rectángulo, elipse, rombo, flecha, trazo libre, texto, borrador) · cuadrícula sí/no' },
    { key: 'H o ←', scope: 'Pila de triage', desc: 'Descartar el pensamiento (a la papelera)' },
    { key: 'L o →', scope: 'Pila de triage', desc: 'Convertir el pensamiento en tarea de inmediato' },
    { key: 'T', scope: 'Pila de triage', desc: 'Crear una tarea con fecha de vencimiento' },
    { key: 'D', scope: 'Pila de triage', desc: 'Convertir el pensamiento en nota del Workspace' },
    { key: 'Espacio', scope: 'Pila de triage', desc: 'Saltar la tarjeta («Más tarde» – al final de la pila)' },
    { key: 'Deslizar a la izquierda', scope: 'Triage (táctil/móvil)', desc: 'Descartar el pensamiento' },
    { key: 'Deslizar a la derecha', scope: 'Triage (táctil/móvil)', desc: 'Asumir el pensamiento como tarea' },
    { key: 'Mantener pulsado', scope: 'Triage (táctil/móvil)', desc: 'Abrir el menú de acciones (fecha, lista, nota)' },
  ],
};

export default es;
