package api

import (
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
// as a page; the whole file stays a download.

const (
	previewMaxLines   = 100      // at most this many lines
	previewMaxBytes   = 64 << 10 // read from the start of the file
	previewMaxLineLen = 1000     // characters of one line (a minified JSON file is one long line)
)

type attachmentPreview struct {
	Text  bool     `json:"text"`            // the file is text; false: no preview
	Lines []string `json:"lines,omitempty"` // its first lines
	More  bool     `json:"more,omitempty"`  // the file goes on after them
}

// readPreview reads the first lines of f (want: how many, 1–previewMaxLines).
func readPreview(f io.Reader, size int64, want int) attachmentPreview {
	buf := make([]byte, previewMaxBytes)
	n, _ := io.ReadFull(f, buf)
	head := buf[:n]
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
	text := strings.TrimPrefix(strings.ReplaceAll(string(head), "\r\n", "\n"), "\ufeff")
	lines := strings.Split(text, "\n")
	if !truncated && len(lines) > 0 && lines[len(lines)-1] == "" {
		lines = lines[:len(lines)-1] // the file ends with a line break
	}
	out := attachmentPreview{Text: true}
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
		if utf8.RuneCountInString(l) > previewMaxLineLen {
			l = string([]rune(l)[:previewMaxLineLen]) + " …"
		}
		out.Lines = append(out.Lines, l)
	}
	return out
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
	w.Header().Set("Cache-Control", "private, no-store")
	writeJSON(w, http.StatusOK, readPreview(f, m.Size, want))
}

// handleMediaPreview: GET /media/{id}/preview?lines=N – the first lines of an attached file as text.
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
