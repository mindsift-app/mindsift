package api

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/auth"
)

func TestReadPreview(t *testing.T) {
	t.Parallel()
	read := func(s string, want int) attachmentPreview {
		return readPreview(strings.NewReader(s), int64(len(s)), want)
	}
	if p := read("eins\r\nzwei\ndrei\nvier\n", 3); !p.Text || strings.Join(p.Lines, "|") != "eins|zwei|drei" || !p.More {
		t.Fatalf("first three of four: %+v", p)
	}
	if p := read("eins\nzwei\n", 3); strings.Join(p.Lines, "|") != "eins|zwei" || p.More {
		t.Fatalf("a short file ending with a line break: %+v", p)
	}
	if p := read("\ufeffmit BOM", 3); strings.Join(p.Lines, "|") != "mit BOM" {
		t.Fatalf("BOM: %+v", p)
	}
	if p := read("PK\x03\x04\x00\x00binär", 3); p.Text || len(p.Lines) > 0 {
		t.Fatalf("binary: %+v", p)
	}
	if p := read("\xff\xfeLatin-1 \xe4", 3); p.Text {
		t.Fatalf("not UTF-8: %+v", p)
	}
	if p := read(strings.Repeat("x", 3000), 3); len([]rune(p.Lines[0])) != previewMaxLineLen+2 {
		t.Fatalf("long line cut: %d", len(p.Lines[0]))
	}
	// Larger than what is read: a cut character and the cut last line are left out, more is set
	big := strings.Repeat("Zeile mit ä\n", previewMaxBytes/10)
	p := readPreview(strings.NewReader(big), int64(len(big)), previewMaxLines)
	if !p.Text || len(p.Lines) != previewMaxLines || !p.More {
		t.Fatalf("big file: text %v, %d lines, more %v", p.Text, len(p.Lines), p.More)
	}
}

func TestAttachmentPreviewAPI(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", nil, nil, false)
	preview := func(id, lines, tok string) (int, attachmentPreview) {
		rec := sessionCall(router, "GET", "/api/v1/media/"+id+"/preview?lines="+lines, tok, "", "")
		var p attachmentPreview
		_ = json.Unmarshal(rec.Body.Bytes(), &p)
		return rec.Code, p
	}
	logID, _ := uploadedID(t, attachmentUpload(t, router, token, doc.ID, "nginx.log", []byte("<script>alert(1)</script>\nzwei\ndrei\nvier\n")).Body.Bytes())
	if code, p := preview(logID, "3", token); code != http.StatusOK || !p.Text || p.Lines[0] != "<script>alert(1)</script>" || len(p.Lines) != 3 || !p.More {
		t.Fatalf("log preview: %d %+v", code, p)
	}
	rec := sessionCall(router, "GET", "/api/v1/media/"+logID+"/preview?lines=500", token, "", "")
	if !strings.HasPrefix(rec.Header().Get("Content-Type"), "application/json") {
		t.Fatalf("preview type: %s", rec.Header().Get("Content-Type"))
	}
	zipID, _ := uploadedID(t, attachmentUpload(t, router, token, doc.ID, "a.zip", append([]byte("PK\x03\x04"), bytes.Repeat([]byte{0}, 20)...)).Body.Bytes())
	if code, p := preview(zipID, "3", token); code != http.StatusOK || p.Text {
		t.Fatalf("zip preview: %d %+v", code, p)
	}
	// Images have none, strangers see nothing
	img := mediaUpload(t, router, token, doc.ID, tinyPNG(t, 0), "image/png")
	imgID, _ := uploadedID(t, img.Body.Bytes())
	if _, p := preview(imgID, "3", token); p.Text {
		t.Fatalf("image preview: %+v", p)
	}
	_, strangerToken := newTestUser(t, store, "fremd@example.com")
	if code, _ := preview(logID, "3", strangerToken); code != http.StatusNotFound {
		t.Fatalf("stranger: %d", code)
	}
}
