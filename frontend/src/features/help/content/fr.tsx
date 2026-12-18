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

// French help: the same cards and shortcut table as the German/English ones
const fr: HelpContent = {
  cards: [
    // WORKSPACE & OUTLINER
    {
      id: 'workspace-architecture',
      category: 'workspace',
      title: 'Outliner hiérarchique & synchronisation hors ligne',
      subtitle: 'Stockage atomique avec synchronisation collaborative en temps réel',
      without: { cap: 'install', title: 'Outliner hiérarchique', subtitle: 'Stockage atomique, en local sur ton ordinateur' },
      icon: FileText,
      keywords: ['titre', 'coller', 'chatgpt', 'claude', 'code', 'workspace', 'outliner', 'base de données', 'sqlite', 'hors ligne', 'indexeddb', 'export', 'markdown', 'sauvegarde'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Dans MindSift, chaque note est un outliner hiérarchique et structuré. Tes notes sont stockées en toute sécurité et versionnées dans la{' '}
            <strong className="text-main">base de données SQLite</strong> et mises en cache dans le navigateur via{' '}
            <strong className="text-main">IndexedDB</strong>.
          </p>
          <ul className="space-y-1 list-disc list-inside">
            <Only can="install">
              <li>
                <strong className="text-main">Entièrement utilisable hors ligne :</strong> tu peux continuer à travailler sans connexion Internet ;
                les modifications se synchronisent automatiquement dès que tu te reconnectes.
              </li>
            </Only>
            <li>
              <strong className="text-main">Titre :</strong> Un titre de note compte au plus 60 caractères, pour tenir sur une ligne et rester un nom de fichier utilisable à l'export. Près de la limite, le champ affiche le décompte.
            </li>
            <li>
              <strong className="text-main">Coller :</strong> Un texte de plusieurs lignes devient des puces séparées. Le code copié depuis des pages de chat comme ChatGPT ou Claude, ou depuis une documentation, devient un bloc de code avec le bon langage.
            </li>
            <li>
              <strong className="text-main">Export Markdown :</strong> grâce à l'icône de téléchargement (<Download className="w-3 h-3 inline text-accent" />) dans l'en-tête de la note, tu peux exporter à tout moment l'état actuel sous forme de fichier Markdown standard (<code className="font-mono text-accent">.md</code>) sur ton ordinateur.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-keyboard',
      category: 'workspace',
      title: 'Utilisation du clavier dans l\'éditeur de notes',
      subtitle: 'Écrire et structurer avec fluidité sans toucher à la souris',
      icon: Keyboard,
      keywords: ['clavier', 'raccourcis', 'entrée', 'tab', 'shift', 'retour arrière', 'outliner', 'indenter', 'désindenter', 'annuler', 'rétablir', 'touches fléchées'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <kbd className={kbd}>Entrée</kbd> : crée immédiatement une nouvelle puce au même niveau. Tout au début d'une puce, Entrée ajoute une ligne vide au-dessus ; la puce descend avec son type et ses enfants. Si la puce est vide et indentée, elle recule d'un niveau vers la gauche. Après une case à cocher vient une nouvelle case (non cochée, sans tâche propre) ; Entrée dans une case vide la transforme en puce normale.
            </li>
            <li>
              <kbd className={kbd}>Tab</kbd> : indente la puce actuelle vers la droite et la subordonne à la puce précédente.
            </li>
            <li>
              <kbd className={kbd}>Maj + Tab</kbd> : désindente la puce vers la gauche.
            </li>
            <li>
              <kbd className={kbd}>Maj + Entrée</kbd> : insère un saut de ligne doux sans créer de nouvelle puce.
            </li>
            <li>
              <kbd className={kbd}>Retour arrière</kbd> : sur un bloc vide, supprime le bloc. Au début d'un bloc avec du texte, le fusionne avec le bloc précédent.
            </li>
            <li>
              <kbd className={kbd}>Touches fléchées ↑ / ↓</kbd> : déplace le curseur vers le bloc précédent ou suivant.
            </li>
            <li>
              <kbd className={kbd}>Ctrl + Z / Cmd + Z</kbd> et <kbd className={kbd}>Ctrl + Y</kbd> : annule ou rétablit les modifications.
            </li>
            <li>
              <strong className="text-main">Sélection sur plusieurs blocs :</strong> glisser la souris sur plusieurs puces sélectionne leur texte au-delà des limites de bloc. Taper remplace la sélection, Suppr ou Retour arrière la supprime proprement, et <kbd className={kbd}>Ctrl + C</kbd> copie la structure en Markdown avec les indentations, les tâches et les titres.
            </li>
            <li>
              <strong className="text-main">Sélectionner toute la note :</strong> appuyer sur <kbd className={kbd}>Ctrl + A</kbd> dans un bloc sélectionne d'abord ce bloc ; appuyer une deuxième fois sur <kbd className={kbd}>Ctrl + A</kbd> sélectionne l'intégralité de la note pour la copier en Markdown.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-slash-and-autoformat',
      category: 'workspace',
      title: 'Commandes slash (/) & formatage automatique',
      subtitle: 'Changer de type de bloc et formater en Markdown pendant la saisie',
      icon: Command,
      keywords: ['slash', 'commandes', 'tâche', 'lien', 'h1', 'h2', 'h3', 'code', 'callout', 'warn', 'fail', 'séparateur', 'image', 'extraire', 'fusionner', 'audio', 'fichier', 'pièce jointe', 'note vocale', 'dictée', 'photo', 'auto-formatage', 'valeur masquée', 'mot de passe'],
      content: (
        <div className="space-y-3 text-muted leading-relaxed">
          <div>
            <p className="mb-1.5">
              Tape <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/</code> dans un bloc pour ouvrir le menu des types de blocs :
            </p>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <ListTodo className="w-3.5 h-3.5 text-accent" />
                <span>/todo (tâche avec case à cocher)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <LinkIcon className="w-3.5 h-3.5 text-accent" />
                <span>/link (lier une note)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Heading1 className="w-3.5 h-3.5 text-accent" />
                <span>/h1, /h2, /h3 (titres)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <Code className="w-3.5 h-3.5 text-accent" />
                <span>/code (bloc de code ; deux fois Entrée à la fin pour en sortir)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">1.</span>
                <span>/number ou « 1. » au début (liste numérotée ; Entrée continue la numérotation, une puce vide la termine)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <TableIcon className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/table ou /tableau (tableau avec ligne d’en-tête)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <KeyRound className="w-3.5 h-3.5 text-accent" />
                <span>/hidden (masquer une valeur, p. ex. un mot de passe)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">💬</span>
                <span>/callout (encadré)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-status-warn font-bold">⚠</span>
                <span>/warn, /fail (avertissement, erreur)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main">
                <span className="text-accent font-bold">—</span>
                <span>/divider, /hr (séparateur)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🖼️</span>
                <span>/image (téléverser, photographier, coller ou lier une image ; uniquement dans une puce vide). Une image copiée ou une capture d’écran se colle aussi directement dans la note avec Ctrl+V (Cmd+V, sur téléphone appui long puis Coller), ou sur ordinateur des fichiers image (depuis le gestionnaire de fichiers, ou une image d’un onglet du navigateur) glissés sur une puce : elle devient une puce image à part en dessous, une puce vide devient elle-même l’image ; glissées à côté des puces ou sur le titre, les images vont à la fin de la note. Fais glisser le coin inférieur droit d’une image pour l’agrandir ou la réduire (les proportions sont conservées, au plus aussi large que la note) ; le bouton en haut à droite la remet à la taille par défaut</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <Shapes className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/canvas (dessin avec formes, flèches, texte et main levée)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📤</span>
                <span>/extract (déplacer la puce avec toutes ses sous-puces vers une note nouvelle ou existante, choisie comme avec le bouton, laissant un [[lien]] à sa place ; le bouton « Rappeler la note » sur le lien annule cela)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🎙️</span>
                <span>/audio (enregistrer une note vocale : le bouton vert démarre, le rouge enregistre ; ou téléverser un fichier audio)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">📎</span>
                <span>/file ou /fichier (joindre un fichier : log, ZIP, PDF … – ou glissez-le simplement dans la note ; un clic le télécharge ; pour un PDF, la vignette montre la première page, un clic dessus l’ouvre en grand pour le feuilleter et zoomer)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <span className="text-accent font-bold">🗣️</span>
                <span>/diktat (parler au lieu de taper : démarre immédiatement, appuyer sur « Arrêter » insère le texte dans la puce)</span>
              </div>
              <div className="p-1.5 bg-panel rounded-sm border border-border flex items-center gap-1.5 text-main col-span-2">
                <LayoutTemplate className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>/modèle ou /template (insérer ici le contenu d’un de vos modèles)</span>
              </div>
            </div>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Valeurs masquées (/hidden, aussi /masquer ou /secret) :</span>
            <p className="text-xs">
              Elles gardent des valeurs comme les mots de passe hors de l'écran et hors des notes partagées ou publiques ; ce n'est pas un gestionnaire de mots de passe. Le texte n'affiche que ••••, et un clic montre la valeur un instant à toute personne qui peut voir la note (jamais par un lien public). Si tu copies la puce dans une autre note, celle-ci reçoit sa propre copie de la valeur.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Surligner :</span>
            <p className="text-xs">
              Sélectionnez du texte dans une puce et tapez <code className="text-accent font-mono">/</code> : le menu pour la sélection s'ouvre et la sélection reste. <code className="text-accent font-mono">/highlight</code> (aussi /surligner) la met en couleur, <code className="text-accent font-mono">/bold</code> (/gras) et <code className="text-accent font-mono">/italic</code> (/italique) la mettent en forme, <code className="text-accent font-mono">/code</code> en fait du code en ligne, <code className="text-accent font-mono">/link</code> le texte d'un lien. Appliquée une seconde fois, la même commande retire la mise en forme ; Échap ferme le menu. Sans sélection, /highlight surligne toute la puce et /code reste le bloc de code. Dans le texte, le surlignage s'écrit <code className="text-accent font-mono">==texte==</code>, comme dans Obsidian.
            </p>
            <p className="text-xs mt-1">
              Dans les blocs de code et dans l'aperçu des fichiers joints, un double-clic (double appui sur mobile) sur un numéro de ligne marque toute la ligne, avec Maj une plage ; un autre double-clic retire la marque. Tous ceux qui voient la note voient les marques. Un aperçu replié commence à la première ligne marquée. Déplié, « Charger les lignes précédentes » et « Charger les lignes suivantes » affichent le reste du fichier, où l’on peut aussi marquer des lignes. « Retirer les marques » dans les actions de la puce les retire toutes. Faites glisser le bord inférieur pour agrandir ou réduire le code et l'aperçu ; un double-clic à cet endroit rétablit la hauteur automatique.
            </p>
          </div>
          <div className="pt-2 border-t border-border">
            <span className="font-semibold text-main block mb-1">Formatage instantané pendant la saisie :</span>
            <ul className="space-y-1 text-xs">
              <li><code className="text-accent font-mono">[] </code> ou <code className="text-accent font-mono">[ ] </code> au début d'une ligne la transforme immédiatement en case à cocher.</li>
              <li><code className="text-accent font-mono">[x] </code> la transforme en case cochée.</li>
              <li><code className="text-accent font-mono"># </code>, <code className="text-accent font-mono">## </code> ou <code className="text-accent font-mono">### </code> au début d'une ligne formate immédiatement le bloc en titre.</li>
            </ul>
          </div>
        </div>
      ),
    },
    // WORKSPACE: DRAWINGS
    {
      id: 'workspace-drawings',
      category: 'workspace',
      title: 'Dessins (/canvas)',
      subtitle: 'Croquis, organigrammes et cartes mentales directement dans la note',
      icon: Shapes,
      keywords: ['dessin', 'canvas', 'croquis', 'diagramme', 'organigramme', 'carte mentale', 'diagramme de séquence', 'diagramme d’états', 'flèche', 'formes', 'main levée', 'grille', 'mermaid', 'en direct', 'dessiner à plusieurs'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">En créer un :</strong> Tape <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/canvas</kbd> (ou <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/draw</kbd>, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/sketch</kbd>) dans une puce vide ; l’éditeur s’ouvre en plein écran. Échap ou « Terminé » enregistre et ferme.
            </li>
            <li>
              <strong className="text-main">Outils :</strong> Sélection <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">V</kbd>, déplacer la vue <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">H</kbd> (ou maintenir la barre d’espace), rectangle <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">R</kbd>, ellipse <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">O</kbd>, losange <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">D</kbd>, flèche <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">A</kbd>, main levée <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">P</kbd>, texte <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">T</kbd>, gomme <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">E</kbd>. Avec Maj, rectangles et ellipses deviennent carrés et cercles ; <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">G</kbd> active ou désactive la grille magnétique. Couleur du trait, remplissage, épaisseur et pointillés se règlent sur la forme sélectionnée.
            </li>
            <li>
              <strong className="text-main">Texte et flèches :</strong> Double-clic (ou Entrée) sur une forme pour y écrire, double-clic sur une flèche pour lui donner une étiquette comme « oui » ou « non ». Les flèches s’accrochent aux formes et les suivent quand elles bougent ; elles sont droites, courbes ou à angles droits. Pour les flèches à angles droits, tu choisis où elles s’accrochent en tirant l’extrémité sur un côté de la forme (au milieu, elle s’aimante) ; chaque segment a une poignée pour le déplacer, un double-clic sur une poignée pleine supprime le segment. Une flèche accrochée ne se détache que par son extrémité.
            </li>
            <li>
              <strong className="text-main">Modifier :</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Z</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + Y</kbd> annulent et rétablissent, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + D</kbd> duplique, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + C</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + V</kbd> copient et collent, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Suppr</kbd> supprime, les flèches du clavier déplacent la sélection.
            </li>
            <li>
              <strong className="text-main">Dans la note :</strong> Le dessin occupe la largeur de la note. Clique dedans, puis faire glisser déplace la vue, Ctrl + molette ou deux doigts zooment ; la molette seule fait toujours défiler la page. Un autre clic y met fin, une vue non enregistrée revient en douceur. Tire le bord inférieur pour changer la hauteur. « Enregistrer la vue » fixe cadrage, zoom et hauteur pour tout le monde, Le bouton de taille passe de la taille recommandée à « tout en grand » (dessins hauts) ou à la hauteur recommandée à déplacer sur le côté (dessins larges). Double-clic ou « Modifier » ouvre l’éditeur ; il démarre avec la main (seule la vue bouge), choisis un autre outil pour modifier. Le bouton aux flèches à côté de « Terminé » quitte sans enregistrer et demande d’abord s’il y a des modifications.
            </li>
            <Only can={['sharing', 'liveDrawing']}>
              <li>
                <strong className="text-main">Dessiner à plusieurs :</strong> Qui ouvre un dessin dessine seul ; les autres voient le point verrouillé (« … modifie ») et peuvent seulement regarder le dessin. Dans les notes partagées, « Dessiner ensemble » en haut de l’éditeur lance un dessin en direct avec l’état actuel (sur téléphone, l’icône de personnes) ; qui le lance en est l’hôte, et la note affiche « Dessin en direct : … ». Qui l’ouvre ensuite choisit « Dessiner aussi » ou « Regarder » et voit les formes, les pointeurs et les sélections des autres dans leur couleur, avec tous les participants en haut de l’éditeur. L’hôte enregistre avec « Terminé » pour tous ; les autres ont « Quitter ». Fermer sans enregistrer pendant que d’autres dessinent ne fait que quitter le dessin, même pour l’hôte : celui qui est là depuis le plus longtemps prend le relais. Seul le dernier à partir abandonne (avec une question s’il y a des modifications) et peut le récupérer quelques secondes avec « Annuler ». Annuler ne reprend que tes propres modifications. Dessiner ensemble demande une connexion WebSocket ; sans elle (certains proxys d’entreprise), tu peux regarder en direct.
              </li>
            </Only>
            <li>
              <strong className="text-main">Hors ligne et brouillons :</strong> Ce que tu dessines hors ligne est enregistré dès le retour de la connexion ; un brouillon non enregistré est proposé à la restauration à la prochaine ouverture. Si tout le monde quitte un dessin en direct sans « Terminé », le serveur garde son état environ 10 minutes ; qui choisit de nouveau « Dessiner ensemble » dans ce délai reprend là où il en était.
            </li>
            <li>
              <strong className="text-main">Partout :</strong> La recherche trouve les mots des dessins, copier-coller conserve le dessin et l’export Markdown le contient en image SVG (l’import en refait un dessin). Les agents IA (MCP) lisent une description du dessin et peuvent eux-mêmes créer des dessins à partir de Mermaid : organigrammes, cartes mentales, diagrammes de séquence et d’états, et graphes Git.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TABLES
    {
      id: 'workspace-tables',
      category: 'workspace',
      title: 'Tableaux (/table)',
      subtitle: 'Lignes et colonnes directement dans la note',
      icon: TableIcon,
      keywords: ['tableau', 'table', 'lignes', 'colonnes', 'en-tête', 'traits', 'cadre', 'aligner', 'centrer', 'markdown'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">En créer un :</strong> Tape <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/table</kbd> (ou <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/tableau</kbd>) dans une puce : un tableau de 2 colonnes et 2 lignes apparaît, le texte déjà présent dans la puce va dans la première cellule. La première ligne est l’en-tête (en gras).
            </li>
            <li>
              <strong className="text-main">Saisir :</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Entrée</kbd> passe à la ligne du dessous tant qu'elle est vide, sinon ajoute une ligne sous la ligne actuelle, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Tab</kbd> / <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Maj + Tab</kbd> passent d’une cellule à l’autre (Tab dans la dernière cellule ajoute une ligne), les flèches changent de ligne et quittent le tableau en haut et en bas. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Retour arrière</kbd> dans une ligne vide la supprime, dans un tableau entièrement vide le tableau. <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Enter</kbd> dans une dernière ligne vide la supprime et ajoute une nouvelle puce sous le tableau. Gras, italique, liens et #hashtags fonctionnent comme dans le texte.
            </li>
            <li>
              <strong className="text-main">Colonnes :</strong> Le <strong className="text-main">+</strong> à droite du tableau ajoute une colonne (sur ordinateur, il apparaît quand la souris survole le tableau). En dessous, les trois points ouvrent le menu : aligner la colonne du curseur à gauche, au centre ou à droite (conservé dans le tableau Markdown), insérer une colonne à gauche ou à droite, supprimer la ligne ou la colonne du curseur, augmenter ou réduire le retrait de la puce.
            </li>
            <li>
              <strong className="text-main">Traits :</strong> Dans le même menu : <em>Standard</em> n’affiche que les traits intérieurs, estompés vers le bord, sans cadre ; <em>Cadre complet</em> tous les traits avec un cadre extérieur (coins selon le thème) ; <em>En-tête et colonnes</em> seulement le trait sous l’en-tête et les traits de colonne.
            </li>
            <li>
              <strong className="text-main">Téléphone :</strong> Les tableaux larges défilent sur le côté, la page ne bouge pas. Les cellules, le + et les trois points sont assez grands pour être touchés.
            </li>
            <li>
              <strong className="text-main">Partout :</strong> La copie, le collage, l’export Markdown et les agents IA (MCP) voient le tableau comme un tableau Markdown ; les tableaux Markdown collés et ceux des tableurs redeviennent un tableau.
            </li>
          </ul>
        </div>
      ),
    },
    // WORKSPACE: TEMPLATES
    {
      id: 'workspace-templates',
      category: 'workspace',
      title: 'Modèles (/modèle)',
      subtitle: 'Démarrer des notes récurrentes à partir d’un modèle',
      icon: LayoutTemplate,
      keywords: ['modèle', 'modèles', 'modele', 'template', 'vorlage', 'réunion', 'planning', 'espace réservé', 'date'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Créer un modèle :</strong> Toute note peut être un modèle. Rédigez-la comme d’habitude et choisissez « Utiliser comme modèle » dans le menu ⋯ de la note (« Ne plus utiliser comme modèle » l’annule). Vous décidez où elle se trouve ; un dossier « Modèles » les regroupe. Une petite marque dans l’arborescence et à côté du titre indique qu’il s’agit d’un modèle.
            </li>
            <li>
              <strong className="text-main">Insérer :</strong> Tapez <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/modèle</kbd> (ou <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">/template</kbd>) dans une puce et choisissez le modèle ; la recherche aide quand il y en a beaucoup. Son contenu arrive comme des puces collées : une puce vide devient la première puce du modèle, sinon le modèle suit sous la puce, à son niveau. Titres, code, tableaux, dessins, images et valeurs masquées sont repris ; les cases à cocher commencent non cochées et ne sont liées à aucune tâche. Les cases du modèle lui-même ne comptent pas comme to-dos ouverts.
            </li>
            <li>
              <strong className="text-main">Nouvelle note :</strong> Si vous avez des modèles, « Nouvelle note » demande le nom, l’emoji et le modèle ; la nouvelle note commence avec le contenu du modèle. Sans modèle, la note est créée immédiatement sur ordinateur, comme avant.
            </li>
            <li>
              <strong className="text-main">Espaces réservés :</strong> <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{date}}'}</kbd> (ou <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{datum}}'}</kbd>) devient la date du jour à l’insertion, <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{title}}'}</kbd> (ou <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">{'{{titel}}'}</kbd>) le titre de la note. Dans les blocs de code et les dessins, ils restent tels quels.
            </li>
            <li>
              <strong className="text-main">Personnel :</strong> Les modèles sont votre propre choix : vous pouvez utiliser comme modèle toute note que vous pouvez lire, même une note partagée avec vous. Les autres ne voient pas votre choix, et une note partagée n’est pas un modèle pour eux simplement parce que vous l’utilisez ainsi.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-wikilinks-tags',
      category: 'workspace',
      title: 'WikiLinks ([[...]]), hashtags (#) & pages de tags',
      subtitle: 'Relier les connaissances de manière bidirectionnelle et filtrer par thème',
      icon: Tag,
      keywords: ['wikilinks', 'liens', 'maillage', 'hashtags', 'tags', 'filtre', 'mots-clés'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Dans MindSift, notes et pensées peuvent être reliées de nombreuses façons :</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Liens wiki :</strong> Avec <kbd className="px-1.5 py-0.5 bg-panel border border-border rounded-sm font-mono text-[11px] text-accent">Ctrl + L</kbd> ou <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">/link</code>, tu relies une autre note ou une seule puce ; un clic l’ouvre. Le lien affiche toujours le titre actuel de la note et fonctionne encore si tu la renommes ou la déplaces, même avec deux notes du même nom. Le texte sélectionné avant devient le texte du lien. À la main, <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">[[Nom de la note]]</code> marche aussi. Si la note liée n’existe plus, un clic demande s’il faut la créer ou supprimer le lien.
            </li>
            <li>
              <strong className="text-main">Hashtags :</strong> tape <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">#tag</code> directement dans le texte. Les hashtags regroupent automatiquement les thèmes dans la vue d'ensemble des tags.
            </li>
            <li>
              <strong className="text-main">Vue d'ensemble des tags :</strong> l'onglet « Hashtags » en haut de l'espace de travail, ou un clic sur un hashtag dans le texte d'une note, affiche toutes les puces et notes contenant ce tag sous forme de tuiles filtrables.
            </li>
            <li>
              <strong className="text-main">Hashtags dans la barre des dossiers :</strong> un clic sur un hashtag sous les dossiers filtre l'arborescence : seules les notes avec ce hashtag restent, leurs dossiers s'ouvrent, tous les autres sont masqués. Avec plusieurs hashtags choisis, tu vois les notes qui les contiennent tous ; un second clic en retire un, la ✕ rouge à côté de « Hashtags » retire le filtre. Tant qu'il est actif, la barre au-dessus de la corbeille luit légèrement en rouge ; un rechargement le supprime.
            </li>
            <li>
              <strong className="text-main">Rétroliens (Backlinks) :</strong> en bas de chaque note, une section affiche toutes les autres notes qui font référence à la note actuelle.
            </li>
            <li>
              <strong className="text-main">Corbeille :</strong> tu supprimes tes propres notes avec ⋯ → « Supprimer la note » ou avec le bouton corbeille qui apparaît au survol d'une note dans la barre des dossiers (sur téléphone, sur la note ouverte ; une confirmation est demandée). Les notes supprimées (y compris celles de dossiers supprimés) arrivent dans la « Corbeille » en bas de la barre des dossiers ou dans le menu mobile. Tu peux les y consulter en lecture seule, les restaurer ou les supprimer définitivement. Tant qu'une note est dans la corbeille, les personnes avec qui elle était partagée ne la voient pas non plus. Passé le délai défini dans Paramètres du compte → Rétention (30 jours par défaut), elle est supprimée définitivement. Les tâches supprimées se trouvent dans l'onglet « Corbeille » des tâches, les pensées jetées dans la corbeille de triage.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-zoom-drag',
      category: 'workspace',
      title: 'Zoom hoisting, glisser-déposer et favoris',
      subtitle: 'Garder le focus et organiser les notes en toute liberté',
      icon: Pin,
      keywords: ['autre note', 'extraire', 'hoisting', 'zoom', 'glisser', 'déposer', 'dossiers', 'déplacer', 'épingler', 'fil d ariane'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Zoom hoisting :</strong> clique directement sur la puce (<code className="text-accent">•</code>) d'un bloc pour zoomer sur cette branche uniquement. Le fil d'Ariane en haut te permet de revenir en arrière étape par étape à tout moment ; sur le téléphone, l'icône de la maison te ramène au début de la note et le bouton retour remonte d'un niveau.
            </li>
            <li>
              <strong className="text-main">Déplacer des blocs :</strong> saisis une puce en maintenant le bouton de la souris enfoncé pour la déplacer vers un nouvel emplacement. Une puce dépliée se déplace seule : ses sous-puces restent en place et remontent à sa place. Une puce repliée emmène toutes ses sous-puces. Elle prend le niveau de la puce devant laquelle tu la déposes et devient sa sœur ; la ligne avec le point montre ce niveau avant que tu relâches. Glissée sous la dernière puce, elle va à la fin, au niveau supérieur. Déplace la souris vers la droite pour la placer plus en retrait, jusqu’à devenir la dernière sous-puce de la puce au-dessus. Ctrl+Z annule le déplacement en une seule étape.
            </li>
            <li>
              <strong className="text-main">Vers une autre note :</strong> fais glisser la puce sur une note de la barre latérale et toute la branche passe à la fin de cette note. Déposée sur le + de nouvelle note en haut de la barre latérale, elle devient une nouvelle note à part entière. Le message qui suit propose « Ouvrir » et « Annuler », Ctrl+Z fonctionne aussi ; les tâches liées suivent.
            </li>
            <li>
              <strong className="text-main">Extraire :</strong> le bouton « Transformer en note » à droite de la puce demande la destination : Entrée crée une nouvelle note, en tapant tu cherches une note existante. Un lien vers la puce déplacée reste à l’ancien endroit.
            </li>
            <li>
              <strong className="text-main">Dossiers et arborescence :</strong> dans la barre latérale, organise tes notes dans des dossiers et sous-dossiers par glisser-déposer.
            </li>
            <li>
              <strong className="text-main">Épingler des notes :</strong> épingle tes notes les plus importantes en haut de la barre latérale avec l'icône d'épingle pour y accéder instantanément.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-collab-locks',
      category: 'workspace',
      title: 'Collaboration en temps réel, verrous & conflits',
      subtitle: 'Travailler ensemble sans risque d\'écrasement accidentel',
      icon: Lock,
      keywords: ['collaboration', 'verrous', 'conflits', 'en direct', 'présence', 'partage'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>MindSift prend en charge le travail collaboratif sur les documents avec une protection intégrée contre la perte de données :</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Verrous de bloc :</strong> pendant que quelqu'un modifie une puce, une icône de cadenas apparaît avec le nom de l'utilisateur. Les autres utilisateurs ne peuvent pas modifier cette puce à ce moment-là.
            </li>
            <li>
              <strong className="text-main">Copies de conflit :</strong> si des modifications surviennent simultanément ou hors ligne, le serveur n'écrase jamais silencieusement tes données : une copie surlignée en jaune apparaît juste sous la puce d'origine, avec trois boutons : <em>« Utiliser »</em> remplace le texte d'origine (Ctrl+Z l'annule), <em>« Garder les deux »</em> retire seulement le marquage et laisse les deux puces, <em>« Ignorer »</em> supprime la copie. Tant que quelqu'un modifie la puce d'origine, « Utiliser » est grisé et une ligne indique qui la tient. Tant que tu n'as pas choisi, la copie reste collée à sa puce : Entrée dans la puce d'origine ajoute la nouvelle puce sous la copie, et l'indentation ou le déplacement l'emmène avec elle.
            </li>
            <li>
              <strong className="text-main">Indicateur de présence :</strong> en haut à droite de la note, tu vois qui est actuellement en train de consulter ou modifier le document.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-global-todos',
      category: 'workspace',
      title: 'Rollup global des tâches & liens de tâches',
      subtitle: 'Toutes les tâches ouvertes de l\'ensemble des notes réunies en un seul endroit',
      icon: SquareCheckBig,
      keywords: ['rollup', 'todos', 'cases à cocher', 'tâche étendue', 'global', 'tâches'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            L'onglet de l'espace de travail <strong className="text-main">« Tâches »</strong> rassemble automatiquement toutes les cases à cocher non cochées (<code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">- [ ]</code>) de toutes tes notes.
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Synchronisation bidirectionnelle :</strong> coche une tâche dans la liste globale et le bloc correspondant dans la note d'origine est mis à jour en temps réel.
            </li>
            <li>
              <strong className="text-main">Tâche étendue :</strong> via le menu contextuel d'une puce ou la commande slash <code className="text-accent font-mono">/todo</code>, transforme une simple ligne de note en une tâche complète avec date d'échéance, priorité et assignation.
            </li>
            <li>
              <strong className="text-main">Accès direct :</strong> clique sur le titre de la note à côté d'une tâche dans le rollup pour ouvrir directement la note à l'emplacement exact de la tâche.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'workspace-search-cmdk',
      category: 'workspace',
      title: 'Recherche globale & palette de commandes (Cmd+K)',
      subtitle: 'Recherche plein texte FTS5 dans les notes, blocs, tâches et listes',
      icon: Command,
      keywords: ['recherche', 'commande', 'palette', 'cmdk', 'trouver', 'fts', 'plein texte', 'clavier'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Appuie sur <kbd className={kbd}>Cmd + K</kbd> / <kbd className={kbd}>Ctrl + K</kbd> ou <kbd className={kbd}>/</kbd> (lorsqu'aucun champ de texte n'est actif) pour ouvrir la recherche globale :
          </p>
          <ul className="space-y-1.5 list-disc list-inside">
            <li>
              <strong className="text-main">Recherche plein texte (FTS5) :</strong> recherche instantanément dans les titres de notes et les blocs, les tâches et les éléments de listes, avec classement par pertinence (BM25) et recherche par préfixe.
            </li>
            <li>
              <strong className="text-main">Filtres rapides :</strong> filtre par statut (ouvert / terminé), priorité, date d'échéance ou dossier pour cibler exactement ce que tu cherches.
            </li>
            <li>
              <strong className="text-main">Navigation au clavier :</strong> utilise les touches <kbd className={kbd}>↑</kbd> et <kbd className={kbd}>↓</kbd> pour naviguer dans les résultats et appuie sur <kbd className={kbd}>Entrée</kbd> pour ouvrir directement l'élément sélectionné.
            </li>
          </ul>
        </div>
      ),
    },

    // TRIAGE & QUICK CAPTURE
    {
      id: 'triage-capture',
      category: 'triage',
      title: 'Barre de saisie instantanée (Instant Capture Bar)',
      subtitle: 'Capturer des pensées en moins d\'une seconde – au clavier ou à la voix',
      icon: Layers,
      keywords: ['date', 'échéance', 'demain', 'heure', 'capture', 'saisie rapide', 'dictée', 'voix', 'microphone', 'boîte de réception', 'c'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Le Quick Dump garantit qu'aucune idée fugace ne se perde. Sur ordinateur, le <strong className="text-main">+</strong> rond dans la barre de gauche l'ouvre en fenêtre par-dessus tout ; sur mobile, le <strong className="text-main">+</strong> en bas au centre :</p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Au clavier :</strong> appuie sur <kbd className={kbd}>C</kbd> n'importe où dans l'application (sauf si tu écris dans un champ de texte). <kbd className={kbd}>Entrée</kbd> enregistre et la fenêtre reste ouverte pour l'idée suivante ; <kbd className={kbd}>Échap</kbd> ou un clic à côté la ferme.
            </li>
            <li>
              <strong className="text-main">Dictée vocale :</strong> clique sur l'icône de micro (<Mic className="w-3.5 h-3.5 inline text-accent" />) ou maintiens appuyé le bouton d'action flottant (+) sur mobile pour dicter ta pensée. La reconnaissance vocale la transcrit en temps réel. Sur ordinateur, le <strong className="text-main">+</strong> rond de la barre de gauche fonctionne de la même façon : maintiens-le appuyé pour dicter, relâche pour enregistrer dans la boîte de réception ; un appui ou un clic court ouvre toujours la saisie. Si tu glisses vers le haut ou t'éloignes du bouton en le maintenant, l'enregistrement se verrouille (comme dans WhatsApp) : il continue sans maintenir, et un appui ou un clic sur le bouton rouge avec le symbole stop l'arrête. La petite <strong className="text-main">×</strong> sur son coin supprime l'enregistrement en cours sans confirmation, sur ordinateur aussi <kbd className={kbd}>Échap</kbd>. Avec ton propre serveur Whisper, tu peux maintenir de nouveau le <strong className="text-main">+</strong> tout de suite pendant que les dictées précédentes sont encore reconnues : elles sont enregistrées dans l'ordre où tu les as dites, et un petit nombre sur le <strong className="text-main">+</strong> indique combien attendent encore. Si l'une échoue, l'enregistrement est conservé jusqu'au rechargement de la page et le message à côté propose <strong className="text-main">Réessayer</strong>. Si le serveur n'arrive pas à transcrire un enregistrement qu'il a déjà reçu, celui-ci attend au-dessus du Quick Dump pour réessayer, l'écouter ou le supprimer ; il est effacé 30 jours après la dernière tentative, tout comme celui qui attend aussi longtemps parce que la reconnaissance vocale du serveur est désactivée. Une date dans la dictée (« dentiste demain à 14 h ») devient l'échéance et disparaît du texte, comme à la saisie ; le message qui suit l'indique (<em>Échéance : Demain, 14:00</em>), et <strong className="text-main">Annuler</strong> garde le texte tel que tu l'as dicté, sans échéance. Si un enregistrement en cours ou pas encore sauvegardé risque d’être perdu, par exemple en rechargeant la page, en revenant en arrière ou en fermant une fenêtre, MindSift demande d’abord.
            </li>
            <li>
              <strong className="text-main">Destination personnalisée :</strong> par défaut, les pensées arrivent dans le Quick Dump (pour triage ultérieur), mais tu peux aussi les envoyer directement comme tâche, note ou élément de liste en un clic.
            </li>
            <li>
              <strong className="text-main">Date dans le texte :</strong> écris « Dentiste demain 14h » et le Quick Dump reconnaît la date : l’expression est surlignée dans le champ et une pastille affiche <em>Demain, 14:00</em>. À l’enregistrement, elle est retirée du texte et devient l’échéance ; le <strong className="text-main">×</strong> de la pastille garde le texte tel quel, sans date. Sont reconnus <em>aujourd’hui</em>, <em>demain</em>, <em>après-demain</em>, les jours de la semaine (<em>vendredi</em>, <em>mardi prochain</em> ; le jour même désigne celui de la semaine suivante), <em>dans 3 jours</em>, <em>dans une semaine</em>, <em>24.12.</em>, <em>24/12/2026</em>, <em>24 décembre</em>, <em>2026-12-24</em> et les heures comme <em>14h</em>, <em>14h30</em> ou <em>14:30</em>. Une heure seule vaut pour aujourd’hui si elle est encore à venir, sinon pour demain. Une date choisie dans le champ de date est prioritaire. Cela vaut pour la boîte de réception et les tâches directes, aussi après une dictée, dans la langue de l’application. Si tu n’en veux pas, désactive-le sous <em>Paramètres du compte → Langue → Reconnaître dates et quantités à la saisie</em> ; le texte reste alors tel quel, dictée comprise, sur tous tes appareils.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'triage-deck-decisions',
      category: 'triage',
      title: 'Deck de triage : décider avec 1 touche ou un geste tactile',
      subtitle: 'Traiter la boîte de réception à vitesse grand V et garder l\'esprit serein',
      icon: Sparkles,
      keywords: ['triage', 'deck', 'h', 'l', 't', 'd', 'espace', 'balayer', 'corbeille', 'gestes'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>Le deck de triage présente chaque pensée collectée carte par carte. Tu tranches en une fraction de seconde :</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Clavier (ordinateur) :</span>
              <ul className="space-y-1 font-mono text-[11px]">
                <li><strong className="text-status-err">H</strong> ou <strong>←</strong> : jeter (corbeille)</li>
                <li><strong className="text-status-ok">L</strong> ou <strong>→</strong> : transformer en tâche</li>
                <li><strong className="text-accent">T</strong> : planifier comme tâche avec date</li>
                <li><strong className="text-accent">D</strong> : transformer en note de Workspace</li>
                <li><strong className="text-muted">Espace</strong> : décider plus tard (fin de pile)</li>
              </ul>
            </div>
            <div className="p-2.5 bg-panel border border-border rounded-sm">
              <span className="font-semibold text-main block mb-1">Mobile &amp; tactile :</span>
              <ul className="space-y-1 text-[11px]">
                <li>👉 <strong>Balayer vers la droite :</strong> tâche</li>
                <li>👈 <strong>Balayer vers la gauche :</strong> jeter</li>
                <li>👆 <strong>Appui long :</strong> menu d'options</li>
                <li>👆 <strong>Appuyer dans la file :</strong> faire passer devant</li>
              </ul>
            </div>
          </div>
        </div>
      ),
    },
    {
      id: 'triage-webhooks',
      category: 'triage',
      title: 'API : curl, domotique & agents IA (MCP)',
      subtitle: 'Lire et modifier tâches et listes via curl ou Home Assistant, injecter des pensées, connecter des agents IA comme Claude Code.',
      without: { cap: 'publicAddress', title: 'API : curl & agents IA (MCP)', subtitle: 'Lire et modifier tâches et listes via curl, injecter des pensées, connecter des agents IA comme Claude Code.' },
      icon: Bell,
      keywords: ['webhooks', 'api', 'jeton', 'home assistant', 'siri', 'raccourcis', 'automatisation', 'curl', 'mcp', 'ia', 'agent', 'claude', 'codex'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            MindSift dispose d'une API. Dans <em className="text-main">Paramètres du compte → API</em>, crée des clés personnelles et définis précisément par interrupteur ce que chacune peut faire : lire, créer ou modifier tâches, listes, notes et boîte de réception. Ces autorisations s'appliquent aux deux modes d'accès ; les notes ainsi que la lecture et le tri de la boîte de réception ne sont accessibles que via MCP. Une clé n'accède jamais aux paramètres.
          </p>
          <InDesktop>
            <p>
              <strong className="text-main">Dans l'application de bureau :</strong> l'API n'est d'abord disponible que pour l'application elle-même. Dans <em className="text-main">Paramètres du compte → API</em>, active « Accessible aux programmes locaux » : les programmes de cet ordinateur atteignent alors MCP et l'API REST sur <code className="font-mono">127.0.0.1</code> (le port et des exemples prêts à l'emploi y figurent). Elle n'est pas joignable depuis le réseau, par ex. par Home Assistant sur un autre appareil, et il n'y a pas de connexion via claude.ai ou ChatGPT.
            </p>
          </InDesktop>
          <p>
            <strong className="text-main">curl et domotique :</strong> avec les droits de lecture, <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">GET /api/v1/thoughts?due=today</code> renvoie les tâches du jour au format JSON (par ex. pour un capteur Home Assistant) ; avec les droits de modification, tu peux cocher des tâches. Via <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">POST /api/v1/webhooks/ingest</code>, Home Assistant, n8n ou des scripts peuvent injecter directement des alertes ou des points dans la boîte de réception, les tâches ou les listes.
          </p>
          <p>
            <strong className="text-main">Agents IA (MCP) :</strong> Claude Code, Cursor, Codex et Claude Desktop se connectent via le protocole standardisé Model Context Protocol (MCP) avec une clé d'API. claude.ai et ChatGPT se connectent sans clé comme connecteur : MindSift demande lors de la connexion quelles autorisations accorder. Un agent ajoute des images (p. ex. une image qu’il a générée ou une capture d’écran) à une note comme puce à part entière : en fichier ou depuis une adresse https que MindSift copie dans la note (JPEG, PNG, GIF, WebP). Dans les notes, les agents ajoutent aussi des blocs de code avec leur langage et des séparateurs, déplacent des puces avec leurs sous-puces (y compris indenter et désindenter) et, comme /extract, font d’une puce une note à part avec un lien à sa place.
          </p>
        </div>
      ),
    },

    // TASKS & KANBAN
    {
      id: 'tasks-kanban',
      category: 'tasks',
      title: 'Vue en liste & tableau Kanban modulable',
      subtitle: 'Visualiser les tâches et les piloter grâce à des colonnes personnalisées',
      icon: Columns2,
      keywords: ['tâches', 'kanban', 'tableau', 'colonnes', 'glisser', 'déposer', 'listes'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <p>
            Les tâches peuvent être gérées dans une <strong className="text-main">vue en liste</strong> classique ou sur le{' '}
            <strong className="text-main">tableau Kanban</strong> interactif :
          </p>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Changer de vue :</strong> sur ordinateur, le sélecteur en haut à droite bascule entre la liste, le Kanban et le calendrier. Sur téléphone, la petite pastille à côté de la liste de tâches indique la vue ; touche-la pour passer à la suivante (Kanban → calendrier → liste). À faire, terminées et corbeille se choisissent dans la vue liste avec le sélecteur en haut de la liste.
            </li>
            <li>
              <strong className="text-main">Colonnes Kanban personnalisées :</strong> dans les paramètres des colonnes, définis des colonnes sur mesure pour chaque liste de tâches (par ex. « En attente de retour », « Revue »), avec couleurs et indicateur d'achèvement.
            </li>
            <li>
              <strong className="text-main">Glisser-déposer :</strong> déplace simplement les cartes d'une colonne à une autre pour actualiser leur statut.
            </li>
            <li>
              <strong className="text-main">Taper la date avec :</strong> dans le champ d’une nouvelle tâche (sur smartphone dans le panneau derrière le +), « Rapport vendredi 9h » crée la tâche « Rapport », due vendredi à 09:00. La pastille près du champ montre la date reconnue, son × l’écarte ; une date choisie dans le champ de date est prioritaire. Les formes reconnues sont décrites sous <em>Barre de saisie instantanée</em>.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: 'tasks-details-alarms',
      category: 'tasks',
      title: 'Sous-tâches, échéances & alertes automatiques',
      subtitle: 'Listes de contrôle avec barre de progression, notes en Markdown et notifications',
      icon: SquareCheckBig,
      keywords: ['sous-tâches', 'alarmes', 'notifications', 'e-mail', 'discord', 'date', 'échéance', 'fuseau horaire', 'priorité', 'assigner', 'assigné', 'calendrier', 'abonnement', 'ical'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Sous-tâches :</strong> crée une checklist au sein de n'importe quelle tâche avec barre de progression visible (par ex. « 3 sur 5 terminées »). La poignée à gauche permet de réordonner les sous-tâches à la souris ou au doigt, les touches fléchées le font au clavier.
            </li>
            <li>
              <strong className="text-main">Nouvelle tâche dans une colonne Kanban :</strong> « Ajouter une tâche » en bas de la colonne ouvre directement la fenêtre de tâche avec colonne et liste préremplies ; saisis simplement le titre. Cliquer sur le titre d'une tâche existante permet de la renommer immédiatement.
            </li>
            <li>
              <strong className="text-main">Répétition :</strong> sous <em>Répétition</em>, choisis quotidien, hebdomadaire, mensuel ou annuel. Cocher la tâche crée automatiquement la suivante pour la prochaine occurrence.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Alertes &amp; notifications :</strong> reçois des alertes par e-mail, webhook Discord ou notifications push sur tes appareils à l'approche d'une échéance (par ex. 15 minutes ou 1 jour avant). Les alertes par e-mail vont à ton adresse de connexion. Une nouvelle adresse de connexion ne compte qu'après un clic sur le lien de l'e-mail de confirmation qui lui est envoyé ; d'ici là, l'ancienne reste valable. Toutes les heures suivent le fuseau horaire du serveur, que l'administrateur du serveur règle sous <em>Administration → Instance</em>.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Alertes &amp; notifications :</strong> reçois des alertes par <strong className="text-main">notification système</strong> (un clic dessus ouvre la tâche), <strong className="text-main">webhook Discord</strong> ou webhook HTTP personnalisé à l'approche d'une échéance (par ex. 15 minutes ou 1 jour avant), tant que l'application de bureau est ouverte. À régler dans tes paramètres, sous « Alarmes ». Toutes les heures suivent le fuseau horaire de l'instance, réglé sous <em>Administration → Instance</em> (sinon celui du système).
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Tâches récurrentes :</strong> Choisis une répétition dans la fenêtre de détail (quotidienne, jours ouvrables du lundi au vendredi, hebdomadaire, mensuelle ou annuelle). En la cochant, la tâche suivante est créée automatiquement au rythme de l’ancienne date ; cochée en retard, les dates manquées sont sautées (quotidienne, échéance samedi, cochée lundi : la suivante est due mardi). Tu la reconnais à l’icône 🔁.
            </li>
            <li>
              <strong className="text-main">Rappels par tâche :</strong> Dans la fenêtre de détail, coche une ou plusieurs heures sous « Rappel », p. ex. 2 semaines avant et le jour de l’échéance. Pour cette tâche, ils remplacent ton délai et valent pour tous ceux qui reçoivent son alarme d’échéance ; « Par défaut » revient au délai des paramètres. Sans heure, MindSift rappelle des jours entiers avant, à 9 h. Les tâches avec leurs propres rappels portent une petite 🔔.
            </li>
            <NotInDesktop>
              <li>
                <strong className="text-main">Autres notifications :</strong> Quand quelqu’un t’attribue une tâche, qu’une nouvelle tâche arrive dans une liste partagée ou qu’une tâche y est terminée, MindSift peut te prévenir ; chaque événement s’active ou se désactive séparément dans les paramètres, sous « Alarmes ». Les tâches que tu <strong className="text-main">suis</strong> signalent chaque modification (statut, priorité, échéance, texte, description, sous-tâches, attribution …), même cochées dans une note. MindSift ne te signale jamais ce que tu fais toi-même. Plusieurs événements arrivent regroupés dans un seul message. La <strong className="text-main">cloche</strong> (ordinateur : en bas de la barre de gauche ; mobile : à côté de la recherche) rassemble tout ce qui s’est passé ces 14 derniers jours, même sans canal activé ; un clic sur une entrée ouvre la tâche ou la note.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Autres notifications :</strong> La <strong className="text-main">cloche</strong> (en bas de la barre de gauche) rassemble les notifications des 14 derniers jours, par ex. les tâches échues ; un clic sur une entrée ouvre la tâche ou la note. <Only can="watch">Les tâches que tu <strong className="text-main">suis</strong> signalent aussi tes propres modifications si tu l'actives dans les paramètres, sous « Alarmes ».</Only>
              </li>
            </InDesktop>
            <Only can="publicAddress">
              <li>
                <strong className="text-main">Abonnement au calendrier :</strong> Dans <em className="text-main">Paramètres du compte → Abonnement calendrier</em>, tu obtiens un lien secret à ajouter comme abonnement dans Google Agenda, Calendrier d’Apple, Thunderbird ou Outlook. Il affiche tes tâches ouvertes avec échéance et celles des listes de tâches partagées (échues depuis 30 jours jusqu’à dans un an) : les tâches sur la journée comme événements sur la journée, celles avec heure comme événements de 30 minutes, les tâches récurrentes avec leur prochaine date. Le calendrier ne fait qu’afficher, les modifications se font dans MindSift ; les applications de calendrier ne rechargent l’abonnement que toutes les quelques heures. Toute personne qui connaît le lien voit tes tâches : « Créer un nouveau lien » invalide l’ancien, désactiver le supprime.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Mentions avec @ :</strong> Dans la description d’une tâche, dans les sous-tâches et dans les notes, <strong className="text-main">@</strong> ouvre une liste de personnes (flèches, Entrée). Celles sans accès apparaissent grisées. La personne mentionnée reçoit une notification (Paramètres → Alarmes, « On m’a mentionné »), même depuis une liste en sourdine ; enregistrer à nouveau n’en envoie pas une deuxième.
              </li>
            </Only>
            <Only can="sharing">
              <li>
                <strong className="text-main">Menu de la liste (⋯) :</strong> À droite au-dessus de la liste : <strong className="text-main">Mettre en sourdine</strong> (listes partagées seulement : aucune notification de cette liste ; attributions, mentions et tâches suivies arrivent toujours), Partager, Renommer et Supprimer. Si toutes les listes ne tiennent pas dans la ligne, les autres sont derrière « ⋯ n ». Dans une liste partagée, une nouvelle tâche t’est d’abord attribuée ; l’alerte d’échéance va aux personnes attribuées, ou à tous les membres si personne ne l’est.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Menu de la liste (⋯) :</strong> À droite au-dessus de la liste : Renommer et Supprimer. Si toutes les listes ne tiennent pas dans la ligne, les autres sont derrière « ⋯ n ».
              </li>
            </Only>
            <li>
              <strong className="text-main">Calendrier :</strong> Une troisième vue à côté de la liste et du Kanban : mois ou semaine sur ordinateur, la semaine sur téléphone. Les tâches sans date sont dans « Non planifiées » ; glisse-en une sur un jour pour lui donner une date (l’heure reste), de retour dans « Non planifiées » pour l’enlever, <strong className="text-main">Ctrl + Z</strong> annule. Les tâches répétées montrent aussi leurs prochaines dates, grisées avec ↻. À gauche, une colonne bascule entre le jour choisi (aujourd’hui tant que tu n’en as pas choisi un) avec ses tâches et les tâches non planifiées. ← → pour feuilleter, T revient à aujourd’hui. Sur ordinateur, du lundi au vendredi occupent la largeur ; le week-end s’atteint en faisant défiler sur le côté ou avec « sam. – dim. › ». Mois ou semaine se choisit à droite des hashtags ; un cran de molette fait défiler les barres du dessus.
            </li>
            <Only can="watch">
              <li>
                <strong className="text-main">Suivre des tâches :</strong> avec l'icône en forme d'œil dans le détail de la tâche, abonne-toi aux notifications lors de modifications apportées par d'autres personnes.
              </li>
            </Only>
          </ul>
        </div>
      ),
    },

    // LISTS: SHARED SHOPPING & CHECKLISTS
    {
      id: 'lists-shared-shopping',
      category: 'lists',
      title: 'Listes, quantités & catégories par hashtag',
      subtitle: 'Listes de courses, listes de bagages et check-lists',
      icon: ShoppingCart,
      keywords: ['listes', 'courses', 'achats', 'checklist', 'quantités', 'catégories', 'hashtag', 'temps réel', 'suggestions'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <Only can="sharing">
            <p>Les listes partagées sont idéales pour les courses communes, les valises et les listes de choses à faire à plusieurs :</p>
          </Only>
          <Only not="sharing">
            <p>
              Les listes sont idéales pour les courses, les valises et les commissions :
            </p>
          </Only>
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Saisir la quantité avec l’article :</strong> avec <code className="text-accent font-mono">2x lait bio</code>, <code className="text-accent font-mono">500g pâtes</code>, <code className="text-accent font-mono">3 pommes</code> ou <code className="text-accent font-mono">tomates 2 boîtes</code>, le champ surligne la quantité et la reporte aussitôt dans le champ quantité ; une petite bulle près du champ quantité te la signale. À l’ajout, le nom va sur la liste sans elle. Touche le × de la bulle ou vide le champ quantité pour garder le texte tel quel ; une quantité que tu saisis toi-même dans ce champ l’emporte. Sont reconnus un nombre suivi de x, un nombre avec une unité (g, kg, l, ml, pièce, paquet, boîte, bouteille, botte …) et un nombre au début. Un nombre à la fin sans unité fait partie du nom (<code className="text-accent font-mono">iPhone 15</code>, <code className="text-accent font-mono">cola 0,5</code>), tout comme un nombre collé à un mot (<code className="text-accent font-mono">7up</code>). Le champ quantité accepte aussi les unités, par exemple <code className="text-accent font-mono">500 g</code>. L’interrupteur <em>Reconnaître dates et quantités à la saisie</em> sous Paramètres du compte → Langue le désactive aussi.
            </li>
            <li>
              <strong className="text-main">Catégories par hashtag :</strong> ajoute un hashtag comme <code className="text-accent font-mono">#frais</code> ou <code className="text-accent font-mono">#légumes</code>. La liste regroupe automatiquement les articles dans les sections correspondantes.
            </li>
            <li>
              <strong className="text-main">Suggestions pendant la saisie :</strong> dès deux lettres, la liste affiche sous le champ ce que tu as déjà ajouté ici, y compris des articles cochés et nettoyés depuis longtemps : d'abord ce qui commence ainsi, puis ce qui le contient, les achats fréquents et récents en tête. Ce qui est déjà ouvert sur la liste n'apparaît pas. Touche une suggestion, ou choisis-la avec les flèches et Entrée, pour l'ajouter avec son hashtag ; Échap ferme les suggestions, et continuer à taper fonctionne comme avant. Pendant que tu tapes un #hashtag, ce sont les suggestions de hashtags qui s'affichent. <Only can="sharing">{' '}Les listes partagées ont un historique commun ; il fonctionne aussi hors ligne et disparaît avec la liste.</Only>
            </li>
            <Only can="sharing">
              <li>
                <strong className="text-main">Synchronisation en direct &amp; nettoyage :</strong> les éléments cochés se synchronisent en temps réel et indiquent qui les a cochés. Le bouton de nettoyage supprime tous les éléments cochés d'un seul coup.
              </li>
            </Only>
            <Only not="sharing">
              <li>
                <strong className="text-main">Nettoyage :</strong> Le bouton de nettoyage supprime d'un coup les articles cochés.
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
      title: 'Apparence & thèmes personnalisés',
      subtitle: 'Choisir un design prêt à l\'emploi ou téléverser son propre thème CSS',
      icon: Sparkles,
      keywords: ['thème', 'design', 'couleurs', 'css', 'sombre', 'clair', 'apparence'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Changer de thème :</strong> dans le menu de profil en haut à droite ou sous <em>Paramètres du compte → Apparence &amp; thèmes</em>.
            </li>
            <li>
              <strong className="text-main">Thèmes personnalisés :</strong> sous <em>Thèmes personnalisés</em>, « + » crée un thème avec les couleurs du modèle ; son nom et ses cases de couleur se modifient directement dans la ligne (appliqué aussitôt si le thème est actif), et l'export le télécharge en fichier <code className="text-accent bg-panel px-1 py-0.5 rounded-sm font-mono">.css</code> qu'on peut réimporter et partager. Les thèmes personnalisés sont disponibles sur tous tes appareils.
            </li>
          </ul>
        </div>
      ),
    },

    // ACCOUNT: OFFLINE, BACKUPS & PASSWORD
    {
      id: 'account-offline-backups',
      category: 'account',
      title: 'Hors ligne, sauvegardes et mot de passe',
      subtitle: 'Continuer sans Internet, restaurer des sauvegardes, réinitialiser le mot de passe',
      without: { cap: 'signIn', title: 'Sauvegardes', subtitle: 'Créer des sauvegardes et les restaurer' },
      icon: CloudOff,
      keywords: ['hors ligne', 'offline', 'internet', 'obsidian', 'sauvegarde', 'restaurer', 'mot de passe', 'oublié', 'compte', 'deux facteurs', '2fa', 'authentification', 'sécurité', "clé d'accès", 'passkey', 'empreinte', 'sso', 'oidc'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <NotInDesktop>
              <li>
                <strong className="text-main">Sauvegardes du serveur :</strong> si l'administration a activé les sauvegardes automatiques, tu trouveras les sauvegardes quotidiennes de tes données sous <em>Paramètres du compte → Export &amp; import</em>. Tu peux les télécharger ou les restaurer, y compris pour des domaines individuels comme les listes ou les tâches. Chaque sauvegarde contient aussi tes notes, tâches et listes en Markdown dans le dossier <em>Obsidian</em>, lisibles dans Obsidian ou n'importe quel éditeur de texte, même sans MindSift.
              </li>
            </NotInDesktop>
            <InDesktop>
              <li>
                <strong className="text-main">Sauvegardes :</strong> sous <em>Administration → Données</em>, tu actives des sauvegardes quotidiennes et choisis leur dossier. Tu les retrouves sous <em>Paramètres du compte → Export &amp; import</em> ; tu peux les télécharger ou les restaurer, aussi pour certaines parties seulement comme les listes ou les tâches. Chaque sauvegarde contient en plus, dans le dossier <em>Obsidian</em>, tes notes, tâches et listes en Markdown, lisibles dans Obsidian ou n'importe quel éditeur de texte, même sans MindSift. Une sauvegarde peut aussi être restaurée sur un serveur si tu passes plus tard à l'un d'eux.
              </li>
              <li>
                <strong className="text-main">Reprendre un compte d'un serveur :</strong> sous <em>Administration → Données</em>, tu choisis une sauvegarde d'un serveur MindSift et l'un de ses comptes. Ses images et enregistrements suivent si tu choisis le dossier de données du serveur ou son dossier <em>backups</em> sous forme d'archive (.zip, .tar ou .tar.gz) ; une copie de la base de données (.db.gz) seule apporte tout sauf eux. Seul ce qui appartient au compte est repris : ce qui est partagé avec lui, les valeurs masquées et les paramètres du serveur restent dehors.
              </li>
            </InDesktop>
            <li>
              <strong className="text-main">Importer Obsidian :</strong> Sous <em>Paramètres du compte → Export &amp; import</em>, MindSift accepte un vault en .zip. Les notes vont dans un dossier à part au nom du vault, les sous-dossiers sont conservés, les cases à cocher restent des cases et les tags du frontmatter deviennent des #hashtags. Les images et fichiers audio intégrés suivent, les autres pièces jointes comme les PDF non.
            </li>
            <li>
              <strong className="text-main">Supprimer tes données ou ton compte :</strong> Sous <em>Paramètres du compte → Profil</em>, « Supprimer toutes mes données » supprime tes notes, dossiers, tâches, pensées et listes ; le compte et les paramètres sont conservés.
              <Only can="accounts">
                {' '}
                Le contenu partagé avec toi par d’autres est conservé. « Supprimer le compte » supprime ton compte avec toutes ses données et te déconnecte. Le dernier compte administrateur ne peut être supprimé que lorsqu’un autre compte est administrateur.
              </Only>
            </li>
            <Only can="restore">
              <li>
                <strong className="text-main">Tout restaurer :</strong> les admins restaurent toute l’instance avec ses images et enregistrements dans <em>Administration → Données</em> avec <em>Restaurer</em> ; l’état actuel est sauvegardé avant. Pour un déménagement, télécharge une sauvegarde et charge-la sur le nouveau serveur avec <em>Téléverser une sauvegarde</em>.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Sans connexion Internet :</strong> installée comme application (ou dans le navigateur), MindSift démarre également hors ligne avec le dernier état chargé. La capture de pensées et la validation de tâches ou de listes continuent de fonctionner ; un indicateur en bas affiche le nombre de modifications en attente, qui sont synchronisées dès le rétablissement de la connexion.
              </li>
            </Only>
            <Only can="install">
              <li>
                <strong className="text-main">Où restent les modifications hors ligne :</strong> Les notes que tu as déjà ouvertes sur cet appareil peuvent être lues et modifiées hors ligne. Ce qui n’est pas encore envoyé n’est enregistré que dans ce navigateur : cela survit à la fermeture, au redémarrage et à l’extinction, et est envoyé automatiquement au prochain démarrage de MindSift avec une connexion. Cela disparaît si tu te déconnectes (MindSift demande avant), effaces les données du navigateur ou travailles dans une fenêtre privée. Après avoir travaillé hors ligne, reconnecte-toi donc bientôt avec le même appareil. Si quelqu’un a modifié la même puce entre-temps, rien n’est perdu : ta version apparaît en dessous comme copie de conflit.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Mot de passe oublié :</strong> si l'administration a configuré l'envoi d'e-mails, la fenêtre de connexion affiche « Mot de passe oublié ? ». Tu reçois un lien valable une heure ; la définition du nouveau mot de passe te déconnecte de tous les appareils.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Connexion à deux facteurs :</strong> sous <em>Paramètres du compte → Sécurité</em>, tu relies une application d'authentification (scanner le code QR, saisir le premier code) ; ensuite, la connexion demande après le mot de passe le code à six chiffres de l'application. Les dix codes de récupération affichés une seule fois servent si le téléphone manque : chacun fonctionne une fois. Avec « Faire confiance à cet appareil pendant 30 jours », un appareil à toi ne demande pas de code pendant un mois. « Mot de passe oublié » ne désactive pas la connexion à deux facteurs.
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Clés d'accès :</strong> sous <em>Paramètres du compte → Sécurité → Clés d'accès</em>, tu crées une clé d'accès (confirmer le mot de passe, lui donner un nom, empreinte digitale, visage ou code PIN de l'appareil). Ensuite, « Se connecter avec une clé d'accès » te connecte sans aucun mot de passe ; certains navigateurs la proposent aussi directement dans le champ de connexion. Si tu te connectes avec le mot de passe, la clé d'accès est demandée ensuite : une clé d'accès compte comme second facteur, même sans application d'authentification. Les codes de récupération apparaissent avec la première clé d'accès. Retirer le dernier second facteur désactive de nouveau la connexion à deux facteurs. Les clés d'accès ne sont disponibles que si le serveur a une adresse https fixe (BASE_URL).
              </li>
            </Only>
            <Only can="signIn">
              <li>
                <strong className="text-main">Connexion via un fournisseur (SSO) :</strong> Si l'administration a configuré un fournisseur comme Authentik, Authelia ou Keycloak, l'écran de connexion affiche « Se connecter avec … ». La première fois, ton compte est créé, ou un compte existant avec la même adresse vérifiée est lié ; tu lies un compte avec une autre adresse sous <em>Paramètres du compte → Sécurité</em>. La connexion à deux facteurs revient alors au fournisseur. Tu confirmes les modifications sensibles comme une nouvelle adresse, un mot de passe, des clés d'API ou la suppression en te reconnectant chez lui ; tu as ensuite cinq minutes. Si la connexion avec mot de passe est désactivée, il ne reste que ce bouton, et l'administration dispose d'un accès de secours sous <em>/?login=password</em>.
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
      title: 'Organisations, groupes & partages',
      subtitle: 'Qui peut partager avec qui, et partager notes, dossiers et listes en toute sécurité',
      icon: Users,
      keywords: ['équipes', 'groupes', 'organisation', 'visibilité', 'privé', 'partage', 'partager', 'autorisations', 'éditeur', 'lecteur', 'dossiers', 'public', 'lien'],
      content: (
        <div className="space-y-2 text-muted leading-relaxed">
          <ul className="space-y-1.5">
            <li>
              <strong className="text-main">Qui peut partager avec qui :</strong> l'administrateur du serveur décide : avec tout le monde, uniquement avec les personnes avec qui tu as au moins une <em>organisation</em> en commun, ou avec personne (mode « Privé » : pas de partage, pas de groupes). Dans le mode intermédiaire, qui n’appartient à aucune organisation ne peut partager avec personne. Tu peux appartenir à plusieurs organisations ; les administrateurs et la gestion des utilisateurs s'en occupent. Si la recherche de personnes est désactivée, tu saisis l'adresse e-mail ou le nom d'utilisateur exacts lors du partage. Les personnes qui travaillent avec toi sur quelque chose y apparaissent toujours avec leur nom.
            </li>
            <li>
              <strong className="text-main">Fuseau horaire du serveur :</strong> l'administrateur du serveur le règle sous <em>Administration → Instance → Fuseau horaire</em>. Il vaut aussitôt pour tous : échéances avec heure, alertes, résumé quotidien et heure des sauvegardes.
            </li>
            <li>
              <strong className="text-main">Qualité d'image :</strong> avant l'envoi, l'app réduit les images à 2048 pixels au plus. L'administrateur du serveur règle la force de la compression sous <em>Administration → Médias → Qualité d'image</em> : Haute (par défaut), Moyenne ou Économe. La taille reste la même à chaque niveau, le texte des captures d'écran reste lisible ; le réglage vaut pour les nouvelles images.
            </li>
            <li>
              <strong className="text-main">Groupes :</strong> regroupe les personnes visibles au sein de groupes (par ex. famille, colocation, projet) et partage avec tous simultanément. Le créateur du groupe en est l'administrateur ; seuls les membres peuvent partager avec un groupe.
            </li>
            <li>
              <strong className="text-main">Seul le propriétaire partage :</strong> les éditeurs peuvent modifier le contenu mais ne peuvent pas le repartager. Tu peux quitter un partage qui t'a été accordé à tout moment. Si quelqu'un quitte une organisation ou un groupe, les partages autorisés uniquement par leur biais prennent fin automatiquement.
            </li>
            <li>
              <strong className="text-main">Lien public :</strong> dans la fenêtre de partage, tu peux partager une de tes notes en lecture seule par lien, y compris avec des personnes sans compte, avec mot de passe en option. Le lien expire toujours (d'1 heure à 14 jours), peut être retiré à tout moment et n'apparaît pas dans les moteurs de recherche. Les visiteurs voient les modifications en direct, mais ni valeurs masquées ni noms. C'est l'administrateur du serveur qui décide si c'est disponible.
            </li>
            <li>
              <strong className="text-main">Rôles (éditeur vs lecteur) :</strong> lors du partage de notes, dossiers ou listes, choisis entre <em>Éditeur</em> (accès complet au contenu et aux listes) et <em>Lecture seule</em> (consultation seule avec mises à jour en direct).
            </li>
            <li>
              <strong className="text-main">Arborescence personnelle :</strong> chaque destinataire peut intégrer des documents et dossiers partagés dans sa propre arborescence de dossiers sans modifier l'organisation du propriétaire.
            </li>
          </ul>
        </div>
      ),
    },
  ],
  shortcuts: [
    { key: 'Cmd + K / Ctrl + K ou /', scope: 'Global', desc: 'Ouvrir la recherche globale en texte intégral (palette de commandes)' },
    { key: 'C', scope: 'Global', desc: 'Ouvrir le Quick Dump (sur ordinateur en fenêtre par-dessus tout)' },
    { key: 'Entrée', scope: 'Quick Dump', desc: 'Enregistrer la pensée ; la fenêtre reste ouverte pour la suivante' },
    { key: 'Échap', scope: 'Quick Dump', desc: 'Effacer la saisie et fermer la fenêtre' },
    { key: 'Entrée', scope: 'Outliner Workspace', desc: 'Créer une nouvelle puce (ou désindenter un bloc vide)' },
    { key: 'Tab', scope: 'Outliner Workspace', desc: 'Indenter la puce vers la droite (l\'imbriquer)' },
    { key: 'Maj + Tab', scope: 'Outliner Workspace', desc: 'Désindenter la puce vers la gauche' },
    { key: 'Maj + Entrée', scope: 'Outliner Workspace', desc: 'Saut de ligne doux au sein du bloc' },
    { key: 'Retour arrière', scope: 'Outliner Workspace', desc: 'Sur un bloc vide : supprimer le bloc ; au début : fusionner' },
    { key: '↑ / ↓', scope: 'Outliner Workspace', desc: 'Naviguer vers le bloc précédent / suivant' },
    { key: 'Ctrl + L / Cmd + L', scope: 'Outliner Workspace', desc: 'Insérer un lien (note, puce ou lien web) ; le texte sélectionné devient le texte du lien' },
    { key: 'Ctrl + Maj + ↓', scope: 'Outliner Workspace', desc: 'Déplier toutes les puces repliées de la note, à toute profondeur (en zoom, seulement dans la branche)' },
    { key: 'Ctrl + Maj + ↑', scope: 'Outliner Workspace', desc: 'Replier le niveau supérieur de la vue (en zoom, les puces juste en dessous) ; les puces plus profondes restent telles quelles' },
    { key: 'Ctrl + clic sur ▸ / ▾', scope: 'Outliner Workspace', desc: 'Déplier ou replier une puce avec toutes ses sous-puces' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Outliner Workspace', desc: 'Annuler la dernière action dans la note' },
    { key: 'Ctrl + Y / Ctrl + Maj + Z', scope: 'Outliner Workspace', desc: 'Rétablir une action annulée' },
    { key: 'Glisser la souris sur plusieurs puces', scope: 'Outliner Workspace', desc: 'Sélectionner le texte sur plusieurs puces ; Suppr/Retour arrière le supprime, taper le remplace, Ctrl + C copie en Markdown (indentation, tâches, titres), Tab / Maj + Tab indente ou désindente toutes les puces sélectionnées avec leurs sous-puces' },
    { key: 'Ctrl + A deux fois', scope: 'Outliner Workspace', desc: 'Sélectionne d\'abord la puce, puis toute la note ; Ctrl + C la copie en Markdown, coller recrée les mêmes puces' },
    { key: 'Ctrl + Z / Cmd + Z', scope: 'Tâches', desc: 'Annuler la suppression, le déplacement ou la validation' },
    { key: '/', scope: 'Outliner Workspace', desc: 'Ouvrir le menu slash (/todo, /link, /h1, /code, ...)' },
    { key: '[] ou [ ] au début', scope: 'Outliner Workspace', desc: 'Transformer immédiatement en case à cocher à faire' },
    { key: '[x] au début', scope: 'Outliner Workspace', desc: 'Transformer immédiatement en case à cocher terminée' },
    { key: '#, ##, ### au début', scope: 'Outliner Workspace', desc: 'Transformer immédiatement en titre H1, H2 ou H3' },
    { key: '[[Titre de la note]]', scope: 'Outliner Workspace', desc: 'Intégrer un WikiLink interactif vers une note' },
    { key: '#nomdutag', scope: 'Workspace / listes', desc: 'Hashtag en ligne pour lier ou catégoriser' },
    { key: 'V, H, R, O, D, A, P, T, E · G', scope: 'Dessin', desc: 'Choisir un outil (sélection, déplacer, rectangle, ellipse, losange, flèche, main levée, texte, gomme) · grille oui/non' },
    { key: 'H ou ←', scope: 'Deck de triage', desc: 'Jeter la pensée (vers la corbeille)' },
    { key: 'L ou →', scope: 'Deck de triage', desc: 'Transformer la pensée en tâche immédiatement' },
    { key: 'T', scope: 'Deck de triage', desc: 'Créer une tâche avec date d\'échéance' },
    { key: 'D', scope: 'Deck de triage', desc: 'Transformer la pensée en document de note' },
    { key: 'Espace', scope: 'Deck de triage', desc: 'Passer la carte (« Plus tard » – vers la fin de la pile)' },
    { key: 'Balayer vers la gauche', scope: 'Triage (tactile/mobile)', desc: 'Jeter la pensée' },
    { key: 'Balayer vers la droite', scope: 'Triage (tactile/mobile)', desc: 'Prendre en charge la pensée comme tâche' },
    { key: 'Maintenir appuyé', scope: 'Triage (tactile/mobile)', desc: 'Ouvrir le menu d\'action (date, liste, note)' },
  ],
};

export default fr;
