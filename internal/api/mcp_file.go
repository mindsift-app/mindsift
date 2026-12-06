package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"os"
	"strconv"
	"strings"

	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/collab"
	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/i18n"
	"github.com/mindsift-app/mindsift/internal/storage"
)

// MCP read_note_file and add_note_file: an agent reads an attached file of a note as text, in pieces with
// line numbers (a log it then marks lines of with update_note_bullet), and attaches a file it made (a
// config to download instead of copying a code block). Reading takes the same checks as the preview
// (the file's note readable, text only, after the virus check); attaching the same way as an upload in
// the app (saveAttachment: switch, size limit, quota, virus check), the bullet then through the editor's
// operations.

const (
	mcpFileDefaultLines = 200
	mcpFileMaxLines     = 500
	mcpFileMaxBytes     = 256 << 10 // text sent back in one call
)

// mcpFileLimitText stands for the attachment limit (MEDIA_MAX_FILE_MB) in tool descriptions
const mcpFileLimitText = "{fileLimit}"

var errMCPNotFile = errors.New("Dieser Punkt ist keine angehängte Datei (Typ file)")

// mcpFileBullet finds the attached file a bullet of a note shows, for someone who may read the note.
func (s *Server) mcpFileBullet(userID, noteID, bulletID string) (*storage.Media, *collab.Block, error) {
	if s.store.DocRole(userID, noteID) == "" {
		return nil, nil, errors.New("Notiz nicht gefunden")
	}
	d, err := s.noteDoc(noteID)
	if err != nil {
		return nil, nil, err
	}
	b := d.Blocks[bulletID]
	if b == nil || b.Deleted {
		return nil, nil, errors.New("Punkt nicht gefunden")
	}
	if b.Type != blockfmt.KindFile {
		return nil, nil, errMCPNotFile
	}
	ref, ok := blockfmt.ParseMediaContent(b.Content)
	if !ok {
		return nil, nil, errMCPNotFile
	}
	m, err := s.store.GetMedia(ref.ID)
	if err != nil || !s.store.CanReadMedia(userID, m) {
		return nil, nil, storage.ErrMediaNotFound
	}
	return m, b, nil
}

// mcpScanError: the virus check keeps the file from being read (the same words as the download).
func mcpScanError(m *storage.Media) error {
	switch m.Scan {
	case storage.ScanPending:
		return errors.New("Die Datei wird noch auf Viren geprüft, bitte später erneut versuchen")
	case storage.ScanInfected:
		return errors.New("In der Datei wurde ein Virus gefunden, sie wurde gelöscht")
	case storage.ScanFailed:
		return errors.New("Die Datei konnte nicht auf Viren geprüft werden und wurde gelöscht")
	}
	return nil
}

type mcpFileText struct {
	Name     string `json:"name"`
	Size     int64  `json:"size"`
	Text     bool   `json:"text"`               // false: no text (archive, PDF …), nothing to read here
	From     int    `json:"from,omitempty"`     // number of the first line
	To       int    `json:"to,omitempty"`       // number of the last line given
	Lines    string `json:"lines,omitempty"`    // the lines, each as "<number>| <text>"
	More     bool   `json:"more,omitempty"`     // the file goes on after To
	NextFrom int    `json:"nextFrom,omitempty"` // from for the next piece when More
	Marked   string `json:"marked,omitempty"`   // the bullet's marked lines ("3-5,12")
}

func (s *Server) mcpReadNoteFile(userID string, args json.RawMessage) (any, error) {
	var a struct {
		NoteID, BulletID string
		From, Lines      int
	}
	if err := decodeArgs(args, &a); err != nil {
		return nil, err
	}
	m, b, err := s.mcpFileBullet(userID, a.NoteID, a.BulletID)
	if err != nil {
		return nil, err
	}
	if err := mcpScanError(m); err != nil {
		return nil, err
	}
	from := max(a.From, 1)
	want := a.Lines
	if want <= 0 {
		want = mcpFileDefaultLines
	}
	want = min(want, mcpFileMaxLines)
	out := mcpFileText{Name: m.Name, Size: m.Size, Marked: b.Props.Lines}
	f, err := os.Open(s.mediaPath(m))
	if err != nil {
		return nil, storage.ErrMediaNotFound
	}
	defer func() { _ = f.Close() }()
	// Text is decided by the start of the file, as for the preview
	if head := readPreview(f, m.Size, 1, 1); !head.Text {
		return out, nil
	}
	if _, err := f.Seek(0, 0); err != nil {
		return nil, storage.ErrMediaNotFound
	}
	p := scanPreview(f, from, want)
	out.Text, out.From = true, from
	var sb strings.Builder
	for i, l := range p.Lines {
		line := strconv.Itoa(from+i) + "| " + l + "\n"
		if sb.Len()+len(line) > mcpFileMaxBytes && i > 0 {
			p.More = true
			break
		}
		sb.WriteString(line)
		out.To = from + i
	}
	out.Lines = sb.String()
	if p.More || (out.To > 0 && out.To < from+len(p.Lines)-1) {
		out.More, out.NextFrom = true, out.To+1
	}
	return out, nil
}

func (s *Server) mcpAddNoteFile(ctx context.Context, userID string, actor *apiActor, args json.RawMessage) (any, error) {
	var a struct {
		NoteID, Name, Text, Data, AfterID, ParentID, Lines string
	}
	if err := decodeArgs(args, &a); err != nil {
		return nil, err
	}
	if err := s.docWritable(userID, a.NoteID); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(a.Name)
	if name == "" {
		return nil, errors.New("'name' fehlt: der Dateiname mit Endung, z. B. docker-compose.yml")
	}
	if (a.Text == "") == (a.Data == "") {
		return nil, errors.New("Genau eins angeben: 'text' (Inhalt als Text) oder 'data' (Datei als base64)")
	}
	lines, err := mcpLines(a.Lines, blockfmt.KindFile)
	if err != nil {
		return nil, err
	}
	d, err := s.noteDoc(a.NoteID)
	if err != nil {
		return nil, err
	}
	// The place is checked before the file is stored, so a wrong id leaves no file behind
	parent, key, err := bulletPlace(d, a.AfterID, a.ParentID)
	if err != nil {
		return nil, err
	}
	data := []byte(a.Text)
	if a.Data != "" {
		raw := a.Data
		if rest, ok := strings.CutPrefix(raw, "data:"); ok {
			if _, payload, found := strings.Cut(rest, ","); found {
				raw = payload
			}
		}
		raw = strings.Join(strings.Fields(raw), "")
		if data, err = base64.StdEncoding.DecodeString(raw); err != nil {
			return nil, errors.New("'data' ist kein gültiges base64")
		}
	}
	if len(data) == 0 {
		return nil, errors.New("Die Datei ist leer")
	}
	m, _, err := s.saveAttachment(userID, a.NoteID, name, bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, err
	}
	id := domain.NewID("blk")
	content := blockfmt.MediaContent(blockfmt.KindFile, m.ID, m.Name)
	op := collab.Op{OpID: domain.NewID("op"), Kind: collab.OpInsert, BlockID: id, ParentID: &parent, OrderKey: key, Type: blockfmt.KindFile, Content: &content, Props: &collab.Props{Lines: lines}}
	// Should this fail, the stored file is removed with the other unused ones after mediaGrace
	if err := s.applyNoteOpsCtx(ctx, userID, actor, a.NoteID, []collab.Op{op}); err != nil {
		return nil, err
	}
	res, err := noteResult(s, userID, a.NoteID)
	if out, ok := res.(map[string]any); ok {
		out["addedId"], out["mediaId"] = id, m.ID
		if m.Scan == storage.ScanPending {
			out["note"] = i18n.T(s.userLanguage(userID), "Die Datei wird noch auf Viren geprüft, bitte später erneut versuchen")
		}
	}
	return res, err
}
