package api

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/blockfmt"
)

func TestReadPreview(t *testing.T) {
	t.Parallel()
	read := func(s string, want int) attachmentPreview {
		return readPreview(strings.NewReader(s), int64(len(s)), 1, want)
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
	// A PDF is no text but says so, with its size (an all-ASCII PDF too); a log mentioning one is text
	if p := read("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", 3); p.Text || !p.PDF || p.Size != 29 || len(p.Lines) > 0 {
		t.Fatalf("pdf: %+v", p)
	}
	if p := read("Datei %PDF-1.4 erhalten\n", 3); !p.Text || p.PDF {
		t.Fatalf("log mentioning a pdf: %+v", p)
	}
	if p := read(strings.Repeat("x", 3000), 3); len([]rune(p.Lines[0])) != previewMaxLineLen+2 {
		t.Fatalf("long line cut: %d", len(p.Lines[0]))
	}
	// Larger than what is read: a cut character and the cut last line are left out, more is set
	big := strings.Repeat("Zeile mit ä\n", previewMaxBytes/10)
	p := readPreview(strings.NewReader(big), int64(len(big)), 1, previewMaxLines)
	if !p.Text || len(p.Lines) != previewMaxLines || !p.More {
		t.Fatalf("big file: text %v, %d lines, more %v", p.Text, len(p.Lines), p.More)
	}
}

func TestReadPreviewFrom(t *testing.T) {
	t.Parallel()
	var sb strings.Builder
	for i := 1; i <= 30000; i++ {
		fmt.Fprintf(&sb, "Zeile %d\r\n", i)
	}
	big := sb.String() // far beyond the 64 KB read for the start
	read := func(from, want int) attachmentPreview {
		return readPreview(strings.NewReader(big), int64(len(big)), from, want)
	}
	if p := read(20000, 3); !p.Text || p.From != 20000 || strings.Join(p.Lines, "|") != "Zeile 20000|Zeile 20001|Zeile 20002" || !p.More {
		t.Fatalf("from 20000: %+v", p)
	}
	if p := read(29999, 5); strings.Join(p.Lines, "|") != "Zeile 29999|Zeile 30000" || p.More {
		t.Fatalf("at the end: %+v", p)
	}
	if p := read(40000, 3); !p.Text || len(p.Lines) != 0 || p.More {
		t.Fatalf("beyond the end: %+v", p)
	}
	if p := read(blockfmt.MaxMarkedLine+1, 3); len(p.Lines) != 0 {
		t.Fatalf("beyond the line limit: %+v", p)
	}
	// A long line further down is cut like one at the start; a last line without a line break counts
	long := "eins\nzwei\n" + strings.Repeat("ü", 50000) + "\nletzte"
	p := readPreview(strings.NewReader(long), int64(len(long)), 3, 5)
	if len(p.Lines) != 2 || len([]rune(p.Lines[0])) != previewMaxLineLen+2 || p.Lines[1] != "letzte" || p.More {
		t.Fatalf("long line: %d lines, more %v", len(p.Lines), p.More)
	}
	if p := readPreview(strings.NewReader("PK\x03\x04\x00binär"), 10, 5, 3); p.Text {
		t.Fatalf("binary from 5: %+v", p)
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
	previewFrom := func(id, from, lines, tok string) (int, attachmentPreview) {
		rec := sessionCall(router, "GET", "/api/v1/media/"+id+"/preview?from="+from+"&lines="+lines, tok, "", "")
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
	if _, p := previewFrom(logID, "3", "2", token); p.From != 3 || strings.Join(p.Lines, "|") != "drei|vier" || p.More {
		t.Fatalf("from 3: %+v", p)
	}
	zipID, _ := uploadedID(t, attachmentUpload(t, router, token, doc.ID, "a.zip", append([]byte("PK\x03\x04"), bytes.Repeat([]byte{0}, 20)...)).Body.Bytes())
	if code, p := preview(zipID, "3", token); code != http.StatusOK || p.Text {
		t.Fatalf("zip preview: %d %+v", code, p)
	}
	pdfID, _ := uploadedID(t, attachmentUpload(t, router, token, doc.ID, "bericht.pdf", append([]byte("%PDF-1.7\n%\xe2\xe3\xcf\xd3\n"), bytes.Repeat([]byte{0}, 20)...)).Body.Bytes())
	if code, p := preview(pdfID, "3", token); code != http.StatusOK || p.Text || !p.PDF || p.Size != 35 {
		t.Fatalf("pdf preview: %d %+v", code, p)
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
