package api

import (
	"bytes"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/domain"
)

func attachmentUpload(t *testing.T, router http.Handler, token, docID, name string, data []byte) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	_ = mw.WriteField("kind", "file")
	fw, _ := mw.CreateFormFile("file", name)
	_, _ = fw.Write(data)
	_ = mw.Close()
	req := httptest.NewRequest("POST", "/api/v1/documents/"+docID+"/media", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

// Any file can be attached and only ever comes back as a download of bytes under its cleaned name
func TestAttachmentUploadAndDownload(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", nil, nil, false)

	html := []byte("<html><script>alert(document.cookie)</script></html>")
	rec := attachmentUpload(t, router, token, doc.ID, `..\..\böser "bericht".html`, html)
	if rec.Code != http.StatusCreated {
		t.Fatalf("upload: %d %s", rec.Code, rec.Body.String())
	}
	var up struct{ ID, Kind, Mime, Name, URL string }
	_ = json.Unmarshal(rec.Body.Bytes(), &up)
	if up.Kind != blockfmt.KindFile || up.Mime != blockfmt.AttachmentMime || up.Name != "böser _bericht_.html" {
		t.Fatalf("unexpected upload answer: %+v", up)
	}
	get := sessionCall(router, "GET", up.URL, token, "", "")
	h := get.Header()
	if get.Code != http.StatusOK || !bytes.Equal(get.Body.Bytes(), html) {
		t.Fatalf("read back: %d", get.Code)
	}
	if h.Get("Content-Type") != "application/octet-stream" || h.Get("X-Content-Type-Options") != "nosniff" ||
		!strings.Contains(h.Get("Content-Security-Policy"), "sandbox") ||
		!strings.HasPrefix(h.Get("Content-Disposition"), "attachment;") || !strings.Contains(h.Get("Content-Disposition"), "filename*=utf-8''b%C3%B6ser") {
		t.Fatalf("download headers: %v", h)
	}
	// A picture attached as a file stays a file
	if rec := attachmentUpload(t, router, token, doc.ID, "bild.png", tinyPNG(t, 0)); rec.Code != http.StatusCreated || !strings.Contains(rec.Body.String(), `"kind":"file"`) {
		t.Fatalf("png as file: %d %s", rec.Code, rec.Body.String())
	}
	// Someone without access reads nothing and attaches nothing
	_, strangerToken := newTestUser(t, store, "fremd@example.com")
	if rec := sessionCall(router, "GET", up.URL, strangerToken, "", ""); rec.Code != http.StatusNotFound {
		t.Fatalf("stranger read: want 404, got %d", rec.Code)
	}
	if rec := attachmentUpload(t, router, strangerToken, doc.ID, "x.txt", []byte("x")); rec.Code != http.StatusNotFound {
		t.Fatalf("stranger upload: want 404, got %d", rec.Code)
	}
	if rec := attachmentUpload(t, router, token, doc.ID, "leer.txt", nil); rec.Code != http.StatusBadRequest {
		t.Fatalf("empty file: want 400, got %d", rec.Code)
	}
}

func TestAttachmentLimitsAndSwitches(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Grenzen", "", "", nil, nil, false)

	// The status tells the app: on by default, 25 MB
	var st struct {
		Files fileSettings `json:"files"`
	}
	_ = json.Unmarshal(sessionCall(router, "GET", "/api/v1/auth/status", token, "", "").Body.Bytes(), &st)
	if !st.Files.Enabled || st.Files.LimitMB != 25 {
		t.Fatalf("default file settings: %+v", st.Files)
	}

	// The admin's limit and switch
	one := 1
	off := false
	if err := store.UpdateSystemSettings(&domain.SystemSettings{FileLimitMB: one}); err != nil {
		t.Fatal(err)
	}
	if rec := attachmentUpload(t, router, token, doc.ID, "gross.bin", make([]byte, 1<<20+1)); rec.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("over the limit: want 413, got %d %s", rec.Code, rec.Body.String())
	}
	if rec := attachmentUpload(t, router, token, doc.ID, "ok.bin", make([]byte, 1<<20)); rec.Code != http.StatusCreated {
		t.Fatalf("at the limit: want 201, got %d %s", rec.Code, rec.Body.String())
	}
	if err := store.UpdateSystemSettings(&domain.SystemSettings{Files: &off}); err != nil {
		t.Fatal(err)
	}
	if rec := attachmentUpload(t, router, token, doc.ID, "aus.txt", []byte("x")); rec.Code != http.StatusForbidden {
		t.Fatalf("switched off: want 403, got %d", rec.Code)
	}

	// MEDIA_FILES wins over the admin and locks the setting
	on := true
	srv.cfg.Media.Files, srv.cfg.Media.MaxFileMB = &on, 2
	if rec := attachmentUpload(t, router, token, doc.ID, "an.txt", []byte("x")); rec.Code != http.StatusCreated {
		t.Fatalf("on by environment: want 201, got %d", rec.Code)
	}
	if fs := srv.fileSettings(); !fs.Enabled || fs.LimitMB != 2 {
		t.Fatalf("environment: %+v", fs)
	}
	sys, _ := store.GetSystemSettings()
	admin := srv.settingsForBrowser(sys)
	if !admin.FilesViaEnv || !admin.FileLimitMBViaEnv || admin.FileLimitMB != 2 {
		t.Fatalf("admin view: via env %v %v, %d", admin.FilesViaEnv, admin.FileLimitMBViaEnv, admin.FileLimitMB)
	}
	// In the demo no attachment is larger than MEDIA_DEMO_MAX_MB
	srv.cfg.DemoMode, srv.cfg.Media.DemoMaxMB = true, 1
	if fs := srv.fileSettings(); fs.LimitMB != 1 {
		t.Fatalf("demo cap: %+v", fs)
	}
}
