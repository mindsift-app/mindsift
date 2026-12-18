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

// Guida in italiano: le stesse schede e la stessa tabella scorciatoie di en.tsx e de.tsx
const it: HelpContent = {
  cards: [
    // WORKSPACE & OUTLINER
    {
      id: 'workspace-architecture',
      category: 'workspace',
      title: 'Outliner gerarchico e sincronizzazione offline',
      subtitle: 'Archiviazione atomica con sincronizzazione collaborativa in tempo reale',
      without: { cap: 'install', title: 'Outliner gerarchico', subtitle: 'Archiviazione atomica, in locale sul tuo computer' },
      icon: FileText,
      keywords: ['titolo', 'incollare', 'chatgpt', 'claude', 'codice', 'workspace', 'outliner', 'database', 'sqlite', 'offline', 'indexeddb', 'esportazione', 'markdown', 'salvataggio'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            In MindSift ogni nota è un outliner strutturato e gerarchico. Le tue note vengono salvate in modo sicuro e con controllo di versione nel{' '}
            <strong className="text-main">database SQLite</strong> e memorizzate nella cache del browser tramite{' '}
            <strong className="text-main">IndexedDB</strong>.
          </p>
          <ul className="space-y-1 list-disc list-inside">
            <Only can="install">
              <li>
                <strong className="text-main">Pienamente utilizzabile offline:</strong> puoi continuare a lavorare anche senza connessione a Internet;
                le modifiche si sincronizzano automaticamente appena torni online.
              </li>
            </Only>
            <li>
              <strong className="text-main">Titolo:</strong> Il titolo di una nota ha al massimo 60 caratteri, così sta su una riga e resta un nome di file utilizzabile nell'esportazione. Vicino al limite il campo mostra il conteggio.
            </li>
            <li>
              <strong className="text-main">Incollare:</strong> Un testo su più righe diventa punti separati. Il codice copiato da pagine di chat come ChatGPT o Claude, o da una documentazione, diventa un blocco di codice con il linguaggio giusto.
            </li>
            <li>
              <strong className="text-main">Esportazione Markdown:</strong> con l'icona di download (<Download className="w-3 h-3 inline text-accent" />) nell'intestazione della nota puoi esportare lo stato corrente in qualsiasi momento come file Markdown standard (<code className="font-mono text-accent">.md</code>) sul tuo computer.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-keyboard',
      category: 'workspace',
      title: "Uso della tastiera nell'editor di note",
      subtitle: 'Scrivi e organizza fluidamente senza toccare il mouse',
      icon: Keyboard,
      keywords: ['tastiera', 'scorciatoie', 'invio', 'tab', 'shift', 'backspace', 'outliner', 'rientro', 'annulla', 'ripeti', 'frecce'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <kbd className={kbd}>Enter</kbd> : crea subito un nuovo punto sullo stesso livello. All'inizio di un punto, Invio aggiunge una riga vuota sopra; il punto scende con il suo tipo e i suoi figli. Se il punto è vuoto e indentato, si sposta di un livello a sinistra. Dopo una casella ne arriva un'altra (non spuntata, senza attività propria); Invio in una casella vuota la trasforma in un punto normale.
            </li>
            <li>
              <kbd className={kbd}>Tab</kbd> : aumenta il rientro del punto corrente verso destra e lo posiziona sotto il punto precedente.
            </li>
            <li>
              <kbd className={kbd}>Shift + Tab</kbd> : riduce il rientro del punto verso sinistra.
            </li>
            <li>
              <kbd className={kbd}>Shift + Enter</kbd> : inserisce un'interruzione di riga morbida all'interno dello stesso blocco di testo.
            </li>
            <li>
              <kbd className={kbd}>Backspace</kbd> : su un blocco vuoto lo elimina subito. All'inizio del testo unisce il blocco con quello precedente.
            </li>
            <li>
              <kbd className={kbd}>↑ / ↓</kbd> : passa al blocco precedente o successivo quando il cursore si trova all'inizio o alla fine del testo.
            </li>
            <li>
              <kbd className={kbd}>Ctrl + Z</kbd> / <kbd className={kbd}>Cmd + Z</kbd> : annullamento a più livelli per le note. Ripeti con <kbd className={kbd}>Ctrl + Y</kbd> o <kbd className={kbd}>Ctrl + Shift + Z</kbd>.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-slash-and-autoformat',
      category: 'workspace',
      title: 'Comandi slash (/) e formattazione automatica',
      subtitle: 'Cambia tipo di blocco e formatta in Markdown durante la digitazione',
      icon: Command,
      keywords: ['slash', 'comandi', 'todo', 'link', 'h1', 'h2', 'h3', 'codice', 'callout', 'warn', 'fail', 'separatore', 'immagine', 'estrai', 'unisci', 'audio', 'file', 'allegato', 'nota vocale', 'dettatura', 'foto', 'formattazione automatica', 'valore nascosto', 'password'],
      content: (
        <div className="space-y-3 text-muted leading-relaxed">
          <div>
            <p className="mb-1.5">
              Digita <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/</code> in un blocco per aprire il menu dei tipi di blocco:
            </p>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <ListTodo className="w-3.5 h-3.5 text-accent" />
                <span>/todo (attività con casella di controllo)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <LinkIcon className="w-3.5 h-3.5 text-accent" />
                <span>/link (collega una nota)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Heading1 className="w-3.5 h-3.5 text-accent" />
                <span>/h1, /h2, /h3 (intestazioni)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Code className="w-3.5 h-3.5 text-accent" />
                <span>/code (blocco di codice; Invio due volte alla fine per uscire)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">1.</span>
                <span>/number o «1. » all'inizio (elenco numerato; Invio continua a contare, un punto vuoto lo chiude)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <TableIcon className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/table o /tabella (tabella con riga di intestazione)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <KeyRound className="w-3.5 h-3.5 text-accent" />
                <span>/hidden (nascondi un valore, ad es. una password)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">💬</span>
                <span>/callout (riquadro informativo)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-status-warn font-bold">⚠</span>
                <span>/warn, /fail (avviso, errore)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">—</span>
                <span>/divider, /hr (separatore)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🖼️</span>
                <span>/image (carica, fotografa, incolla o collega un'immagine; solo in un punto vuoto). Un'immagine copiata o uno screenshot si incolla anche direttamente nella nota con Ctrl+V (Cmd+V, sul telefono tocco prolungato e Incolla), oppure sul computer trascinando file immagine (dal file manager, o un'immagine da una scheda del browser) su un punto: diventa un punto immagine a sé sotto di esso, un punto vuoto diventa l'immagine stessa; trascinate accanto ai punti o sul titolo, le immagini vanno alla fine della nota. Trascina l'angolo in basso a destra di un'immagine per ingrandirla o ridurla (le proporzioni restano, al massimo larga quanto la nota); il pulsante in alto a destra la riporta alla dimensione predefinita</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <Shapes className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/canvas (disegno con forme, frecce, testo e mano libera)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📤</span>
                <span>/extract (sposta il punto con tutti i sottopunti in una nota nuova o esistente, scelta come con il pulsante, lasciando un [[link]] al suo posto; il pulsante «Recupera nota» sul link annulla l'operazione)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🎙️</span>
                <span>/audio (registra una nota vocale: il pulsante verde avvia, quello rosso salva; oppure carica un file audio)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📎</span>
                <span>/file o /allegato (allega un file: log, ZIP, PDF … – oppure trascinalo nella nota; un clic lo scarica; per un PDF il riquadro mostra la prima pagina, un clic su di essa lo apre in grande per sfogliarlo e ingrandirlo)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🗣️</span>
                <span>/diktat (parla invece di digitare: si avvia subito, tocca «Stop» per inserire il testo nel punto)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <LayoutTemplate className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/modello o /template (inserisci qui il contenuto di uno dei tuoi modelli)</span>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Valori nascosti (/hidden, anche /nascosto o /secret):</span>
            <p className="text-xs">
              Tengono valori come le password lontani dallo schermo e fuori dalle note condivise o pubbliche; non sono un gestore di password. Il testo mostra solo ••••, e un clic mostra il valore per un attimo a chi può vedere la nota (mai tramite un link pubblico). Se copi il punto in un'altra nota, quella nota riceve una propria copia del valore.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Evidenziare:</span>
            <p className="text-xs">
              Seleziona del testo in un punto e digita <code className="text-accent font-mono">/</code>: si apre il menu per la selezione e la selezione resta. <code className="text-accent font-mono">/highlight</code> (anche /evidenzia) la evidenzia a colori, <code className="text-accent font-mono">/bold</code> (/grassetto) e <code className="text-accent font-mono">/italic</code> (/corsivo) la formattano, <code className="text-accent font-mono">/code</code> la rende codice in linea, <code className="text-accent font-mono">/link</code> testo del link. Applicato di nuovo, lo stesso comando toglie la formattazione; Esc chiude il menu. Senza selezione, /highlight evidenzia tutto il punto e /code resta il blocco di codice. Nel testo l'evidenziazione si scrive <code className="text-accent font-mono">==testo==</code>, come in Obsidian.
            </p>
            <p className="text-xs mt-1">
              Nei blocchi di codice e nell'anteprima dei file allegati, un doppio clic (doppio tocco sul telefono) su un numero di riga evidenzia tutta la riga, con Maiusc un intervallo; un altro doppio clic toglie l'evidenziazione. Tutti quelli che vedono la nota vedono le evidenziazioni. Un'anteprima chiusa inizia dalla prima riga evidenziata. Aperta, «Carica le righe precedenti» e «Carica altre righe» mostrano il resto del file, in cui puoi evidenziare altre righe. «Rimuovi evidenziazioni» nelle azioni del punto le toglie tutte. Trascina il bordo inferiore per rendere codice e anteprima più alti o più bassi; un doppio clic lì ripristina l'altezza automatica.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Formattazione immediata durante la scrittura:</span>
            <ul className="space-y-1 text-xs">
              <li><code className="text-accent font-mono">[] </code> o <code className="text-accent font-mono">[ ] </code> all'inizio della riga lo trasforma subito in una casella to-do da spuntare.</li>
              <li><code className="text-accent font-mono">[x] </code> lo trasforma in una casella to-do già spuntata.</li>
              <li><code className="text-accent font-mono"># </code>, <code className="text-accent font-mono">## </code> o <code className="text-accent font-mono">### </code> all'inizio della riga formatta subito il blocco come intestazione.</li>
            </ul>
          </div>
        </div>
      ),
    },
    // WORKSPACE: DRAWINGS
    {
      id: 'workspace-drawings',
      category: 'workspace',
      title: 'Disegni (/canvas)',
      subtitle: 'Schizzi, diagrammi di flusso e mappe mentali direttamente nella nota',
      icon: Shapes,
      keywords: ['disegno', 'canvas', 'schizzo', 'diagramma', 'diagramma di flusso', 'mappa mentale', 'diagramma di sequenza', 'diagramma di stato', 'freccia', 'forme', 'mano libera', 'griglia', 'mermaid', 'dal vivo', 'disegnare insieme'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Crearne uno:</strong> Scrivi <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/canvas</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/draw</kbd>, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/sketch</kbd>) in un punto vuoto; l’editor si apre a schermo intero. Esc o «Fatto» salva e chiude.
            </li>
            <li>
              <strong className="text-main">Strumenti:</strong> Seleziona <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">V</kbd>, sposta la vista <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">H</kbd> (o tieni premuta la barra spaziatrice), rettangolo <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">R</kbd>, ellisse <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">O</kbd>, rombo <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">D</kbd>, freccia <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">A</kbd>, mano libera <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">P</kbd>, testo <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">T</kbd>, gomma <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">E</kbd>. Con Maiusc rettangoli ed ellissi diventano quadrati e cerchi; <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">G</kbd> attiva e disattiva la griglia magnetica. Colore della linea, riempimento, spessore e tratteggio si impostano sulla forma selezionata.
            </li>
            <li>
              <strong className="text-main">Testo e frecce:</strong> Doppio clic (o Invio) su una forma per scriverci dentro, doppio clic su una freccia per darle un’etichetta come «sì» o «no». Le frecce si agganciano alle forme e le seguono quando si spostano; possono essere dritte, curve o ad angolo. Per le frecce ad angolo scegli dove si agganciano trascinando l’estremità su un lato della forma (al centro si aggancia); ogni tratto ha una maniglia per spostarlo, un doppio clic su una maniglia piena rimuove il tratto. Le frecce agganciate si staccano solo dalla loro estremità.
            </li>
            <li>
              <strong className="text-main">Modificare:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Z</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Y</kbd> annullano e ripetono, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + D</kbd> duplica, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + C</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + V</kbd> copiano e incollano, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Canc</kbd> elimina, i tasti freccia spostano la selezione.
            </li>
            <li>
              <strong className="text-main">Nella nota:</strong> Il disegno occupa la larghezza della nota. Fai clic dentro, poi trascinare sposta la vista, Ctrl + rotellina o due dita zoomano; la rotellina da sola continua a scorrere la pagina. Un altro clic termina, una vista non salvata torna indietro con dolcezza. Trascina il bordo inferiore per cambiare l’altezza. «Salva vista» fissa inquadratura, zoom e altezza per tutti, Il pulsante della dimensione passa tra la dimensione consigliata e «tutto in grande» (disegni alti) o l’altezza consigliata da spostare di lato (disegni larghi). Doppio clic o «Modifica» apre l’editor; parte con la mano (si muove solo la vista), scegli un altro strumento per modificare. Il pulsante con le frecce accanto a «Fatto» esce senza salvare e chiede prima se ci sono modifiche.
            </li>
            <Only can={['sharing', 'liveDrawing']}>
              <li>
                <strong className="text-main">Disegnare insieme:</strong> Chi apre un disegno disegna da solo; gli altri vedono il punto bloccato («… sta modificando») e possono solo guardare il disegno. Nelle note condivise, «Disegna insieme» in alto nell’editor avvia un disegno dal vivo con lo stato attuale (sul telefono l’icona delle persone); chi lo avvia è l’host e la nota mostra «Disegno dal vivo: …». Chi lo apre poi sceglie «Disegna anche tu» o «Guarda» e vede forme, puntatori e selezioni degli altri nel loro colore, con tutti i partecipanti in alto nell’editor. L’host salva con «Fatto» per tutti; gli altri hanno «Esci». Chi chiude senza salvare mentre altri disegnano esce soltanto dal disegno, anche l’host: subentra chi è presente da più tempo. Solo l’ultimo a uscire scarta (con una domanda se ci sono modifiche) e può recuperarlo per qualche secondo con «Annulla». Annulla riprende solo le tue modifiche. Disegnare insieme richiede una connessione WebSocket; senza (alcuni proxy aziendali) puoi guardare dal vivo.
              </li>
            </Only>
            <li>
              <strong className="text-main">Offline e bozze:</strong> Ciò che disegni offline viene salvato appena torna la connessione; una bozza non salvata viene proposta per il ripristino alla prossima apertura. Se tutti escono da un disegno dal vivo senza «Fatto», il server ne conserva lo stato per circa 10 minuti; chi sceglie di nuovo «Disegna insieme» in quel tempo continua da lì.
            </li>
            <li>
              <strong className="text-main">Ovunque:</strong> La ricerca trova le parole nei disegni, copia e incolla mantiene il disegno e l’esportazione Markdown lo contiene come immagine SVG (l’importazione lo trasforma di nuovo in disegno). Gli agenti IA (MCP) leggono una descrizione del disegno e possono creare disegni da Mermaid: diagrammi di flusso, mappe mentali, diagrammi di sequenza e di stato e grafici Git.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TABLES
    {
      id: 'workspace-tables',
      category: 'workspace',
      title: 'Tabelle (/table)',
      subtitle: 'Righe e colonne direttamente nella nota',
      icon: TableIcon,
      keywords: ['tabella', 'table', 'righe', 'colonne', 'intestazione', 'linee', 'cornice', 'allineare', 'centrare', 'markdown'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Crearne una:</strong> Scrivi <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/table</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/tabella</kbd>) in un punto: compare una tabella con 2 colonne e 2 righe, il testo già presente nel punto finisce nella prima cella. La prima riga è l’intestazione (in grassetto).
            </li>
            <li>
              <strong className="text-main">Scrivere:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Invio</kbd> passa alla riga sotto finché è vuota, altrimenti aggiunge una riga sotto quella attuale, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Tab</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Maiusc + Tab</kbd> passano da una cella all’altra (Tab nell’ultima cella aggiunge una riga), le frecce cambiano riga ed escono dalla tabella in alto e in basso. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Backspace</kbd> in una riga vuota la elimina, in una tabella completamente vuota la tabella. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Enter</kbd> in un'ultima riga vuota la elimina e aggiunge un nuovo punto sotto la tabella. Grassetto, corsivo, link e #hashtag funzionano come nel testo.
            </li>
            <li>
              <strong className="text-main">Colonne:</strong> Il <strong className="text-main">+</strong> a destra della tabella aggiunge una colonna (sul desktop compare quando il mouse è sopra la tabella). Sotto, i tre puntini aprono il menu: allineare la colonna del cursore a sinistra, al centro o a destra (resta nella tabella Markdown), inserire una colonna a sinistra o a destra, eliminare la riga o la colonna del cursore, aumentare o ridurre il rientro del punto.
            </li>
            <li>
              <strong className="text-main">Linee:</strong> Nello stesso menu: <em>Standard</em> mostra solo le linee interne, sfumate verso il bordo, senza cornice; <em>Cornice completa</em> tutte le linee con la cornice esterna (angoli come nel tema); <em>Intestazione e colonne</em> solo la linea sotto l’intestazione e le linee delle colonne.
            </li>
            <li>
              <strong className="text-main">Telefono:</strong> Le tabelle larghe scorrono di lato, la pagina resta ferma. Le celle, il + e i tre puntini sono abbastanza grandi da toccare.
            </li>
            <li>
              <strong className="text-main">Ovunque:</strong> Copia, incolla, l’esportazione Markdown e gli agenti IA (MCP) vedono la tabella come tabella Markdown; le tabelle Markdown incollate e quelle dei fogli di calcolo tornano a essere una tabella.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TEMPLATES
    {
      id: 'workspace-templates',
      category: 'workspace',
      title: 'Modelli (/modello)',
      subtitle: 'Avviare note ricorrenti da un modello',
      icon: LayoutTemplate,
      keywords: ['modello', 'modelli', 'template', 'vorlage', 'riunione', 'piano settimanale', 'segnaposto', 'data'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Creare un modello:</strong> Ogni nota può essere un modello. Scrivila come al solito e scegli «Usa come modello» nel menu ⋯ della nota («Non usare più come modello» lo annulla). Decidi tu dove si trova; una cartella «Modelli» li tiene insieme. Un piccolo segno nell’albero delle cartelle e accanto al titolo indica che è un modello.
            </li>
            <li>
              <strong className="text-main">Inserire:</strong> Digita <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/modello</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/template</kbd>) in un punto e scegli il modello; la ricerca aiuta quando sono tanti. Il suo contenuto entra come punti incollati: un punto vuoto diventa il primo punto del modello, altrimenti il modello segue sotto il punto, al suo livello. Titoli, codice, tabelle, disegni, immagini e valori nascosti vengono copiati; le caselle delle attività partono non spuntate e non sono collegate ad alcuna attività. Le caselle del modello stesso non contano come to-do aperti.
            </li>
            <li>
              <strong className="text-main">Nuova nota:</strong> Se hai dei modelli, «Nuova nota» chiede nome, emoji e modello; la nuova nota parte con il contenuto del modello. Senza modelli, sul desktop la nota viene creata subito, come prima.
            </li>
            <li>
              <strong className="text-main">Segnaposto:</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{date}}'}</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{datum}}'}</kbd>) diventa la data di oggi all’inserimento, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{title}}'}</kbd> (o <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{titel}}'}</kbd>) il titolo della nota. Nei blocchi di codice e nei disegni restano come sono.
            </li>
            <li>
              <strong className="text-main">Personale:</strong> I modelli sono una tua scelta: puoi usare come modello qualsiasi nota che puoi leggere, anche una condivisa con te. Gli altri non vedono la tua scelta, e una nota condivisa non è un modello per loro solo perché tu la usi così.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-wikilinks-tags',
      category: 'workspace',
      title: 'WikiLink ([[...]]), hashtag (#) e pagine tag',
      subtitle: 'Collega le conoscenze in entrambe le direzioni e filtra per argomento',
      icon: Tag,
      keywords: ['wikilink', 'link', 'collegamenti', 'hashtag', 'tag', 'filtri', 'parole chiave'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Note e pensieri possono essere collegati tra loro in molti modi in MindSift:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Wiki link:</strong> Con <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + L</kbd> o <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/link</code> colleghi un’altra nota o un singolo punto; un clic lo apre. Il link mostra sempre il titolo attuale della nota e continua a funzionare se la rinomini o la sposti, anche con due note dallo stesso nome. Il testo selezionato prima diventa il testo del link. A mano funziona anche <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">[[Nome della nota]]</code>. Se la nota collegata non esiste più, un clic chiede se crearla o rimuovere il link.
            </li>
            <li>
              <strong className="text-main">Hashtag:</strong> digita <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">#progetto</code> o <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">#importante</code> in qualsiasi punto del testo. Gli hashtag vengono evidenziati a colori e indicizzati.
            </li>
            <li>
              <strong className="text-main">Vista «Tag e filtri»:</strong> la panoramica dei tag si trova nelle schede in alto nel Workspace. Mostra tutti gli hashtag in uso, consente di cercare le loro occorrenze in tutti i documenti e include anche note libere sulle pagine dei tag.
            </li>
            <li>
              <strong className="text-main">Hashtag nella barra delle cartelle:</strong> un clic su un hashtag sotto le cartelle filtra l'albero: restano solo le note con quell'hashtag, le loro cartelle si aprono, tutte le altre vengono nascoste. Con più hashtag scelti si vedono le note che li contengono tutti; un secondo clic ne toglie uno, la ✕ rossa accanto a «Hashtag» toglie il filtro. Finché è attivo, la barra sopra il cestino si illumina leggermente di rosso; ricaricando la pagina sparisce.
            </li>
            <li>
              <strong className="text-main">Backlink:</strong> in fondo a ogni nota, la sezione «Collegano a questa nota» mostra quali altre note la collegano con <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">[[titolo]]</code>. Facendo clic su un riferimento si salta direttamente al blocco corrispondente.
            </li>
            <li>
              <strong className="text-main">Cestino:</strong> elimini le tue note con ⋯ → «Elimina nota» o con il pulsante del cestino che appare passando il mouse su una nota nella barra delle cartelle (sul telefono, sulla nota aperta; chiede prima conferma). Le note eliminate (anche dalle cartelle eliminate) finiscono nel «Cestino» in fondo alla barra delle cartelle o nel menu mobile. Lì puoi visualizzarle in sola lettura, ripristinarle o eliminarle definitivamente. Finché una nota è nel cestino, non è visibile nemmeno a chi la condivideva. Trascorso il periodo impostato in Impostazioni account → Conservazione (predefinito 30 giorni) viene eliminata per sempre. Le attività eliminate si trovano nella scheda «Cestino» delle attività, i pensieri scartati nel cestino di Triage.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-zoom-drag',
      category: 'workspace',
      title: 'Zoom isolato, trascinamento e preferiti',
      subtitle: 'Mantieni la concentrazione e ordina liberamente le note',
      icon: Pin,
      keywords: ['altra nota', 'estrai', 'hoisting', 'zoom', 'trascina', 'rilascia', 'cartelle', 'sposta', 'fissa', 'breadcrumb'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Zoom isolato:</strong> fai clic direttamente sul punto elenco (<code className="text-accent">•</code>) di un blocco per isolare e ingrandire solo quel ramo. La navigazione breadcrumb in alto ti permette di tornare indietro passo dopo passo in qualsiasi momento; sullo smartphone l'icona della casa ti riporta all'inizio della nota e il tasto indietro risale di un livello.
            </li>
            <li>
              <strong className="text-main">Spostamento blocchi:</strong> afferra un punto elenco tenendo premuto il pulsante del mouse per trascinarlo in una nuova posizione. Un punto espanso si sposta da solo: i suoi sottopunti restano dove sono e salgono al suo posto. Un punto compresso porta con sé tutti i sottopunti. Prende il livello del punto davanti al quale lo rilasci e ne diventa fratello; la linea con il pallino mostra quel livello prima di rilasciare. Trascinato sotto l'ultimo punto, va in fondo al livello più alto. Spostando il mouse più a destra lo rientri di più, fino a farne l'ultimo sottopunto del punto sopra. Ctrl+Z annulla lo spostamento in un solo passo.
            </li>
            <li>
              <strong className="text-main">In un'altra nota:</strong> trascina il punto elenco su una nota nella barra laterale e l'intero ramo finisce in fondo a quella nota. Se lo rilasci sul + per una nuova nota in cima alla barra laterale, diventa una nuova nota a sé. L'avviso successivo offre «Apri» e «Annulla», anche Ctrl+Z funziona; le attività collegate lo seguono.
            </li>
            <li>
              <strong className="text-main">Estrarre:</strong> il pulsante «Trasforma in nota» a destra del punto chiede la destinazione: Invio crea una nuova nota, digitando ne cerchi una esistente. Al vecchio posto resta un link al punto spostato.
            </li>
            <li>
              <strong className="text-main">Gestione cartelle:</strong> le note nella barra laterale a sinistra possono essere organizzate in sottocartelle tramite trascinamento.
            </li>
            <li>
              <strong className="text-main">Note fissate:</strong> l'icona della puntina mantiene le note più importanti in cima alla barra laterale.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-collab-locks',
      category: 'workspace',
      title: 'Collaborazione in tempo reale, blocchi e conflitti',
      subtitle: 'Lavora insieme ad altri senza sovrascrivere accidentalmente le modifiche',
      icon: Lock,
      keywords: ['collaborazione', 'blocchi', 'lucchetto', 'conflitti', 'live', 'presenza', 'condivisione'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>MindSift supporta la collaborazione sui documenti con protezione integrata contro la perdita di dati:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Blocco dei punti:</strong> quando qualcuno modifica un punto elenco, viene mostrata un'icona a lucchetto con il nome dell'utente. Gli altri non possono sovrascrivere quel punto per il momento.
            </li>
            <li>
              <strong className="text-main">Gestione dei conflitti:</strong> se si verificano modifiche contemporanee o offline, il server non sovrascrive mai i tuoi dati di nascosto. Compare invece, subito sotto il punto originale, un blocco di conflitto evidenziato in giallo con tre pulsanti: <em>«Applica»</em> sostituisce il testo originale (Ctrl+Z lo annulla), <em>«Tieni entrambi»</em> toglie solo il segno e lascia entrambi i punti, <em>«Scarta»</em> elimina la copia. Finché qualcuno modifica il punto originale, «Applica» è grigio e sotto compare chi lo sta usando. Finché non scegli, la copia resta attaccata al suo punto: Invio nel punto originale crea il nuovo punto sotto la copia, e rientro o spostamento la portano con sé.
            </li>
            <li>
              <strong className="text-main">Indicatore di connessione:</strong> accanto al titolo della nota visualizzi sempre la modalità di connessione (es. <em>Live</em>, <em>long polling</em> o <em>Offline</em>).
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-global-todos',
      category: 'workspace',
      title: 'Riepilogo globale dei to-do e collegamenti alle attività',
      subtitle: 'Tutti i to-do aperti di tutte le note raccolti in un unico posto',
      icon: SquareCheckBig,
      keywords: ['rollup', 'todos', 'caselle di controllo', 'attività avanzata', 'globale', 'attività'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            La scheda del workspace <strong className="text-main">«To-dos»</strong> raccoglie automaticamente tutte le caselle non spuntate (<code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">- [ ]</code>) di tutte le tue note.
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Sincronizzazione bidirezionale:</strong> spunta un to-do nell'elenco globale e il punto nella nota originale si aggiornerà in tempo reale.
            </li>
            <li>
              <strong className="text-main">Attività collegate (attività avanzate):</strong> i to-do selezionati nelle note possono anche essere gestiti come attività complete nell'area Attività e Kanban.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-search-cmdk',
      category: 'workspace',
      title: 'Ricerca globale e riquadro dei comandi (Cmd+K)',
      subtitle: 'Ricerca full-text FTS5 in note, blocchi, attività e liste',
      icon: Command,
      keywords: ['ricerca', 'comandi', 'palette', 'cmdk', 'trova', 'fts', 'testo completo', 'tastiera'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Premi <kbd className={kbd}>Cmd + K</kbd> / <kbd className={kbd}>Ctrl + K</kbd> o <kbd className={kbd}>/</kbd> (quando nessun campo di testo è attivo) per aprire la ricerca globale:
          </p>
          <ul className="space-y-1.5 list-disc list-inside">
            <li>
              <strong className="text-main">Ricerca full-text (FTS5):</strong> cerca nei titoli e nei blocchi delle note, nelle attività e negli elementi di liste all'istante, con ordinamento per rilevanza (BM25) e ricerca per prefisso.
            </li>
            <li>
              <strong className="text-main">Sicurezza:</strong> mostra solo i contenuti a cui hai effettivamente accesso (le tue note personali e quelle condivise, liste di attività e liste della spesa).
            </li>
            <li>
              <strong className="text-main">Navigazione da tastiera:</strong> sfoglia con <kbd className={kbd}>↑</kbd> e <kbd className={kbd}>↓</kbd>, apri un risultato con <kbd className={kbd}>Enter</kbd> (le note si aprono esattamente nel blocco trovato).
            </li>
          </ul>
        </div>
      ),
    },

    // TRIAGE & QUICK DUMP
    {
      id: 'triage-capture',
      category: 'triage',
      title: 'Barra di registrazione rapida',
      subtitle: 'Cattura i pensieri in meno di un secondo – da tastiera o a voce',
      icon: Layers,
      keywords: ['data', 'scadenza', 'domani', 'orario', 'cattura', 'registrazione rapida', 'dettatura', 'voce', 'microfono', 'inbox', 'c'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Il Quick Dump assicura che nessun pensiero vada perso. Sul desktop il <strong className="text-main">+</strong> rotondo nella barra a sinistra lo apre come finestra sopra tutto, sul telefono il <strong className="text-main">+</strong> in basso al centro:</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Da tastiera:</strong> premi <kbd className={kbd}>C</kbd> ovunque nell'app (a meno che tu non stia digitando in un campo di testo). <kbd className={kbd}>Invio</kbd> salva e la finestra resta aperta per il pensiero successivo; <kbd className={kbd}>Esc</kbd> o un clic accanto la chiude.
            </li>
            <li>
              <strong className="text-main">Dettatura vocale:</strong> fai clic sull'icona del microfono (<Mic className="w-3.5 h-3.5 inline text-accent" />) per l'inserimento vocale continuo. Ai pensieri registrati a voce viene assegnato automaticamente il tag <code className="text-accent font-mono">#diktat</code>. Su smartphone puoi anche tenere premuto il pulsante rotondo <strong className="text-main">+</strong> nella barra inferiore per parlare subito, e sul desktop il <strong className="text-main">+</strong> rotondo nella barra a sinistra: al rilascio il testo finisce nella posta in arrivo; un tocco o clic breve apre sempre l'inserimento. Se mentre tieni premuto scorri verso l'alto o ti allontani dal pulsante, la registrazione si blocca (come in WhatsApp): continua senza tenere premuto, e un tocco o clic sul pulsante rosso con il simbolo di stop la termina. La piccola <strong className="text-main">×</strong> sul suo angolo scarta la registrazione in corso senza chiedere conferma, sul desktop anche <kbd className={kbd}>Esc</kbd>. Con il tuo server Whisper puoi tenere di nuovo premuto il <strong className="text-main">+</strong> subito, mentre le dettature precedenti vengono ancora riconosciute: vengono salvate nell'ordine in cui le hai dette, e un piccolo numero sul <strong className="text-main">+</strong> mostra quante sono ancora in attesa. Se una non riesce, la registrazione resta fino al ricaricamento della pagina e l'avviso accanto offre <strong className="text-main">Riprova</strong>. Se il server non riesce a trascrivere una registrazione che ha già ricevuto, questa attende sopra il Quick Dump per riprovare, ascoltarla o eliminarla; viene cancellata 30 giorni dopo l'ultimo tentativo, come pure una che attende così a lungo perché il riconoscimento vocale sul server è spento. Una data nella dettatura ("dentista domani alle 14") diventa la scadenza e viene tolta dal testo, come quando scrivi; l'avviso che segue la indica (<em>Scadenza: Domani, 14:00</em>), e <strong className="text-main">Annulla</strong> mantiene il testo come l'hai dettato, senza scadenza. Se una registrazione in corso o non ancora salvata andasse persa, ad esempio ricaricando la pagina, tornando indietro o chiudendo una finestra, MindSift chiede prima conferma.
            </li>
            <li>
              <strong className="text-main">Scelta della destinazione:</strong> i pensieri finiscono nel Quick Dump per impostazione predefinita. Tramite le opzioni puoi indirizzarli subito come <strong className="text-main">attività</strong> (con priorità e scadenza), <strong className="text-main">elemento di lista</strong> (es. nella lista della spesa) o <strong className="text-main">nuova nota</strong>.
            </li>
            <li>
              <strong className="text-main">Data nel testo:</strong> scrivi «Dentista domani alle 14» e il Quick Dump riconosce la data: la frase viene evidenziata nel campo e un chip mostra <em>Domani, 14:00</em>. Al salvataggio viene tolta dal testo e diventa la scadenza; la <strong className="text-main">×</strong> del chip lascia il testo com’è, senza data. Vengono riconosciuti <em>oggi</em>, <em>domani</em>, <em>dopodomani</em>, i giorni della settimana (<em>venerdì</em>, <em>martedì prossimo</em>; il giorno di oggi indica quello della settimana dopo), <em>tra 3 giorni</em>, <em>fra una settimana</em>, <em>24.12.</em>, <em>24/12/2026</em>, <em>24 dicembre</em>, <em>2026-12-24</em> e orari come <em>alle 14</em>, <em>alle ore 14:30</em> o <em>14:30</em>. Un orario da solo vale per oggi se deve ancora arrivare, altrimenti per domani. Una data scelta nel campo data ha la precedenza. Vale per la posta in arrivo e le attività dirette, anche dopo una dettatura, nella lingua dell’app. Se non lo vuoi, disattivalo in <em>Impostazioni account → Lingua → Riconoscere date e quantità durante la digitazione</em>; allora il testo resta com’è, anche con la dettatura, su tutti i tuoi dispositivi.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'triage-deck-decisions',
      category: 'triage',
      title: 'Mazzo di Triage: decidi con un tasto o uno swipe',
      subtitle: 'Svuota la posta in arrivo a tempo di record e mantieni la mente libera',
      icon: Sparkles,
      keywords: ['triage', 'mazzo', 'h', 'l', 't', 'd', 'spazio', 'swipe', 'cestino', 'gesti'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Il mazzo di Triage presenta ogni pensiero raccolto scheda dopo scheda. Puoi decidere in un attimo:</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Tastiera (desktop):</span>
              <ul className="space-y-1 font-mono text-[11px]">
                <li><strong className="text-status-err">H</strong> o <strong>←</strong> : scarta (cestino)</li>
                <li><strong className="text-accent">L</strong> o <strong>→</strong> : crea come attività</li>
                <li><strong className="text-main">T</strong> : con data di scadenza</li>
                <li><strong className="text-main">D</strong> : converti in nota del workspace</li>
                <li><strong className="text-muted">Space</strong> : più tardi (sposta in fondo al mazzo)</li>
              </ul>
            </div>
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Gesti swipe (touch e mobile):</span>
              <ul className="space-y-1 text-xs">
                <li><strong className="text-status-err">Scorri a sinistra:</strong> scarta</li>
                <li><strong className="text-accent">Scorri a destra:</strong> converti in attività</li>
                <li><strong className="text-main">Tieni premuto:</strong> apri il menu delle azioni (data, lista, nota)</li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'triage-webhooks',
      category: 'triage',
      title: 'API: curl, smart home e agenti IA (MCP)',
      subtitle: 'Leggi e modifica attività e liste via curl o Home Assistant, invia pensieri, collega agenti IA come Claude Code.',
      without: { cap: 'publicAddress', title: 'API: curl e agenti IA (MCP)', subtitle: 'Leggi e modifica attività e liste via curl, invia pensieri, collega agenti IA come Claude Code.' },
      icon: Bell,
      keywords: ['webhook', 'api', 'token', 'home assistant', 'siri', 'scorciatoie', 'automazione', 'curl', 'mcp', 'ia', 'agente', 'claude', 'codex'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            MindSift dispone di un'API. In <em className="text-main">Impostazioni account → API</em> crei chiavi personali e decidi con appositi selettori cosa ciascuna può fare: leggere, creare o modificare attività, liste, note e la posta in arrivo. Questi permessi si applicano a entrambi i tipi di accesso allo stesso modo; le note e la lettura/organizzazione della posta in arrivo sono disponibili solo via MCP. Una chiave non ha mai accesso alle impostazioni.
          </p>
          <InDesktop>
            <p>
              <strong className="text-main">Nell'app desktop:</strong> l'API inizialmente è disponibile solo per l'app stessa. In <em className="text-main">Impostazioni account → API</em> attiva «Raggiungibile dai programmi locali»: i programmi su questo computer raggiungono allora MCP e l'API REST su <code className="font-mono">127.0.0.1</code> (porta ed esempi pronti sono mostrati lì). Non è raggiungibile dalla rete, ad es. da Home Assistant su un altro dispositivo, e non c'è collegamento tramite claude.ai o ChatGPT.
            </p>
          </InDesktop>
          <p>
            <strong className="text-main">curl e smart home:</strong> con accesso in lettura, <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">GET /api/v1/tasks?due=today&amp;status=open</code> restituisce tutto ciò che scade oggi, ad es. per un sensore di Home Assistant. Altri filtri: <code className="font-mono">due=overdue</code>, una data, <code className="font-mono">taskListId</code>. Le liste si ottengono tramite <code className="font-mono">GET /api/v1/lists</code>. Con accesso in modifica puoi spuntare elementi via <code className="font-mono">PATCH /api/v1/thoughts/ID</code>. Nelle impostazioni trovi esempi già pronti.
          </p>
          <p>
            <strong className="text-main">Invio dati:</strong> <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">POST /api/v1/webhooks/ingest</code> accetta pensieri da Comandi Rapidi di iOS, Home Assistant o n8n. Il campo <code className="font-mono">"target"</code> specifica la destinazione: <code className="font-mono">triage</code> (predefinita), <code className="font-mono">task</code> (opzionalmente con <code className="font-mono">taskListId</code>) o <code className="font-mono">list_item</code> (con <code className="font-mono">listId</code>).
          </p>
          <p>
            <strong className="text-main">Agenti IA:</strong> tramite MCP (<code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">POST /api/v1/mcp</code>), Claude Code, OpenAI Codex, Claude Desktop, Cursor e i tuoi agenti possono leggere, creare, modificare, spuntare ed eliminare attività, liste e note, oltre a organizzare la posta in arrivo. Nelle impostazioni trovi il comando pronto per ogni agente; un agente vede solo gli strumenti autorizzati dalla chiave. Un agente aggiunge immagini (ad es. una che ha generato o uno screenshot) a una nota come punto a sé: come file o da un indirizzo https che MindSift copia nella nota (JPEG, PNG, GIF, WebP). Nelle note gli agenti aggiungono anche blocchi di codice con il linguaggio e separatori, spostano punti con i loro sottopunti (anche rientro e rientro inverso) e, come /extract, trasformano un punto in una nota a sé con un link al suo posto.
          </p>
          <p>
            <strong className="text-main">Origine:</strong> tutto ciò che una chiave crea o modifica riporta in modo permanente un contrassegno con il suo nome, preceduto dall'icona di un webhook (API) o di un robot (MCP). Passandoci sopra o toccandolo puoi verificare chi lo ha creato e modificato per l'ultima volta, e quando.
          </p>
        </div>
      ),
    },

    // TASKS & KANBAN
    {
      id: 'tasks-kanban',
      category: 'tasks',
      title: 'Vista elenco e bacheca Kanban flessibile',
      subtitle: 'Visualizza le attività e gestiscile con colonne personalizzate',
      icon: Columns2,
      keywords: ['attività', 'kanban', 'bacheca', 'colonne', 'trascina', 'rilascia', 'liste'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Le attività possono essere gestite nella classica <strong className="text-main">vista elenco</strong> o nella{' '}
            <strong className="text-main">bacheca Kanban</strong> interattiva:
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Cambio di vista:</strong> sul desktop il selettore in alto a destra passa tra elenco, Kanban e calendario. Sullo smartphone la piccola etichetta accanto all'elenco di attività mostra la vista; toccala per passare alla successiva (Kanban → calendario → elenco). Aperte, completate e cestino si scelgono nella vista elenco con il selettore in cima all'elenco.
            </li>
            <li>
              <strong className="text-main">Colonne Kanban personalizzate:</strong> nelle impostazioni delle colonne puoi definire stati individuali per ciascuna lista di attività (es. <em>Backlog</em>, <em>In corso</em>, <em>Revisione</em>, <em>Completata</em>) impostando colori e stato di completamento.
            </li>
            <li>
              <strong className="text-main">Trascina e rilascia:</strong> sposta le schede delle attività tra le colonne con semplicità. Spostare una scheda in una colonna di completamento segna automaticamente l'attività come completata.
            </li>
            <li>
              <strong className="text-main">Scrivere subito la data:</strong> nel campo per una nuova attività (sullo smartphone nel pannello dietro il +) «Relazione venerdì alle 9» crea l’attività «Relazione» con scadenza venerdì alle 09:00. Il chip accanto al campo mostra la data riconosciuta, la sua × la scarta; una data scelta nel campo data ha la precedenza. Le forme riconosciute sono descritte sotto <em>Barra di registrazione rapida</em>.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'tasks-details-alarms',
      category: 'tasks',
      title: 'Sottoattività, date di scadenza e notifiche automatiche',
      subtitle: 'Liste di controllo con barra di avanzamento, note in Markdown e notifiche',
      icon: SquareCheckBig,
      keywords: ['sottoattività', 'notifiche', 'avvisi', 'email', 'discord', 'data', 'scadenza', 'fuso orario', 'priorità', 'assegna', 'assegnato', 'calendario', 'abbonamento', 'ical'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Sottoattività:</strong> crea una lista di controllo all'interno di qualsiasi attività con una barra di avanzamento visibile (es. «3 di 5 completate»). La maniglia a sinistra riordina le sottoattività con mouse o tocco, oppure usa i tasti freccia da tastiera.
            </li>
            <li>
              <strong className="text-main">Nuova attività in una colonna Kanban:</strong> «Aggiungi attività» in fondo alla colonna apre subito la finestra dell'attività con colonna e lista già compilate; basta digitare il titolo. Chiudendo la finestra senza titolo, l'attività vuota scompare.
            </li>
            <li>
              <strong className="text-main">Priorità e note:</strong> imposta la priorità (<em className="text-accent">Urgente</em>, <em className="text-main">Importante</em>, <em>Normale</em>) e aggiungi note dettagliate in formato Markdown.
            </li>
            <Only can="sharing">
              <li>
                <strong className="text-main">Assegnazione:</strong> nelle liste condivise puoi assegnare un'attività a una o più persone con accesso (digita il nome, Invio). Gli assegnatari compaiono come piccole immagini del profilo sull'attività; chi perde l'accesso alla lista viene rimosso automaticamente.
              </li>
            </Only>
            <li>
              <strong className="text-main">Attività ricorrenti:</strong> scegli una ripetizione nella finestra dei dettagli (giornaliera, nei giorni feriali dal lunedì al venerdì, settimanale, mensile o annuale). Spuntandola viene creata automaticamente l'attività successiva al ritmo della data precedente; se la spunti in ritardo, le scadenze perse vengono saltate (giornaliera, scadenza sabato, spuntata lunedì: la successiva scade martedì). La riconosci dall'icona 🔁.
            </li>
            <li>
              <strong className="text-main">Data di scadenza con ora:</strong> nella finestra dei dettagli puoi impostare un orario accanto alla data; «✕ Ora» rende nuovamente l'attività valida per l'intera giornata. Mostra ad esempio «Oggi, 14:30», gli elementi scaduti in rosso.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Notifiche automatiche:</strong> all'orario di scadenza (per le attività valide tutto il giorno alle 9:00, meno il tuo tempo di preavviso) MindSift ti avvisa via <strong className="text-main">email</strong>, <strong className="text-main">webhook Discord</strong> o il tuo webhook HTTP. Se sposti la data di scadenza o riapri l'attività, l'avviso scatterà di nuovo. Configurabile nelle impostazioni dell'account. Le notifiche via email vanno al tuo indirizzo di accesso. Un nuovo indirizzo di accesso vale solo dopo che hai cliccato il link nell'e-mail di conferma inviata a quell'indirizzo; fino ad allora resta quello precedente. Tutti gli orari seguono il fuso orario del server, che l'amministratore del server imposta in <em>Amministrazione → Istanza</em>.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Notifiche automatiche:</strong> all'orario di scadenza (le attività di tutto il giorno alle 9:00, meno il tuo preavviso) MindSift ti avvisa tramite <strong className="text-main">notifica di sistema</strong> (un clic apre l'attività), <strong className="text-main">webhook Discord</strong> o un webhook HTTP personalizzato, finché l'app desktop è in esecuzione. Se sposti la scadenza o riapri l'attività, l'avviso scatta di nuovo. Si configura nelle impostazioni dell'account, sotto «Notifiche». Tutti gli orari seguono il fuso orario dell'istanza, impostato in <em>Amministrazione → Istanza</em> (altrimenti quello del sistema).
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Promemoria per attività:</strong> Nella finestra dei dettagli, spunta uno o più orari in «Promemoria», ad es. 2 settimane prima e il giorno della scadenza. Per questa attività sostituiscono il tuo preavviso e valgono per tutti quelli che ricevono il suo allarme di scadenza; «Predefinito» torna al preavviso delle impostazioni. Senza orario, MindSift ricorda giorni interi prima alle 9. Le attività con promemoria propri hanno una piccola 🔔.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Altre notifiche:</strong> Quando qualcuno ti assegna un'attività, una nuova attività arriva in una lista condivisa o lì ne viene completata una, MindSift può avvisarti; ogni evento si attiva o disattiva singolarmente nelle impostazioni, alla voce “Notifiche”. Le attività che <strong className="text-main">segui</strong> segnalano ogni modifica (stato, priorità, scadenza, testo, descrizione, sottoattività, assegnazione …), anche se spuntate in una nota. MindSift non ti avvisa mai di ciò che fai tu. Più eventi arrivano raggruppati in un unico messaggio. La <strong className="text-main">campanella</strong> (desktop: in basso nella barra a sinistra; telefono: accanto alla ricerca) raccoglie tutto degli ultimi 14 giorni, anche senza canali attivi; un clic su una voce apre l'attività o la nota.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Altre notifiche:</strong> La <strong className="text-main">campanella</strong> (in basso nella barra a sinistra) raccoglie le notifiche degli ultimi 14 giorni, ad es. le attività in scadenza; un clic su una voce apre l'attività o la nota. <Only can="watch">Le attività che <strong className="text-main">segui</strong> segnalano anche le tue modifiche se lo attivi nelle impostazioni, sotto «Notifiche».</Only>
              </li>
            </InDesktop>
            <Only can="publicAddress">
              <li>
                <strong className="text-main">Abbonamento al calendario:</strong> In <em className="text-main">Impostazioni account → Abbonamento calendario</em> ottieni un link segreto da aggiungere come abbonamento in Google Calendar, Calendario di Apple, Thunderbird o Outlook. Mostra le tue attività aperte con scadenza e quelle degli elenchi condivisi (in scadenza da 30 giorni fa fino a un anno): quelle di tutto il giorno come eventi di tutto il giorno, quelle con orario come eventi di 30 minuti, quelle ricorrenti con la prossima data. Il calendario le mostra soltanto, le modifiche si fanno in MindSift; le app di calendario aggiornano l’abbonamento solo ogni qualche ora. Chi conosce il link vede le tue attività: «Crea nuovo link» invalida quello vecchio, disattivarlo lo elimina.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Menzioni con @:</strong> Nella descrizione di un'attività, nelle sottoattività e nelle note, <strong className="text-main">@</strong> apre un elenco di persone (frecce, Invio). Chi non ha accesso appare in grigio. La persona menzionata riceve una notifica (Impostazioni → Notifiche, “Sono stato menzionato”), anche da una lista silenziata; salvare di nuovo non ne invia una seconda.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Menu della lista (⋯):</strong> A destra sopra la lista: <strong className="text-main">Silenzia</strong> (solo liste condivise: nessuna notifica da questa lista; assegnazioni, menzioni e attività seguite arrivano comunque), Condividi, Rinomina ed Elimina. Se non tutte le liste entrano nella riga, le altre sono dietro “⋯ n”. In una lista condivisa una nuova attività è assegnata prima a te; l'avviso di scadenza va alle persone assegnate o, se non c'è nessuno, a tutti i membri.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Menu della lista (⋯):</strong> A destra sopra la lista: Rinomina ed Elimina. Se non tutte le liste stanno nella riga, le altre sono dietro «⋯ n».
              </li>
            </Only>
            <li>
              <strong className="text-main">Calendario:</strong> Una terza vista accanto a lista e Kanban: mese o settimana sul desktop, la settimana sul telefono. Le attività senza data sono in “Senza data”; trascinane una su un giorno per darle una data (l'orario resta) o di nuovo in “Senza data” per toglierla, <strong className="text-main">Ctrl + Z</strong> annulla. Le attività ricorrenti mostrano anche le prossime date, in grigio con ↻. A sinistra una colonna passa dal giorno scelto (oggi finché non ne scegli un altro) con le sue attività alle attività senza data. ← → per sfogliare, T torna a oggi. Sul desktop da lunedì a venerdì occupano la larghezza; il fine settimana si raggiunge scorrendo di lato o con “sab – dom ›”. Mese o settimana si sceglie a destra degli hashtag; uno scatto della rotellina fa scorrere via le barre sopra.
            </li>
          </ul>
        </div>
      ),
    },

    // LISTS & SHOPPING
    {
      id: 'lists-shared-shopping',
      category: 'lists',
      title: 'Liste, quantità e categorie hashtag',
      subtitle: 'Liste della spesa, liste bagagli e liste di controllo',
      icon: ShoppingCart,
      keywords: ['liste', 'spesa', 'checklist', 'quantità', 'categorie', 'hashtag', 'tempo reale', 'suggerimenti'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <Only can="sharing">
            <p>Le liste condivise sono ideali per fare la spesa, preparare la valigia o gestire commissioni insieme:</p>
          </Only>
          <Only not="sharing">
            <p>
              Le liste sono ideali per fare la spesa, preparare la valigia o gestire commissioni:
            </p>
          </Only>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Scrivi la quantità insieme all’articolo:</strong> con <code className="text-accent font-mono">2x latte bio</code>, <code className="text-accent font-mono">500g pasta</code>, <code className="text-accent font-mono">3 mele</code> o <code className="text-accent font-mono">pomodori 2 lattine</code> il campo evidenzia la quantità e la inserisce subito nel campo quantità; un piccolo fumetto accanto al campo quantità te la indica. All’aggiunta il nome finisce nella lista senza di essa. Tocca la × nel fumetto o svuota il campo quantità per lasciare il testo com’è; una quantità scritta da te nel campo ha la precedenza. Vengono riconosciuti un numero con x, un numero con un’unità (g, kg, l, ml, pz, confezione, lattina, bottiglia, mazzo …) e un numero all’inizio. Un numero alla fine senza unità fa parte del nome (<code className="text-accent font-mono">iPhone 15</code>, <code className="text-accent font-mono">cola 0,5</code>), come pure uno attaccato a una parola (<code className="text-accent font-mono">7up</code>). Nel campo quantità puoi scrivere anche le unità, ad esempio <code className="text-accent font-mono">500 g</code>. L’interruttore <em>Riconoscere date e quantità durante la digitazione</em> in Impostazioni account → Lingua disattiva anche questo.
            </li>
            <li>
              <strong className="text-main">Categorie tramite hashtag:</strong> aggiungi un hashtag come <code className="text-accent font-mono">#frigo</code> o <code className="text-accent font-mono">#verdure</code>. La lista raggruppa automaticamente gli elementi nelle sezioni corrispondenti.
            </li>
            <li>
              <strong className="text-main">Suggerimenti durante la digitazione:</strong> da due lettere in poi la lista mostra sotto il campo ciò che hai già aggiunto qui, anche elementi spuntati e rimossi da tempo: prima ciò che inizia così, poi ciò che lo contiene, con gli acquisti frequenti e recenti in cima. Ciò che è già aperto nella lista non compare. Tocca un suggerimento, oppure sceglilo con le frecce e Invio, per aggiungerlo con il suo hashtag; Esc chiude i suggerimenti e continuare a scrivere funziona come prima. Mentre scrivi un #hashtag compaiono i suggerimenti degli hashtag. <Only can="sharing">{' '}Le liste condivise hanno una cronologia comune; funziona anche offline e sparisce con la lista.</Only>
            </li>
            <Only can="sharing">
              <li>
                <strong className="text-main">Sincronizzazione in tempo reale e rimozione completati:</strong> gli elementi spuntati si sincronizzano in tempo reale e mostrano chi li ha spuntati. Il pulsante di pulizia rimuove tutti gli elementi spuntati in un colpo solo.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Rimozione completati:</strong> Il pulsante di pulizia rimuove in blocco gli articoli completati.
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
      title: 'Aspetto e temi personalizzati',
      subtitle: 'Scegli un design pronto o carica il tuo tema CSS',
      icon: Sparkles,
      keywords: ['tema', 'design', 'colori', 'css', 'scuro', 'chiaro', 'aspetto'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Cambio tema:</strong> nel menu del profilo (la tua foto profilo, sul desktop in basso nella barra a sinistra) oppure in <em>Impostazioni account → Aspetto e temi</em>.
            </li>
            <li>
              <strong className="text-main">Temi personalizzati:</strong> in <em>Temi personalizzati</em>, «+» crea un tema con i colori del modello; nome e riquadri di colore si modificano direttamente nella riga (si applica subito se il tema è attivo), e l'esportazione lo scarica come file <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">.css</code> da reimportare e condividere. I temi personalizzati sono disponibili su tutti i tuoi dispositivi.
            </li>
          </ul>
        </div>
      ),
    },

    // ACCOUNT: OFFLINE, BACKUPS & PASSWORD
    {
      id: 'account-offline-backups',
      category: 'account',
      title: 'Offline, backup e password',
      subtitle: 'Lavorare senza Internet, ripristinare backup, reimpostare la password',
      without: { cap: 'signIn', title: 'Backup', subtitle: 'Creare backup e ripristinarli' },
      icon: CloudOff,
      keywords: ['offline', 'internet', 'backup', 'obsidian', 'ripristino', 'password', 'dimenticata', 'account', 'due fattori', '2fa', 'authenticator', 'sicurezza', 'passkey', 'impronta', 'sso', 'oidc'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <NotInDesktop>
              <li>
                <strong className="text-main">Backup del server:</strong> se l'amministrazione ha abilitato i backup automatici, trovi i backup giornalieri dei tuoi dati in <em>Impostazioni account → Esportazione e importazione</em>. Puoi scaricarli o ripristinarli, anche per singole aree come liste o attività. Ogni backup contiene inoltre le tue note, attività e liste in Markdown nella cartella <em>Obsidian</em>, leggibili in Obsidian o in qualsiasi editor di testo, anche senza MindSift.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Backup:</strong> in <em>Amministrazione → Dati</em> attivi i backup giornalieri e scegli la cartella in cui vengono salvati. In <em>Impostazioni account → Esportazione e importazione</em> li trovi; puoi scaricarli o ripristinarli, anche solo per singole aree come liste o attività. Ogni backup contiene inoltre, nella cartella <em>Obsidian</em>, note, attività e liste in Markdown, leggibili in Obsidian o in qualsiasi editor di testo, anche senza MindSift. Un backup si può ripristinare anche su un server, se in seguito passi a uno.
              </li>
              <li>
                <strong className="text-main">Riprendere un account da un server:</strong> in <em>Amministrazione → Dati</em> scegli un backup di un server MindSift e uno dei suoi account. Immagini e registrazioni arrivano con esso se scegli la cartella dei dati del server o la sua cartella <em>backups</em> come archivio (.zip, .tar o .tar.gz); una copia del database (.db.gz) da sola porta tutto tranne loro. Arriva solo ciò che appartiene all'account: ciò che è condiviso con esso, i valori nascosti e le impostazioni del server restano fuori.
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Importare Obsidian:</strong> In <em>Impostazioni account → Esportazione e importazione</em>, MindSift accetta un vault in .zip. Le note finiscono in una cartella propria con il nome del vault, le sottocartelle restano, le caselle restano caselle e i tag del frontmatter diventano #hashtag. Immagini e file audio incorporati vengono inclusi, altri allegati come i PDF no.
            </li>
            <li>
              <strong className="text-main">Eliminare i tuoi dati o l’account:</strong> In <em>Impostazioni account → Profilo</em>, «Elimina tutti i miei dati» elimina note, cartelle, attività, pensieri e liste; account e impostazioni restano.
              <Only can="accounts">
                {' '}
                I contenuti condivisi da altri con te vengono mantenuti. «Elimina account» elimina il tuo account con tutti i dati e ti disconnette. L’ultimo account amministratore si può eliminare solo quando un altro account è amministratore.
              </Only>
            </li>
            <Only can="restore">
              <li>
                <strong className="text-main">Ripristinare tutto:</strong> gli admin ripristinano l’intera istanza con immagini e registrazioni in <em>Amministrazione → Dati</em> con <em>Ripristina</em>; prima viene salvato lo stato attuale. Per un trasloco, scarica un backup e caricalo sul nuovo server con <em>Carica backup</em>.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Senza Internet:</strong> installato come app (o nel browser), MindSift si avvia anche offline con l'ultimo stato caricato. Registrare pensieri e spuntare attività e voci di lista continua a funzionare; un avviso in basso mostra quante modifiche sono in attesa, e verranno inviate automaticamente appena torna la connessione.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Dove restano le modifiche offline:</strong> Le note che hai già aperto su questo dispositivo si possono leggere e modificare offline. Ciò che non è ancora stato inviato è salvato solo in questo browser: resiste a chiusura, riavvio e spegnimento, e viene inviato automaticamente al prossimo avvio di MindSift con la connessione. Si perde se ti disconnetti (MindSift chiede prima), cancelli i dati del browser o lavori in una finestra privata. Perciò, dopo aver lavorato offline, torna presto online con lo stesso dispositivo. Se nel frattempo qualcuno ha modificato lo stesso punto, non si perde nulla: la tua versione compare sotto come copia di conflitto.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Password dimenticata:</strong> se l'amministrazione ha configurato l'invio delle email, la schermata di accesso mostra «Password dimenticata?». Ricevi un link valido per un'ora; impostando la nuova password verrai disconnesso su tutti i dispositivi.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Accesso a due fattori:</strong> in <em>Impostazioni account → Sicurezza</em> colleghi un'app di autenticazione (scansiona il codice QR, inserisci il primo codice); da quel momento l'accesso chiede, dopo la password, il codice di sei cifre dell'app. I dieci codici di recupero mostrati una sola volta aiutano quando manca il telefono: ognuno funziona una volta. Con «Considera attendibile questo dispositivo per 30 giorni» un tuo dispositivo non chiede il codice per un mese. «Password dimenticata» non disattiva l'accesso a due fattori.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Passkey:</strong> in <em>Impostazioni account → Sicurezza → Passkey</em> crei una passkey (conferma la password, dalle un nome, impronta digitale, volto o PIN del dispositivo). Da quel momento «Accedi con una passkey» ti fa entrare senza password; alcuni browser la propongono anche direttamente nel campo di accesso. Se accedi con la password, dopo viene chiesta la passkey: una passkey conta come secondo fattore, anche senza app di autenticazione. I codici di recupero compaiono con la prima passkey. Rimuovendo l'ultimo secondo fattore, l'accesso a due fattori si disattiva di nuovo. Le passkey sono disponibili solo se il server ha un indirizzo https fisso (BASE_URL).
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Accesso tramite un provider (SSO):</strong> Se l'amministrazione ha configurato un provider come Authentik, Authelia o Keycloak, la schermata di accesso mostra «Accedi con …». La prima volta viene creato il tuo account, oppure ne viene collegato uno esistente con lo stesso indirizzo verificato; un account con un indirizzo diverso lo colleghi in <em>Impostazioni account → Sicurezza</em>. L'accesso a due fattori spetta allora al provider. Le modifiche delicate come un nuovo indirizzo, una password, le chiavi API o l'eliminazione le confermi accedendo di nuovo lì; dopo hai cinque minuti. Se l'accesso con password è disattivato resta solo questo pulsante, e l'amministrazione ha un accesso di emergenza su <em>/?login=password</em>.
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
      title: 'Organizzazioni, gruppi e condivisioni',
      subtitle: 'Chi può condividere con chi, e condivisione sicura di note, cartelle e liste',
      icon: Users,
      keywords: ['team', 'gruppi', 'organizzazione', 'visibilità', 'privato', 'condividi', 'condivisione', 'permessi', 'editor', 'lettore', 'cartelle', 'pubblico', 'link'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Chi può condividere con chi:</strong> lo decide l'amministratore del server: con tutti, solo con le persone con cui hai almeno un'<em>organizzazione</em> in comune, o con nessuno (modalità «Privato»: nessuna condivisione, nessun gruppo). Nella modalità intermedia, chi non fa parte di nessuna organizzazione non può condividere con nessuno. Puoi appartenere a più organizzazioni; le gestiscono gli amministratori e la gestione utenti. Se la ricerca persone è disattivata, durante la condivisione inserisci l'indirizzo e-mail o il nome utente esatti. Chi lavora con te a qualcosa compare sempre lì con il nome.
            </li>
            <li>
              <strong className="text-main">Fuso orario del server:</strong> l'amministratore del server lo imposta in <em>Amministrazione → Istanza → Fuso orario</em>. Vale subito per tutti: scadenze con orario, notifiche, riepilogo giornaliero e ora dei backup.
            </li>
            <li>
              <strong className="text-main">Qualità delle immagini:</strong> prima del caricamento l'app riduce le immagini a 2048 pixel al massimo. Quanto le comprime lo imposta l'amministratore del server in <em>Amministrazione → Media → Qualità delle immagini</em>: Alta (predefinita), Media o Risparmio. La dimensione resta la stessa a ogni livello, il testo negli screenshot resta leggibile; l'impostazione vale per le nuove immagini.
            </li>
            <li>
              <strong className="text-main">Gruppi:</strong> raggruppa le persone visibili in gruppi (es. famiglia, coinquilini, progetto) e condividi con tutti in una volta sola. Chi crea un gruppo ne è amministratore; solo i membri possono condividere con un gruppo.
            </li>
            <li>
              <strong className="text-main">Solo il proprietario condivide:</strong> gli editor possono modificare i contenuti ma non condividerli ulteriormente. Puoi abbandonare una condivisione ricevuta in qualsiasi momento. Se qualcuno lascia un'organizzazione o un gruppo, le condivisioni consentite solo tramite essi terminano automaticamente.
            </li>
            <li>
              <strong className="text-main">Link pubblico:</strong> nella finestra di condivisione puoi condividere una tua nota in sola lettura tramite link, anche con persone senza account, eventualmente con password. Il link scade sempre (da 1 ora a 14 giorni), si può revocare in qualsiasi momento e non finisce nei motori di ricerca. I visitatori vedono le modifiche in tempo reale, ma né valori nascosti né nomi. Se è disponibile lo decide l'amministratore del server.
            </li>
            <li>
              <strong className="text-main">Ruoli (editor vs. lettore):</strong> quando condividi note, cartelle o liste puoi scegliere tra <em>Editor</em> (accesso completo ai contenuti e alle caselle di controllo) e <em>Sola lettura</em> (sola visualizzazione con aggiornamenti in tempo reale).
            </li>
            <li>
              <strong className="text-main">Struttura delle cartelle personale:</strong> ogni destinatario può inserire documenti e cartelle condivisi nella propria gerarchia di cartelle senza alterare l'organizzazione del proprietario.
            </li>
          </ul>
        </div>
      ),
    },
  ],
  shortcuts: [
    { key: 'Cmd + K / Ctrl + K o /', scope: 'Globale', desc: 'Apri la ricerca globale full-text (tavolozza dei comandi)' },
    { key: 'C', scope: 'Globale', desc: 'Apri il Quick Dump (sul desktop come finestra sopra tutto)' },
    { key: 'Enter', scope: 'Quick Dump', desc: 'Salva il pensiero; la finestra resta aperta per il successivo' },
    { key: 'Esc', scope: 'Quick Dump', desc: 'Cancella l\'inserimento e chiudi la finestra' },
    { key: 'Enter', scope: 'Workspace outliner', desc: 'Crea un nuovo punto (o riduci il rientro se vuoto)' },
    { key: 'Tab', scope: 'Workspace outliner', desc: 'Aumenta il rientro del punto (nidificazione)' },
    { key: 'Shift + Tab', scope: 'Workspace outliner', desc: 'Riduci il rientro del punto verso sinistra' },
    { key: 'Shift + Enter', scope: 'Workspace outliner', desc: 'Interruzione di riga morbida all\'interno del blocco' },
    { key: 'Backspace', scope: 'Workspace outliner', desc: 'Su blocco vuoto: elimina il blocco; all\'inizio: unisci' },
    { key: '↑ / ↓', scope: 'Workspace outliner', desc: 'Passa al blocco precedente o successivo' },
    { key: 'Ctrl + L / Cmd + L', scope: 'Workspace outliner', desc: 'Inserisci un link (nota, punto o link web); il testo selezionato diventa il testo del link' },
    { key: 'Ctrl + Maiusc + ↓', scope: 'Workspace outliner', desc: 'Espandi tutti i punti chiusi della nota, a ogni livello (con lo zoom solo nel ramo)' },
    { key: 'Ctrl + Maiusc + ↑', scope: 'Workspace outliner', desc: 'Comprimi il livello superiore della vista (con lo zoom i punti subito sotto); i punti più profondi restano come sono' },
    { key: 'Ctrl + clic su ▸ / ▾', scope: 'Workspace outliner', desc: 'Espandi o comprimi un punto insieme a tutti i suoi sottopunti' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Workspace outliner', desc: 'Annulla l\'ultima azione nella nota' },
    { key: 'Ctrl + Y / Ctrl + Shift + Z', scope: 'Workspace outliner', desc: 'Ripeti un\'azione annullata' },
    { key: 'Trascina il mouse su più punti', scope: 'Workspace outliner', desc: 'Seleziona testo attraverso più punti; Canc/Backspace lo elimina, digitando lo sostituisce, Ctrl + C copia in Markdown (rientri, to-do, intestazioni), Tab / Maiusc + Tab aumenta o riduce il rientro di tutti i punti selezionati con i loro sottopunti' },
    { key: 'Ctrl + A due volte', scope: 'Workspace outliner', desc: 'La prima volta seleziona il punto, la seconda l\'intera nota; Ctrl + C copia in Markdown, incollando si ricreano gli stessi punti' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Attività', desc: 'Annulla eliminazione, spostamento o completamento' },
    { key: '/', scope: 'Workspace outliner', desc: 'Apri il menu dei comandi slash (/todo, /link, /h1, /code, ...)' },
    { key: '[] o [ ] all\'inizio', scope: 'Workspace outliner', desc: 'Trasforma subito in una casella to-do' },
    { key: '[x] all\'inizio', scope: 'Workspace outliner', desc: 'Trasforma subito in una casella to-do già spuntata' },
    { key: '#, ##, ### all\'inizio', scope: 'Workspace outliner', desc: 'Formatta subito come intestazione H1, H2 o H3' },
    { key: '[[Titolo della nota]]', scope: 'Workspace outliner', desc: 'Incorpora un WikiLink interattivo a una nota' },
    { key: '#nometag', scope: 'Workspace / liste', desc: 'Hashtag inline per collegamenti o categorizzazione' },
    { key: 'V, H, R, O, D, A, P, T, E · G', scope: 'Disegno', desc: 'Scegli lo strumento (seleziona, sposta, rettangolo, ellisse, rombo, freccia, mano libera, testo, gomma) · griglia sì/no' },
    { key: 'H o ←', scope: 'Mazzo di Triage', desc: 'Scarta il pensiero (nel cestino)' },
    { key: 'L o →', scope: 'Mazzo di Triage', desc: 'Trasforma subito il pensiero in attività' },
    { key: 'T', scope: 'Mazzo di Triage', desc: 'Crea attività con data di scadenza' },
    { key: 'D', scope: 'Mazzo di Triage', desc: 'Converti il pensiero in una nota' },
    { key: 'Space', scope: 'Mazzo di Triage', desc: 'Salta scheda («Più tardi» – sposta in fondo al mazzo)' },
    { key: 'Scorri a sinistra', scope: 'Triage (touch/mobile)', desc: 'Scarta il pensiero' },
    { key: 'Scorri a destra', scope: 'Triage (touch/mobile)', desc: 'Converti il pensiero in attività' },
    { key: 'Tieni premuto', scope: 'Triage (touch/mobile)', desc: 'Apri il menu delle azioni (data, lista, nota)' },
  ],
};

export default it;
