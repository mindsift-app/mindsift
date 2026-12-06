package storage

import (
	"archive/zip"
	"bytes"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/importer"
)

// storeTestAttachment creates an attached file with its content.
func storeTestAttachment(t *testing.T, store *Store, docID, ownerID, name string, data []byte) *Media {
	t.Helper()
	m, err := store.CreateAttachment(docID, ownerID, name, int64(len(data)))
	if err != nil {
		t.Fatal(err)
	}
	_ = os.MkdirAll(filepath.Dir(store.MediaFilePath(m)), 0o755)
	if err := os.WriteFile(store.MediaFilePath(m), data, 0o644); err != nil {
		t.Fatal(err)
	}
	return m
}

// attachmentsOf: the attached files of the user's notes, by caption, with their stored name and content.
func attachmentsOf(t *testing.T, store *Store, userID string) map[string]*Media {
	t.Helper()
	docs, _ := store.GetDocuments(userID)
	out := map[string]*Media{}
	for _, d := range docs {
		for _, b := range d.Blocks {
			if b.Type != blockfmt.KindFile {
				continue
			}
			ref, ok := blockfmt.ParseMediaContent(b.Content)
			if !ok {
				t.Fatalf("file block is no media reference: %q", b.Content)
			}
			m, err := store.GetMedia(ref.ID)
			if err != nil || m.Kind != blockfmt.KindFile || m.Mime != blockfmt.AttachmentMime || m.DocID != d.ID {
				t.Fatalf("media row of %s: %+v %v", ref.ID, m, err)
			}
			out[ref.Caption] = m
		}
	}
	return out
}

func readMedia(t *testing.T, store *Store, m *Media) []byte {
	t.Helper()
	data, err := os.ReadFile(store.MediaFilePath(m))
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func TestAttachmentKeepsCleanName(t *testing.T) {
	store, anna, _ := newImportStore(t)
	doc, _ := store.CreateDocument(anna.ID, "", "Vorfall", "", "", nil, nil, false)
	m := storeTestAttachment(t, store, doc.ID, anna.ID, `C:\Logs\..\nginx error?.log`, []byte("x"))
	got, err := store.GetMedia(m.ID)
	if err != nil || got.Name != "nginx error_.log" || got.Kind != blockfmt.KindFile {
		t.Fatalf("stored attachment: %+v %v", got, err)
	}
	// On disk always .bin, whatever the name says
	if filepath.Ext(store.MediaFilePath(got)) != ".bin" || got.ArchiveName() != m.ID+".log" {
		t.Fatalf("paths: %s / %s", store.MediaFilePath(got), got.ArchiveName())
	}
}

// A backup carries attached files under their extension and a restore brings them back as files, also
// when their content looks like an image
func TestBackupZipCarriesAttachments(t *testing.T) {
	store, anna, ben := newImportStore(t)
	doc, _ := store.CreateDocument(anna.ID, "", "Vorfall", "", "", nil, nil, false)
	logData := []byte("2026-12-06 12:00:01 ERROR upstream timed out\n")
	pngAsFile := pngBytes(t, 3)
	logFile := storeTestAttachment(t, store, doc.ID, anna.ID, "nginx.log", logData)
	shot := storeTestAttachment(t, store, doc.ID, anna.ID, "fehler.png", pngAsFile)
	_, _ = store.CreateDocument(anna.ID, "", "Vorfall", "", "", []domain.DocumentBlock{
		{ID: "blk_a", Type: blockfmt.KindFile, Content: blockfmt.MediaContent(blockfmt.KindFile, logFile.ID, "nginx.log")},
		{ID: "blk_b", Type: blockfmt.KindFile, Content: blockfmt.MediaContent(blockfmt.KindFile, shot.ID, "fehler.png")},
	}, nil, false)

	exp, _ := store.ExportUserData(anna.ID)
	var buf bytes.Buffer
	if err := store.WriteBackupZip(anna.ID, exp, &buf); err != nil {
		t.Fatal(err)
	}
	zr, _ := zip.NewReader(bytes.NewReader(buf.Bytes()), int64(buf.Len()))
	var names []string
	for _, f := range zr.File {
		names = append(names, f.Name)
	}
	if all := strings.Join(names, "|"); !strings.Contains(all, "Obsidian/attachments/"+logFile.ID+".log") {
		t.Fatalf("backup must hold the log as .log: %v", names)
	}

	plan, err := importer.PlanMindSiftImport(bytes.NewReader(buf.Bytes()), int64(buf.Len()), "backup.zip")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.ApplyImport(ben.ID, plan); err != nil {
		t.Fatal(err)
	}
	got := attachmentsOf(t, store, ben.ID)
	if m := got["nginx.log"]; m == nil || m.Name != "nginx.log" || !bytes.Equal(readMedia(t, store, m), logData) {
		t.Fatalf("restored log: %+v", got)
	}
	if m := got["fehler.png"]; m == nil || !bytes.Equal(readMedia(t, store, m), pngAsFile) {
		t.Fatalf("an attached picture stays an attached file: %+v", got)
	}
}

func TestMarkdownVaultCarriesAttachments(t *testing.T) {
	store, anna, ben := newImportStore(t)
	doc, _ := store.CreateDocument(anna.ID, "", "Platzhalter", "", "", nil, nil, false)
	data := []byte("PK\x03\x04 kein echtes zip")
	m := storeTestAttachment(t, store, doc.ID, anna.ID, "configs.zip", data)
	_, _ = store.CreateDocument(anna.ID, "", "Server", "", "Arbeit", []domain.DocumentBlock{
		{ID: "blk_f", Type: blockfmt.KindFile, Content: blockfmt.MediaContent(blockfmt.KindFile, m.ID, "configs.zip")},
	}, nil, false)

	var buf bytes.Buffer
	if err := store.WriteMarkdownVault(anna.ID, &buf); err != nil {
		t.Fatal(err)
	}
	zr, _ := zip.NewReader(bytes.NewReader(buf.Bytes()), int64(buf.Len()))
	var note string
	hasFile := false
	for _, f := range zr.File {
		if f.Name == "attachments/"+m.ID+".zip" {
			hasFile = true
		}
		if f.Name == "Arbeit/Server.md" {
			rc, _ := f.Open()
			b, _ := io.ReadAll(rc)
			rc.Close()
			note = string(b)
		}
	}
	if !hasFile || !strings.Contains(note, "![configs.zip](../attachments/"+m.ID+".zip)") {
		t.Fatalf("vault: attachment %v, note:\n%s", hasFile, note)
	}
	plan, err := importer.PlanMindSiftImport(bytes.NewReader(buf.Bytes()), int64(buf.Len()), "vault.zip")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.ApplyImport(ben.ID, plan); err != nil {
		t.Fatal(err)
	}
	if got := attachmentsOf(t, store, ben.ID)["configs.zip"]; got == nil || !bytes.Equal(readMedia(t, store, got), data) {
		t.Fatalf("re-imported attachment missing: %+v", got)
	}
}

// An Obsidian vault's embedded PDF becomes an attached file; files no note shows stay out
func TestObsidianVaultFilesBecomeAttachments(t *testing.T) {
	store, _, ben := newImportStore(t)
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	add := func(name string, data []byte) {
		w, _ := zw.Create(name)
		_, _ = w.Write(data)
	}
	add("Vault/Arbeit/Handbuch.md", []byte("# Handbuch\n\n- ![[handbuch.pdf]]\n"))
	add("Vault/Anhänge/handbuch.pdf", []byte("%PDF-1.4 inhalt"))
	add("Vault/Anhänge/ungenutzt.log", []byte("nichts"))
	_ = zw.Close()
	plan, err := importer.PlanObsidianImport(bytes.NewReader(buf.Bytes()), int64(buf.Len()), "Vault.zip")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := store.ApplyImport(ben.ID, plan); err != nil {
		t.Fatal(err)
	}
	got := attachmentsOf(t, store, ben.ID)
	if m := got["handbuch.pdf"]; m == nil || m.Name != "handbuch.pdf" || string(readMedia(t, store, m)) != "%PDF-1.4 inhalt" {
		t.Fatalf("pdf attachment: %+v", got)
	}
	skipped := false
	for _, s := range plan.Skipped {
		skipped = skipped || strings.HasSuffix(s.Path, "ungenutzt.log")
	}
	if !skipped || len(got) != 1 {
		t.Fatalf("unused file must be skipped: %+v %v", plan.Skipped, got)
	}
}

// A file bullet that loses its file (no access) becomes a plain bullet with the name
func TestMediaGateDropsForeignAttachment(t *testing.T) {
	store, anna, ben := newImportStore(t)
	doc, _ := store.CreateDocument(anna.ID, "", "Privat", "", "", nil, nil, false)
	m := storeTestAttachment(t, store, doc.ID, anna.ID, "geheim.txt", []byte("x"))
	created, err := store.CreateDocument(ben.ID, "", "Fremd", "", "", []domain.DocumentBlock{
		{ID: "blk_x", Type: blockfmt.KindFile, Content: blockfmt.MediaContent(blockfmt.KindFile, m.ID, "geheim.txt")},
	}, nil, false)
	if err != nil {
		t.Fatal(err)
	}
	got, _ := store.GetDocumentByID(ben.ID, created.ID)
	if len(got.Blocks) != 1 || got.Blocks[0].Type == blockfmt.KindFile || strings.Contains(got.Blocks[0].Content, m.ID) {
		t.Fatalf("foreign attachment must be dropped: %+v", got.Blocks)
	}
}
