package api

import (
	"bufio"
	"bytes"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/go-chi/chi/v5"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/storage"
)

// The start of an attached file as text, for the preview under its bullet (FileBlock.tsx): the first
// lines of a log or a config. Only for text: the start must be valid UTF-8 without NUL bytes, anything
// else (an archive, a PDF) gets text: false. It goes out as JSON, so nothing in it is ever run or shown
// as a page; the whole file stays a download. A PDF gets pdf: true and its size: the app then loads the
// file like a download and draws its pages itself (PdfPreview.tsx, pdf.js without scripts).

const (
	previewMaxLines   = 100      // at most this many lines
	previewMaxBytes   = 64 << 10 // read from the start of the file
	previewMaxLineLen = 1000     // characters of one line (a minified JSON file is one long line)
	// A preview further down (?from=N, a marked line of a long log) scans the file line by line, at most
	// this far: lines beyond cannot be shown or marked (blockfmt.MaxMarkedLine is the line limit)
	previewScanBytes = 20 << 20
)

type attachmentPreview struct {
	Text  bool     `json:"text"`            // the file is text; false: no preview
	From  int      `json:"from,omitempty"`  // number of the first line in Lines (1-based)
	Lines []string `json:"lines,omitempty"` // its lines from From on
	More  bool     `json:"more,omitempty"`  // the file goes on after them
	PDF   bool     `json:"pdf,omitempty"`   // the file is a PDF (starts with %PDF-): no text, the app draws its pages
	Size  int64    `json:"size,omitempty"`  // with pdf: the file's size in bytes
}

// readPreview reads want lines of f (1–previewMaxLines) from line from (1-based) on. Whether the file
// is text is decided by its start: valid UTF-8 without NUL bytes in the first previewMaxBytes.
func readPreview(f io.Reader, size int64, from, want int) attachmentPreview {
	buf := make([]byte, previewMaxBytes)
	n, _ := io.ReadFull(f, buf)
	head := buf[:n]
	if bytes.HasPrefix(head, []byte("%PDF-")) {
		return attachmentPreview{PDF: true, Size: size}
	}
	if bytes.IndexByte(head, 0) >= 0 {
		return attachmentPreview{}
	}
	truncated := int64(n) < size
	if truncated {
		// The read may end inside a character
		for i := 0; i < utf8.UTFMax && len(head) > 0 && !utf8.Valid(head); i++ {
			head = head[:len(head)-1]
		}
	}
	if !utf8.Valid(head) {
		return attachmentPreview{}
	}
	if from > 1 {
		return scanPreview(io.MultiReader(bytes.NewReader(buf[:n]), f), from, want)
	}
	text := strings.TrimPrefix(strings.ReplaceAll(string(head), "\r\n", "\n"), "\ufeff")
	lines := strings.Split(text, "\n")
	if !truncated && len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1] // the file ends with a line break
	}
	out := attachmentPreview{Text: true, From: 1}
	// A last line cut off by the read is not shown as if it were whole
	complete := len(lines)
	if truncated && complete > 1 {
		complete--
	}
	if complete > want {
		complete, out.More = want, true
	} else if truncated {
		out.More = true
	}
	for _, l := range lines[:complete] {
		out.Lines = append(out.Lines, previewLine(l))
	}
	return out
}

// previewLine cuts a long line and replaces what is no UTF-8 (further down than the start that was
// checked a file may hold anything).
func previewLine(l string) string {
	l = strings.ToValidUTF8(strings.TrimSuffix(l, "\r"), "\uFFFD")
	if utf8.RuneCountInString(l) > previewMaxLineLen {
		l = string([]rune(l)[:previewMaxLineLen]) + " …"
	}
	return l
}

// scanPreview reads lines from line from on, scanning at most previewScanBytes and
// blockfmt.MaxMarkedLine lines; beyond that the answer has no lines.
func scanPreview(f io.Reader, from, want int) attachmentPreview {
	out := attachmentPreview{Text: true, From: from}
	if from > blockfmt.MaxMarkedLine {
		return out
	}
	r := bufio.NewReaderSize(io.LimitReader(f, previewScanBytes), 16<<10)
	for no := 1; ; no++ {
		line, ok := readLine(r)
		if !ok {
			return out
		}
		if no == 1 {
			line = strings.TrimPrefix(line, "\ufeff")
		}
		if no < from {
			continue
		}
		if len(out.Lines) == want || no > blockfmt.MaxMarkedLine {
			out.More = true
			return out
		}
		out.Lines = append(out.Lines, previewLine(line))
	}
}

// readLine reads one line of r without its line break, keeping at most 4 bytes per character of
// previewMaxLineLen of it (the rest is skipped). ok is false at the end of r.
func readLine(r *bufio.Reader) (string, bool) {
	var line []byte
	read := false
	for {
		part, err := r.ReadSlice('\n')
		read = read || len(part) > 0
		if room := previewMaxLineLen*utf8.UTFMax + 4 - len(line); room > 0 {
			line = append(line, part[:min(len(part), room)]...)
		}
		if err == bufio.ErrBufferFull {
			continue
		}
		if err != nil && !read {
			return "", false
		}
		return strings.TrimSuffix(string(line), "\n"), true
	}
}

// servePreview answers with the preview of an attached file m (after the access check).
func (s *Server) servePreview(w http.ResponseWriter, r *http.Request, m *storage.Media) {
	if m.Kind != blockfmt.KindFile {
		writeJSON(w, http.StatusOK, attachmentPreview{})
		return
	}
	if writeScanRefusal(w, m) {
		return
	}
	f, err := os.Open(s.mediaPath(m))
	if err != nil {
		writeError(w, http.StatusNotFound, storage.ErrMediaNotFound.Error())
		return
	}
	defer f.Close()
	want, _ := strconv.Atoi(r.URL.Query().Get("lines"))
	want = min(max(want, 1), previewMaxLines)
	from, _ := strconv.Atoi(r.URL.Query().Get("from"))
	from = max(from, 1)
	w.Header().Set("Cache-Control", "private, no-store")
	writeJSON(w, http.StatusOK, readPreview(f, m.Size, from, want))
}

// handleMediaPreview: GET /media/{id}/preview?lines=N&from=M – lines of an attached file as text.
func (s *Server) handleMediaPreview(w http.ResponseWriter, r *http.Request) {
	userID := auth.GetUserID(r.Context())
	m, err := s.store.GetMedia(chi.URLParam(r, "id"))
	if err != nil || !s.store.CanReadMedia(userID, m) {
		writeError(w, http.StatusNotFound, storage.ErrMediaNotFound.Error())
		return
	}
	s.servePreview(w, r, m)
}

// handlePublicMediaPreview: GET /public/{token}/media/{mediaId}/preview – the same on a public note.
func (s *Server) handlePublicMediaPreview(w http.ResponseWriter, r *http.Request) {
	l := s.publicLink(w, r, true)
	if l == nil {
		return
	}
	m, err := s.store.GetMedia(chi.URLParam(r, "mediaId"))
	if err != nil || !s.store.DocShowsMedia(l.DocID, m.ID) {
		writeError(w, http.StatusNotFound, storage.ErrMediaNotFound.Error())
		return
	}
	s.servePreview(w, r, m)
}

// mcpMarkedLinesMax: lines of an attached file the MCP shows under its placeholder at most (all marked
// ranges together)
const mcpMarkedLinesMax = 100

// markedFileLines reads the marked lines (Lines text) of the file a bullet of note docID shows, for the
// MCP: each line with its number ("12: …"), ranges separated by "…". "" when there is nothing to show:
// no text file, not shown by the note, not (yet) checked for viruses.
func (s *Server) markedFileLines(docID, content, lines string) string {
	ref, ok := blockfmt.ParseMediaContent(content)
	ranges, valid := blockfmt.ParseLines(lines)
	if !ok || !valid || len(ranges) == 0 {
		return ""
	}
	m, err := s.store.GetMedia(ref.ID)
	if err != nil || m.Kind != blockfmt.KindFile || m.Scan != "" || !s.store.DocShowsMedia(docID, m.ID) {
		return ""
	}
	f, err := os.Open(s.mediaPath(m))
	if err != nil {
		return ""
	}
	defer f.Close()
	var out []string
	left := mcpMarkedLinesMax
	for i, r := range ranges {
		if left <= 0 {
			out = append(out, "…")
			break
		}
		if _, err := f.Seek(0, io.SeekStart); err != nil {
			return ""
		}
		want := min(r.To-r.From+1, left, previewMaxLines)
		p := readPreview(f, m.Size, r.From, want)
		if !p.Text {
			return ""
		}
		if i > 0 {
			out = append(out, "…")
		}
		for j, l := range p.Lines {
			out = append(out, strconv.Itoa(r.From+j)+": "+l)
		}
		left -= want
	}
	return strings.Join(out, "\n")
}
