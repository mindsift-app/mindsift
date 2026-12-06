package api

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/i18n"
	"github.com/mindsift-app/mindsift/internal/storage"
)

// Images, audio and attached files in notes. Uploads need write access to the note, reading needs read
// access to a note that shows the file. Attached files are stored as sent and only ever sent back as a
// download (Content-Disposition: attachment, application/octet-stream). Files are served through the API with the normal login (the browser loads them
// with fetch and shows a blob: URL), never under a public link.

const mediaGrace = 24 * time.Hour // uploads not yet placed in a block are kept this long

func (s *Server) mediaRoot() string { return s.store.MediaRoot() }

func (s *Server) mediaPath(m *storage.Media) string { return s.store.MediaFilePath(m) }

// mediaLimit is the largest allowed file of a kind in bytes (audio: the audio settings' limit, file: the
// attachments').
func (s *Server) mediaLimit(kind string) int64 {
	switch kind {
	case "audio":
		return int64(s.audioSettings().LimitMB) << 20
	case blockfmt.KindFile:
		return int64(s.fileSettings().LimitMB) << 20
	}
	return int64(s.imageSettings().LimitMB) << 20
}

// fileSettings: whether files may be attached to notes and how large one may be; each value from its
// MEDIA_* variable if set, else from the admin (default on, 25 MB).
type fileSettings struct {
	Enabled bool `json:"enabled"`
	LimitMB int  `json:"limitMB"` // MEDIA_MAX_FILE_MB
	Scan    bool `json:"scan"`    // checked for viruses before they can be downloaded (CLAMAV_ADDRESS)
}

func (s *Server) fileSettings() fileSettings {
	out := fileSettings{true, storage.DefaultFileLimitMB, s.scanEnabled()}
	if sys, _ := s.store.GetSystemSettings(); sys != nil {
		if sys.Files != nil {
			out.Enabled = *sys.Files
		}
		if sys.FileLimitMB > 0 {
			out.LimitMB = sys.FileLimitMB
		}
	}
	if m := s.cfg.Media; m.Files != nil {
		out.Enabled = *m.Files
	}
	if s.cfg.Media.MaxFileMB > 0 {
		out.LimitMB = s.cfg.Media.MaxFileMB
	}
	out.LimitMB = s.demoCap(out.LimitMB)
	return out
}

// imageSettings: whether new images may go into notes, whether they may come from other addresses,
// and how large one may be. Each value comes from its MEDIA_* variable if set, else from the admin.
type imageSettings struct {
	Enabled  bool `json:"enabled"`
	External bool `json:"external"` // copies from other addresses (always off in the demo)
	LimitMB  int  `json:"limitMB"`  // MEDIA_MAX_IMAGE_MB
}

func (s *Server) imageSettings() imageSettings {
	out := imageSettings{true, true, storage.DefaultImageLimitMB}
	if sys, _ := s.store.GetSystemSettings(); sys != nil {
		if sys.Images != nil {
			out.Enabled = *sys.Images
		}
		if sys.ExternalImages != nil {
			out.External = *sys.ExternalImages
		}
		if sys.ImageLimitMB > 0 {
			out.LimitMB = sys.ImageLimitMB
		}
	}
	m := s.cfg.Media
	if m.Images != nil {
		out.Enabled = *m.Images
	}
	if m.ExternalImages != nil {
		out.External = *m.ExternalImages
	}
	if m.MaxImageMB > 0 {
		out.LimitMB = m.MaxImageMB
	}
	if s.cfg.DemoMode {
		out.External = false // the demo server fetches nothing for visitors
	}
	out.External = out.External && out.Enabled
	out.LimitMB = s.demoCap(out.LimitMB)
	return out
}

// mediaQuotaMB: media storage per person in MB (MEDIA_QUOTA_MB, else the admin's choice); 0 = unlimited.
func (s *Server) mediaQuotaMB() int {
	if s.cfg.Media.QuotaMB >= 0 {
		return s.cfg.Media.QuotaMB
	}
	if sys, _ := s.store.GetSystemSettings(); sys != nil && sys.MediaQuotaMB != nil {
		return *sys.MediaQuotaMB
	}
	return 0
}

var (
	errImagesOff         = errors.New("Bilder in Notizen sind auf diesem Server ausgeschaltet")
	errFilesOff          = errors.New("Dateianhänge sind auf diesem Server ausgeschaltet")
	errExternalImagesOff = errors.New("Bilder von fremden Adressen sind auf diesem Server ausgeschaltet")
)

// demoCap: in the demo no file is larger than MEDIA_DEMO_MAX_MB.
func (s *Server) demoCap(mb int) int {
	if s.cfg.DemoMode && s.cfg.Media.DemoMaxMB < mb {
		return s.cfg.Media.DemoMaxMB
	}
	return mb
}

// imageQuality: how strongly the app compresses pictures before uploading them: MEDIA_IMAGE_QUALITY if
// set, else the admin's choice (default high). Uploads through MCP or the API are stored as sent.
func (s *Server) imageQuality() string {
	if s.cfg.Media.ImageQuality != "" {
		return s.cfg.Media.ImageQuality
	}
	if sys, _ := s.store.GetSystemSettings(); sys != nil && storage.ValidImageQuality(sys.ImageQuality) {
		return sys.ImageQuality
	}
	return storage.ImageQualityHigh
}

// audioSettings: how the app records audio and how large an uploaded audio file may be. Each value
// comes from its MEDIA_AUDIO_* variable if set, else from the admin's choice.
type audioSettings struct {
	Compression string `json:"compression"` // recordings | off
	Bitrate     int    `json:"bitrate"`     // kbit/s for recordings
	LimitMB     int    `json:"limitMB"`     // every audio file, recorded or uploaded (MEDIA_MAX_AUDIO_MB)
	Uploads     bool   `json:"uploads"`     // audio files from the device allowed (else recordings only)
}

func (s *Server) audioSettings() audioSettings {
	out := audioSettings{storage.AudioCompressionRecordings, storage.DefaultAudioBitrate, storage.DefaultAudioLimitMB, true}
	if sys, _ := s.store.GetSystemSettings(); sys != nil {
		if storage.ValidAudioCompression(sys.AudioCompression) {
			out.Compression = sys.AudioCompression
		}
		if storage.ValidAudioBitrate(sys.AudioBitrate) {
			out.Bitrate = sys.AudioBitrate
		}
		if sys.AudioLimitMB > 0 {
			out.LimitMB = sys.AudioLimitMB
		}
		if sys.AudioUploads != nil {
			out.Uploads = *sys.AudioUploads
		}
	}
	m := s.cfg.Media
	if m.AudioCompression != "" {
		out.Compression = m.AudioCompression
	}
	if m.AudioBitrate > 0 {
		out.Bitrate = m.AudioBitrate
	}
	if m.MaxAudioMB > 0 {
		out.LimitMB = m.MaxAudioMB
	}
	if m.AudioUploads != nil {
		out.Uploads = *m.AudioUploads
	}
	out.LimitMB = s.demoCap(out.LimitMB)
	return out
}

var detectMedia = blockfmt.DetectMedia

// storeMedia checks limits and writes the file; size limits must have been applied while reading.
func (s *Server) storeMedia(w http.ResponseWriter, userID, docID string, data []byte, declared, sourceURL string) (*storage.Media, bool) {
	m, status, err := s.saveMedia(userID, docID, data, declared, sourceURL)
	if err != nil {
		writeErrorFrom(w, status, err)
		return nil, false
	}
	return m, true
}

// saveMedia is the one way a file gets into a note (upload, copy of an external image, MCP add_note_image):
// format detected from the content, size limit, quota, media row and file. On failure it returns the
// HTTP status and a message meant for people.
func (s *Server) saveMedia(userID, docID string, data []byte, declared, sourceURL string) (*storage.Media, int, error) {
	mimeType, kind, ok := detectMedia(data, declared)
	if !ok {
		return nil, http.StatusUnsupportedMediaType, errors.New("Nicht unterstütztes Format (Bilder: JPEG, PNG, GIF, WebP; Audio: WebM, Ogg, MP3, WAV, M4A)")
	}
	if kind == "image" && !s.imageSettings().Enabled {
		return nil, http.StatusForbidden, errImagesOff
	}
	if limit := s.mediaLimit(kind); int64(len(data)) > limit {
		return nil, http.StatusRequestEntityTooLarge, i18n.NewError("Datei zu groß (höchstens {mb} MB)", "mb", strconv.FormatInt(limit>>20, 10))
	}
	if status, err := s.checkMediaQuota(userID, int64(len(data))); err != nil {
		return nil, status, err
	}
	errSave := errors.New("Datei konnte nicht gespeichert werden")
	m, err := s.store.CreateMedia(docID, userID, kind, mimeType, int64(len(data)), sourceURL)
	if err != nil {
		slog.Error("Storing a media entry failed", "error", err)
		return nil, http.StatusInternalServerError, errSave
	}
	path := s.mediaPath(m)
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err == nil {
		err = os.WriteFile(path, data, 0o644)
		if err == nil {
			return m, 0, nil
		}
		slog.Error("Writing a media file failed", "path", path, "error", err)
	}
	logFailed("Removing the entry of a media file that was not written", s.store.DeleteMediaRow(m.ID), "id", m.ID)
	return nil, http.StatusInternalServerError, errSave
}

// checkMediaQuota: the person's media storage leaves room for size more bytes.
func (s *Server) checkMediaQuota(userID string, size int64) (int, error) {
	if quotaMB := s.mediaQuotaMB(); quotaMB > 0 {
		used, _ := s.store.MediaUsage(userID)
		if used+size > int64(quotaMB)<<20 {
			return http.StatusRequestEntityTooLarge, i18n.NewError("Speicherplatz für Medien aufgebraucht ({mb} MB)", "mb", strconv.Itoa(quotaMB))
		}
	}
	return 0, nil
}

var errSaveFile = errors.New("Datei konnte nicht gespeichert werden")

// saveAttachment stores a file attached to a note: any content, written straight from src to the media
// folder (an upload may be large), within the attachment limit and the quota. size is the size the
// upload declares; more than that is not written. On failure it returns the HTTP status and a message
// meant for people.
func (s *Server) saveAttachment(userID, docID, name string, src io.Reader, size int64) (*storage.Media, int, error) {
	if !s.fileSettings().Enabled {
		return nil, http.StatusForbidden, errFilesOff
	}
	if limit := s.mediaLimit(blockfmt.KindFile); size > limit {
		return nil, http.StatusRequestEntityTooLarge, i18n.NewError("Datei zu groß (höchstens {mb} MB)", "mb", strconv.FormatInt(limit>>20, 10))
	}
	if status, err := s.checkMediaQuota(userID, size); err != nil {
		return nil, status, err
	}
	m, err := s.store.CreateAttachment(docID, userID, name, size)
	if err != nil {
		slog.Error("Storing a media entry failed", "error", err)
		return nil, http.StatusInternalServerError, errSaveFile
	}
	path := s.mediaPath(m)
	if err := writeAttachment(path, src, size); err != nil {
		slog.Error("Writing an attached file failed", "path", path, "error", err)
		_ = os.Remove(path)
		logFailed("Removing the entry of a media file that was not written", s.store.DeleteMediaRow(m.ID), "id", m.ID)
		return nil, http.StatusInternalServerError, errSaveFile
	}
	// With clamd the file waits for its virus check before anyone can download it (clamav.go)
	if s.scanEnabled() {
		if err := s.store.MarkMediaPending(m.ID); err != nil {
			slog.Error("Queueing a virus check failed", "id", m.ID, "error", err)
			_ = os.Remove(path)
			logFailed("Removing the entry of a media file that was not queued", s.store.DeleteMediaRow(m.ID), "id", m.ID)
			return nil, http.StatusInternalServerError, errSaveFile
		}
		m.Scan = storage.ScanPending
		s.wakeScans()
	}
	return m, 0, nil
}

// writeAttachment copies exactly size bytes from src to a new file at path.
func writeAttachment(path string, src io.Reader, size int64) error {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return err
	}
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
	if err != nil {
		return err
	}
	n, err := io.Copy(f, io.LimitReader(src, size))
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil && n != size {
		err = io.ErrUnexpectedEOF
	}
	return err
}

func mediaResponse(m *storage.Media) map[string]any {
	out := map[string]any{"id": m.ID, "kind": m.Kind, "mime": m.Mime, "size": m.Size, "url": "/api/v1/media/" + m.ID}
	if m.Name != "" {
		out["name"] = m.Name
	}
	if m.Scan != "" {
		out["scan"] = m.Scan
	}
	return out
}

// writeScanRefusal answers for an attached file that cannot be downloaded because of its virus check:
// 409 file_scanning while it waits, 410 file_infected or file_unchecked once it is gone. false: the file
// may be sent.
func writeScanRefusal(w http.ResponseWriter, m *storage.Media) bool {
	switch m.Scan {
	case storage.ScanPending:
		writeErrorCode(w, http.StatusConflict, "file_scanning", "Die Datei wird noch auf Viren geprüft")
	case storage.ScanInfected:
		writeErrorCode(w, http.StatusGone, "file_infected", "In der Datei wurde ein Virus gefunden, sie wurde gelöscht")
	case storage.ScanFailed:
		writeErrorCode(w, http.StatusGone, "file_unchecked", "Die Datei konnte nicht auf Viren geprüft werden und wurde gelöscht")
	default:
		return false
	}
	return true
}

// handleMediaStatus: GET /media/{id}/status – the virus check of an attached file ({scan, detail}; scan
// "" when it can be downloaded), for the bullet that shows it. Same access as the file.
func (s *Server) handleMediaStatus(w http.ResponseWriter, r *http.Request) {
	userID := auth.GetUserID(r.Context())
	m, err := s.store.GetMedia(chi.URLParam(r, "id"))
	if err != nil || !s.store.CanReadMedia(userID, m) {
		writeError(w, http.StatusNotFound, storage.ErrMediaNotFound.Error())
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, map[string]string{"scan": m.Scan, "detail": m.ScanDetail})
}

// handleAdminClamAV: GET /admin/clamav – whether clamd (CLAMAV_ADDRESS) answers, its version and how many
// files wait for their check.
func (s *Server) handleAdminClamAV(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, s.clamavStatus(r.Context()))
}

// handleUploadMedia: POST /documents/{id}/media (multipart, field "file"); with the field kind=file the
// upload is an attached file (any content, kept under its name), else an image or recording.
func (s *Server) handleUploadMedia(w http.ResponseWriter, r *http.Request) {
	docID := chi.URLParam(r, "id")
	userID, ok := s.requireDocEdit(w, r, docID)
	if !ok {
		return
	}
	allowLongTransfer(w)
	file, header, err := r.FormFile("file")
	if err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			writeError(w, http.StatusRequestEntityTooLarge, "Datei zu groß")
			return
		}
		writeError(w, http.StatusBadRequest, "Keine Datei im Feld \"file\"")
		return
	}
	defer file.Close()
	if r.FormValue("kind") == blockfmt.KindFile {
		if header.Size <= 0 {
			writeError(w, http.StatusBadRequest, "Datei konnte nicht gelesen werden")
			return
		}
		m, status, err := s.saveAttachment(userID, docID, header.Filename, file, header.Size)
		if err != nil {
			writeErrorFrom(w, status, err)
			return
		}
		writeJSON(w, http.StatusCreated, mediaResponse(m))
		return
	}
	data, err := io.ReadAll(file)
	if err != nil || len(data) == 0 {
		writeError(w, http.StatusBadRequest, "Datei konnte nicht gelesen werden")
		return
	}
	// Audio files from the device only while uploads are allowed (the size limit holds for recordings
	// too, see saveMedia). Which one it is the app says (source=recording); a client may claim a
	// recording, but never gets past the limit.
	if _, kind, ok := detectMedia(data, header.Header.Get("Content-Type")); ok && kind == "audio" {
		if !s.audioSettings().Uploads && r.FormValue("source") != "recording" {
			writeError(w, http.StatusForbidden, "Audiodateien hochladen ist auf diesem Server ausgeschaltet")
			return
		}
	}
	if m, ok := s.storeMedia(w, userID, docID, data, header.Header.Get("Content-Type"), ""); ok {
		writeJSON(w, http.StatusCreated, mediaResponse(m))
	}
}

// handleFetchMedia: POST /documents/{id}/media/fetch {url} copies an external image, so readers of the
// note do not contact the other server and the image stays when it disappears there. With
// "download": true the image is only handed to the app, which compresses it and uploads it like a
// picture of its own (nothing is stored here).
func (s *Server) handleFetchMedia(w http.ResponseWriter, r *http.Request) {
	docID := chi.URLParam(r, "id")
	userID, ok := s.requireDocEdit(w, r, docID)
	if !ok {
		return
	}
	if img := s.imageSettings(); !img.Enabled || !img.External {
		writeErrorFrom(w, http.StatusForbidden, map[bool]error{true: errExternalImagesOff, false: errImagesOff}[img.Enabled])
		return
	}
	var req struct {
		URL      string `json:"url"`
		Download bool   `json:"download"`
	}
	if !decodeJSON(w, r, &req) {
		return
	}
	if strings.TrimSpace(req.URL) == "" {
		writeError(w, http.StatusBadRequest, "Bild-URL erforderlich")
		return
	}
	src := strings.TrimSpace(req.URL)
	data, status, err := s.fetchExternalImage(r.Context(), src)
	if err != nil {
		writeErrorFrom(w, status, err)
		return
	}
	if req.Download {
		mimeType, _, _ := detectMedia(data, "")
		w.Header().Set("Content-Type", mimeType)
		w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(data)
		return
	}
	if m, ok := s.storeMedia(w, userID, docID, data, "", src); ok {
		writeJSON(w, http.StatusCreated, mediaResponse(m))
	}
}

// mediaFetchClient: the client external images are copied with; the guard refuses the server's own
// network at connect time (DNS tricks, redirects). Tests replace it to reach a local TLS server.
var mediaFetchClient = func() *http.Client { return guardedClient(false) }

// fetchExternalImage loads an image from an https address outside the server's own network (same
// protection as alarm webhooks) within the image size limit; on failure it returns the HTTP status and a
// message meant for people. Used by the copy in the editor and by MCP add_note_image.
func (s *Server) fetchExternalImage(ctx context.Context, src string) ([]byte, int, error) {
	if err := validateWebhookURL(src, false, false); err != nil {
		return nil, http.StatusBadRequest, err
	}
	limit := s.mediaLimit("image")
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodGet, src, nil)
	if err != nil {
		return nil, http.StatusBadRequest, errors.New("Ungültige URL")
	}
	httpReq.Header.Set("Accept", "image/*")
	httpReq.Header.Set("User-Agent", "MindSift (image copy)")
	resp, err := mediaFetchClient().Do(httpReq)
	if err != nil {
		return nil, http.StatusBadGateway, errors.New("Bild konnte nicht geladen werden")
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, http.StatusBadGateway, i18n.NewError("Bild konnte nicht geladen werden (HTTP {status})", "status", strconv.Itoa(resp.StatusCode))
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, limit+1))
	if err != nil {
		return nil, http.StatusBadGateway, errors.New("Bild konnte nicht geladen werden")
	}
	if int64(len(data)) > limit {
		return nil, http.StatusRequestEntityTooLarge, i18n.NewError("Bild zu groß (höchstens {mb} MB)", "mb", strconv.FormatInt(limit>>20, 10))
	}
	if _, kind, ok := detectMedia(data, ""); !ok || kind != "image" {
		return nil, http.StatusUnsupportedMediaType, errors.New("Unter dieser Adresse liegt kein Bild (JPEG, PNG, GIF, WebP)")
	}
	return data, 0, nil
}

// handleGetMedia: GET /media/{id} with range requests (seeking in audio). Readable for whoever may read
// the note the file was uploaded to or a note that shows it (storage.CanReadMedia).
func (s *Server) handleGetMedia(w http.ResponseWriter, r *http.Request) {
	userID := auth.GetUserID(r.Context())
	m, err := s.store.GetMedia(chi.URLParam(r, "id"))
	if err != nil || !s.store.CanReadMedia(userID, m) {
		writeError(w, http.StatusNotFound, storage.ErrMediaNotFound.Error())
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
	// The content of an ID never changes; the login is checked on every request anyway
	w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
	s.serveMediaFile(w, r, m, f)
}

// serveMediaFile sends an opened file with range requests (seeking in audio) under a strict CSP. An
// attached file always goes out as a download of bytes, never as something the browser would show.
func (s *Server) serveMediaFile(w http.ResponseWriter, r *http.Request, m *storage.Media, f *os.File) {
	allowLongTransfer(w)
	w.Header().Set("Content-Type", m.Mime)
	if m.Kind == blockfmt.KindFile {
		w.Header().Set("Content-Type", blockfmt.AttachmentMime)
		w.Header().Set("Content-Disposition", attachmentDisposition(m.Name))
	}
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; sandbox")
	created, _ := time.Parse(time.RFC3339, m.CreatedAt)
	http.ServeContent(w, r, "", created, f)
}

// compactMedia deletes files no block mentions any more (after the grace time) and their folders.
func (s *Server) compactMedia(now time.Time) {
	orphans, err := s.store.UnreferencedMedia(now.Add(-mediaGrace))
	if err != nil {
		slog.Error("Cleaning up media files failed", "error", err)
		return
	}
	for i := range orphans {
		m := &orphans[i]
		if err := os.Remove(s.mediaPath(m)); err != nil && !os.IsNotExist(err) {
			slog.Warn("Deleting a media file failed", "id", m.ID, "error", err)
			continue
		}
		logFailed("Removing the entry of a deleted media file", s.store.DeleteMediaRow(m.ID), "id", m.ID)
		_ = os.Remove(filepath.Dir(s.mediaPath(m))) // only succeeds when the folder is empty
	}
	if len(orphans) > 0 {
		slog.Info("Unused media files deleted", "count", len(orphans))
	}
}

// bodyLimit for uploads: the largest kind plus room for the multipart envelope
func (s *Server) mediaUploadLimit() int64 {
	return max(s.mediaLimit("image"), s.mediaLimit("audio"), s.mediaLimit(blockfmt.KindFile)) + 1<<20
}

// attachmentDisposition: Content-Disposition for the download of an attached file under its name (an
// ASCII fallback and the UTF-8 name, RFC 6266).
func attachmentDisposition(name string) string {
	name = blockfmt.CleanFileName(name)
	if v := mime.FormatMediaType("attachment", map[string]string{"filename": name}); v != "" {
		return v
	}
	return `attachment; filename="datei"`
}
