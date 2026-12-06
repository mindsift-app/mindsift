package storage

import (
	"archive/zip"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/clock"
	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/drawing"
	"github.com/mindsift-app/mindsift/internal/i18n"
	"github.com/mindsift-app/mindsift/internal/importer"
)

// WriteMarkdownVault streams the user's workspace as an Obsidian-compatible ZIP straight into w:
// notes as .md files in their folders (as this user sees them, shared ones included), task lists
// under Aufgaben/, shopping and other lists under Listen/. Nothing is buffered on disk.
func (s *Store) WriteMarkdownVault(userID string, w io.Writer) error {
	zw := zip.NewWriter(w)
	if err := s.writeVault(zw, userID); err != nil {
		return err
	}
	return zw.Close()
}

// zipEntries is where vault files go: the archive itself, or a folder in it (prefixedZip).
type zipEntries interface {
	CreateHeader(fh *zip.FileHeader) (io.Writer, error)
}

// prefixedZip puts every entry below a folder of the archive (the vault inside the backup ZIP).
type prefixedZip struct {
	zw     *zip.Writer
	prefix string
}

func (p prefixedZip) CreateHeader(fh *zip.FileHeader) (io.Writer, error) {
	fh.Name = p.prefix + fh.Name
	return p.zw.CreateHeader(fh)
}

func (s *Store) writeVault(zw zipEntries, userID string) error {
	names := newVaultNames()
	names.lang = s.MessageLanguage(userID)
	now := clock.Now() // folder times in the zip as the server's local time

	// Folders first, so empty ones survive the round trip
	if folders, err := s.GetFolders(userID); err == nil {
		for _, f := range folders {
			if dir := names.dir(f); dir != "" {
				if _, err := zw.CreateHeader(&zip.FileHeader{Name: dir + "/", Modified: now}); err != nil {
					return err
				}
			}
		}
	}

	// Images, recordings and attached files go to attachments/, notes link them relative to their folder
	attachments := map[string]string{} // media ID -> path in the archive
	if media, err := s.MediaOfUser(userID); err == nil {
		for _, m := range media {
			attachments[m.ID] = importer.VaultAttachmentDir + "/" + m.ArchiveName()
		}
	}
	if err := s.writeMediaFiles(zw, userID, func(m Media) string { return attachments[m.ID] }); err != nil {
		return err
	}

	docs, err := s.GetDocuments(userID)
	if err != nil {
		return err
	}
	// File names first: links to a note become [[its file name]], which Obsidian resolves (also for two
	// notes with the same title)
	files := make([]string, len(docs))
	linkNames := make(map[string]string, len(docs))
	for i, d := range docs {
		dir := names.dir(d.FolderPath)
		files[i] = names.file(dir, d.Title, i18n.T(names.lang, "Unbenannte Notiz"))
		linkNames[d.ID] = strings.TrimSuffix(path.Base(files[i]), ".md")
	}
	for i, d := range docs {
		// Drawings as SVG files next to the images
		for _, b := range d.Blocks {
			if b.Type != drawing.BlockType {
				continue
			}
			if svg, ok := drawing.SVG(b.Content); ok {
				p := importer.VaultAttachmentDir + "/" + b.ID + ".svg"
				if err := writeZipFile(zw, p, string(svg), parseISO(d.UpdatedAt, now)); err != nil {
					return err
				}
				attachments[DrawingAttachmentKey(b.ID)] = p
			}
		}
		dir := names.dir(d.FolderPath)
		name := files[i]
		up := ""
		if dir != "" {
			up = strings.Repeat("../", strings.Count(dir, "/")+1)
		}
		body := markdownFrontmatter(map[string]any{
			"title": d.Title, "icon": d.Icon, "tags": d.Tags, "created_at": d.CreatedAt, "updated_at": d.UpdatedAt,
		}) + blocksToVaultMarkdown(s.readableBlocks(d.Blocks, linkNames), func(id string) string {
			if p, ok := attachments[id]; ok {
				return up + p
			}
			return ""
		})
		if err := writeZipFile(zw, name, body, parseISO(d.UpdatedAt, now)); err != nil {
			return err
		}
	}

	if err := s.writeVaultTasks(zw, userID, names, now); err != nil {
		return err
	}
	return s.writeVaultLists(zw, userID, names, now)
}

func (s *Store) writeVaultTasks(zw zipEntries, userID string, names *vaultNames, now time.Time) error {
	tasks, err := s.GetTasks(userID, "")
	if err != nil {
		return err
	}
	lists, _ := s.GetTaskLists(userID)
	byList := make(map[string][]domain.Thought)
	for _, t := range tasks {
		byList[t.TaskListID] = append(byList[t.TaskListID], t)
	}
	write := func(title string, tl *domain.TaskList, items []domain.Thought) error {
		sort.SliceStable(items, func(i, j int) bool { return items[i].SortOrder < items[j].SortOrder })
		meta := map[string]any{"title": title}
		if tl != nil {
			meta["icon"], meta["created_at"], meta["updated_at"] = tl.Icon, tl.CreatedAt, tl.UpdatedAt
		}
		var sb strings.Builder
		sb.WriteString(markdownFrontmatter(meta))
		for _, t := range items {
			sb.WriteString(taskMarkdownLine(s.readableTask(t)))
		}
		return writeZipFile(zw, names.file(i18n.T(names.lang, importer.VaultTasks), title, i18n.T(names.lang, importer.VaultTasks)), sb.String(), now)
	}
	for i := range lists {
		if err := write(lists[i].Title, &lists[i], byList[lists[i].ID]); err != nil {
			return err
		}
	}
	if items := byList[""]; len(items) > 0 {
		return write(i18n.T(names.lang, importer.VaultNoList), nil, items)
	}
	return nil
}

func (s *Store) writeVaultLists(zw zipEntries, userID string, names *vaultNames, now time.Time) error {
	lists, err := s.GetAllListsForUser(userID)
	if err != nil {
		return err
	}
	for _, l := range lists {
		var sb strings.Builder
		sb.WriteString(markdownFrontmatter(map[string]any{"title": l.Title, "icon": l.Icon, "created_at": l.CreatedAt, "updated_at": l.UpdatedAt}))
		for _, it := range l.Items {
			mark := "[ ]"
			if it.IsCompleted {
				mark = "[x]"
			}
			line := "- " + mark + " " + oneLine(it.Content)
			if it.Quantity != "" {
				line += " (" + oneLine(it.Quantity) + ")"
			}
			if it.Category != "" && !strings.Contains(it.Content, "#") {
				line += " #" + strings.ReplaceAll(it.Category, " ", "_")
			}
			sb.WriteString(line + "\n")
		}
		if err := writeZipFile(zw, names.file(i18n.T(names.lang, importer.VaultLists), l.Title, i18n.T(names.lang, "Liste")), sb.String(), parseISO(l.UpdatedAt, now)); err != nil {
			return err
		}
	}
	return nil
}

// Obsidian Tasks writes repeat rules as "🔁 every week"
var recurrenceEvery = map[string]string{"daily": "day", "weekdays": "weekday", "weekly": "week", "monthly": "month", "yearly": "year"}

// taskMarkdownLine writes a task in the format of the Obsidian Tasks plugin (📅 due date, ⏫/🔺 priority)
// with its subtasks and notes indented below.
func taskMarkdownLine(t domain.Thought) string {
	mark := "[ ]"
	if t.IsCompleted {
		mark = "[x]"
	}
	line := "- " + mark + " " + oneLine(t.Content)
	switch t.Priority {
	case "urgent":
		line += " 🔺"
	case "high":
		line += " ⏫"
	case "low":
		line += " 🔽"
	}
	if every, ok := recurrenceEvery[t.Recurrence]; ok {
		line += " 🔁 every " + every
	}
	if t.DueDate != "" {
		// Obsidian Tasks only knows the date; the time follows separated by a space
		line += " 📅 " + strings.Replace(t.DueDate, "T", " ", 1)
	}
	var sb strings.Builder
	sb.WriteString(line + "\n")
	for _, st := range t.Subtasks {
		sub := "[ ]"
		if st.IsCompleted {
			sub = "[x]"
		}
		sb.WriteString("\t- " + sub + " " + oneLine(st.Title) + "\n")
	}
	if notes := strings.TrimSpace(t.Notes); notes != "" {
		for _, l := range strings.Split(notes, "\n") {
			sb.WriteString("\t> " + strings.TrimRight(l, "\r") + "\n")
		}
	}
	return sb.String()
}

// fenceInfo is a code fence's info string: the language, then the marked lines in braces
// ("yaml {3-5,12}", as in lib/outlineMarkdown.ts)
func fenceInfo(b domain.DocumentBlock) string {
	lines, ok := blockfmt.NormalizeLines(b.Lines)
	if !ok || lines == "" || b.Type != "code" {
		return b.Lang
	}
	if b.Lang == "" {
		return "{" + lines + "}"
	}
	return b.Lang + " {" + lines + "}"
}

// vaultCalloutKind: the Obsidian callout for each callout-like block type
var vaultCalloutKind = map[string]string{"callout": "note", "warning": "warning", "error": "failure"}

// DrawingAttachmentKey: how a drawing's SVG file is looked up among the attachments of an export
func DrawingAttachmentKey(blockID string) string { return "drawing:" + blockID }

// BlocksToVaultMarkdown turns outliner blocks into Markdown that Obsidian renders natively:
// top-level headings, dividers and callouts as real block elements, everything else as a nested
// list (one tab per level), code as fenced blocks and tables inside the list.
func BlocksToVaultMarkdown(blocks []domain.DocumentBlock) string {
	return blocksToVaultMarkdown(blocks, nil)
}

// blocksToVaultMarkdown renders blocks as Markdown; attachment maps a media ID to its relative path
// (image and audio blocks become embeds Obsidian shows inline).
func blocksToVaultMarkdown(blocks []domain.DocumentBlock, attachment func(id string) string) string {
	var sb strings.Builder
	// Children of a top-level heading/callout/code/table/divider become a list one level up; otherwise their
	// tab indent would turn them into an indented code block in Markdown
	lift := 0
	for _, b := range blocks {
		lvl := b.Level
		if lvl <= 0 {
			lvl, lift = 0, 0
		} else if lvl -= lift; lvl < 0 {
			lvl = 0
		}
		indent := strings.Repeat("\t", lvl)
		content := MaskSecretRefs(strings.ReplaceAll(b.Content, "\r\n", "\n"))
		if b.Type == drawing.BlockType {
			// In an archive the picture file (with the model inside), otherwise a fenced block that pasting
			// or importing turns back into a drawing
			p := ""
			if attachment != nil {
				p = attachment(DrawingAttachmentKey(b.ID))
			}
			if p != "" {
				b.Type, content = "image", "!["+oneLine(strings.Join(drawing.Texts(b.Content), " · "))+"]("+strings.ReplaceAll(p, " ", "%20")+")"
			} else {
				b.Type, b.Lang, content = "code", drawing.Fence, strings.TrimSpace(b.Content)
			}
		}
		if blockfmt.IsMediaBlock(b.Type) && attachment != nil {
			if ref, ok := blockfmt.ParseMediaContent(content); ok {
				if p := attachment(ref.ID); p != "" {
					// A size set by hand the way Obsidian reads it (and the import takes back)
					size := ""
					if ref.Width > 0 {
						size = "|" + strconv.Itoa(ref.Width)
					}
					content = "![" + ref.Caption + size + "](" + strings.ReplaceAll(p, " ", "%20") + ")"
				}
			}
		}
		// An attached file's marked lines as the link's fragment, which the import takes back; not in a
		// Markdown archive (attachment set), which is meant for other Markdown editors: they would look
		// for a file named "x.log#L3". There the marks are left out (the JSON backup keeps them).
		if b.Type == blockfmt.KindFile && b.Lines != "" && attachment == nil {
			content = blockfmt.WithLinesFragment(content, b.Lines)
		}
		// Soft line breaks continue the list item, aligned under its text
		cont := func(text, prefix string) string {
			return strings.ReplaceAll(text, "\n", "\n"+indent+prefix)
		}

		if b.Level <= 0 {
			switch b.Type {
			case "h1", "h2", "h3":
				hashes := map[string]string{"h1": "#", "h2": "##", "h3": "###"}[b.Type]
				sb.WriteString("\n" + hashes + " " + oneLine(content) + "\n\n")
				lift = 1
				continue
			case "divider":
				sb.WriteString("\n---\n\n")
				lift = 1
				continue
			case "callout", "warning", "error":
				sb.WriteString("\n> [!" + vaultCalloutKind[b.Type] + "]\n> " + strings.ReplaceAll(content, "\n", "\n> ") + "\n\n")
				lift = 1
				continue
			case "code":
				sb.WriteString("\n```" + fenceInfo(b) + "\n" + content + "\n```\n\n")
				lift = 1
				continue
			case "table":
				sb.WriteString("\n" + blockfmt.NormalizeTable(content) + "\n\n")
				lift = 1
				continue
			}
		}
		switch b.Type {
		case "code":
			// Fenced block nested under the previous list item
			sb.WriteString(indent + "```" + fenceInfo(b) + "\n" + indent + strings.ReplaceAll(content, "\n", "\n"+indent) + "\n" + indent + "```\n")
		case "table":
			// Indented below the list item it belongs to; Markdown needs the blank lines around a table
			sb.WriteString("\n" + indent + strings.ReplaceAll(blockfmt.NormalizeTable(content), "\n", "\n"+indent) + "\n\n")
		case "todo":
			mark := "[ ]"
			if b.Checked {
				mark = "[x]"
			}
			sb.WriteString(indent + "- " + mark + " " + cont(content, "  ") + "\n")
		case "h1", "h2", "h3":
			hashes := map[string]string{"h1": "#", "h2": "##", "h3": "###"}[b.Type]
			sb.WriteString(indent + "- " + hashes + " " + oneLine(content) + "\n")
		case "divider":
			sb.WriteString(indent + "- ---\n")
		case "callout":
			sb.WriteString(indent + "- > " + cont(content, "  > ") + "\n")
		case "warning", "error":
			sb.WriteString(indent + "- > [!" + vaultCalloutKind[b.Type] + "] " + cont(content, "  > ") + "\n")
		case "numbered":
			// Markdown renumbers the items itself
			sb.WriteString(indent + "1. " + cont(content, "   ") + "\n")
		default:
			if strings.TrimSpace(content) == "" {
				sb.WriteString(indent + "-\n")
			} else {
				sb.WriteString(indent + "- " + cont(content, "  ") + "\n")
			}
		}
	}
	return strings.TrimLeft(sb.String(), "\n")
}

// markdownFrontmatter writes YAML front matter; JSON-encoded strings are valid YAML scalars.
func markdownFrontmatter(meta map[string]any) string {
	keys := make([]string, 0, len(meta))
	for k := range meta {
		keys = append(keys, k)
	}
	order := map[string]int{"title": 0, "icon": 1, "tags": 2, "created_at": 3, "updated_at": 4}
	sort.Slice(keys, func(i, j int) bool { return order[keys[i]] < order[keys[j]] })
	var sb strings.Builder
	sb.WriteString("---\n")
	for _, k := range keys {
		switch v := meta[k].(type) {
		case string:
			if v != "" {
				q, _ := json.Marshal(v)
				sb.WriteString(k + ": " + string(q) + "\n")
			}
		case []string:
			if len(v) > 0 {
				sb.WriteString(k + ":\n")
				for _, t := range v {
					q, _ := json.Marshal(t)
					sb.WriteString("  - " + string(q) + "\n")
				}
			}
		}
	}
	sb.WriteString("---\n\n")
	return sb.String()
}

func writeZipFile(zw zipEntries, name, body string, modified time.Time) error {
	f, err := zw.CreateHeader(&zip.FileHeader{Name: name, Method: zip.Deflate, Modified: modified})
	if err != nil {
		return err
	}
	_, err = io.WriteString(f, body)
	return err
}

func oneLine(s string) string {
	return strings.Join(strings.Fields(strings.ReplaceAll(s, "\n", " ")), " ")
}

func parseISO(v string, fallback time.Time) time.Time {
	if t, err := time.Parse(time.RFC3339, v); err == nil {
		return t
	}
	return fallback
}

// vaultNames builds safe, unique file and folder names inside the archive.
type vaultNames struct {
	used map[string]bool
	lang string // language of folder names and fallbacks
}

func newVaultNames() *vaultNames { return &vaultNames{used: make(map[string]bool)} }

func (n *vaultNames) dir(folderPath string) string {
	parts := make([]string, 0)
	for _, p := range strings.Split(folderPath, "/") {
		if seg := importer.Segment(p); seg != "" {
			parts = append(parts, seg)
		}
	}
	return path.Join(parts...)
}

// file returns "dir/title.md", adding " (2)", " (3)" … when the name is already taken.
func (n *vaultNames) file(dir, title, fallback string) string {
	base := importer.Segment(title)
	if base == "" {
		base = fallback
	}
	name := path.Join(dir, base+".md")
	for i := 2; n.used[strings.ToLower(name)]; i++ {
		name = path.Join(dir, fmt.Sprintf("%s (%d).md", base, i))
	}
	n.used[strings.ToLower(name)] = true
	return name
}

// readableBlocks: the blocks with links and mentions written for readers outside the app
// (ReadableWikiLinks, ReadableMentions)
func (s *Store) readableBlocks(blocks []domain.DocumentBlock, titles map[string]string) []domain.DocumentBlock {
	out := make([]domain.DocumentBlock, len(blocks))
	for i, b := range blocks {
		b.Content = s.ReadableMentions(ReadableWikiLinks(b.Content, titles))
		out[i] = b
	}
	return out
}

// readableTask: a task with the mentions in its description and subtasks written as "@Name"
func (s *Store) readableTask(t domain.Thought) domain.Thought {
	t.Notes = s.ReadableMentions(t.Notes)
	subs := make([]domain.SubTask, len(t.Subtasks))
	for i, st := range t.Subtasks {
		st.Title = s.ReadableMentions(st.Title)
		subs[i] = st
	}
	t.Subtasks = subs
	return t
}

// WriteBackupZip streams the JSON backup compressed into a ZIP, next to it the workspace as a Markdown
// vault (importer.BackupVaultDir) with the images and recordings of the user's notes as attachments/<id><ext>
// (blocks point to them as media:<id>).
func (s *Store) WriteBackupZip(userID string, exp *domain.FullExport, w io.Writer) error {
	zw := zip.NewWriter(w)
	modified := parseISO(exp.ExportedAt, time.Now())
	f, err := zw.CreateHeader(&zip.FileHeader{Name: importer.BackupFileName, Method: zip.Deflate, Modified: modified})
	if err != nil {
		return err
	}
	enc := json.NewEncoder(f)
	enc.SetIndent("", "  ")
	if err := enc.Encode(exp); err != nil {
		return err
	}
	if err := s.writeVault(prefixedZip{zw: zw, prefix: importer.BackupVaultDir + "/"}, userID); err != nil {
		return err
	}
	return zw.Close()
}

// writeMediaFiles adds the user's media files to an archive (images and audio are compressed already and
// stored as they are; attached files such as logs are packed). Files missing on disk are left out.
func (s *Store) writeMediaFiles(zw zipEntries, userID string, name func(Media) string) error {
	media, err := s.MediaOfUser(userID)
	if err != nil {
		return err
	}
	for _, m := range media {
		src, err := os.Open(s.MediaFilePath(&m))
		if err != nil {
			continue
		}
		method := zip.Store
		if m.Kind == blockfmt.KindFile {
			method = zip.Deflate
		}
		dst, err := zw.CreateHeader(&zip.FileHeader{Name: name(m), Method: method, Modified: parseISO(m.CreatedAt, time.Now())})
		if err == nil {
			_, err = io.Copy(dst, src)
		}
		src.Close()
		if err != nil {
			return err
		}
	}
	return nil
}
