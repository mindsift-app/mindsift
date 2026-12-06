package api

import (
	"bufio"
	"bytes"
	"context"
	"encoding/binary"
	"encoding/json"
	"io"
	"net"
	"net/http"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/storage"
)

// fakeClamd answers like clamd: PING, VERSION and INSTREAM (a stream containing "EICAR" is a virus, one
// larger than maxStream is over its limit). Returns its address.
func fakeClamd(t *testing.T, maxStream int) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	go func() {
		for {
			conn, err := ln.Accept()
			if err != nil {
				return
			}
			go func(c net.Conn) {
				defer c.Close()
				r := bufio.NewReader(c)
				cmd, err := r.ReadString(0)
				if err != nil {
					return
				}
				switch strings.TrimRight(cmd, "\x00") {
				case "zPING":
					_, _ = c.Write([]byte("PO" + "NG\x00")) // clamd's answer (split: not a realtime event)
				case "zVERSION":
					_, _ = c.Write([]byte("ClamAV 1.4.3/27480/Sat Dec  5 08:00:00 2026\x00"))
				case "zINSTREAM":
					var data []byte
					for {
						var size [4]byte
						if _, err := io.ReadFull(r, size[:]); err != nil {
							return
						}
						n := binary.BigEndian.Uint32(size[:])
						if n == 0 {
							break
						}
						chunk := make([]byte, n)
						if _, err := io.ReadFull(r, chunk); err != nil {
							return
						}
						data = append(data, chunk...)
						if len(data) > maxStream {
							_, _ = c.Write([]byte("INSTREAM size limit exceeded. ERROR\x00"))
							return
						}
					}
					if bytes.Contains(data, []byte("EICAR")) {
						_, _ = c.Write([]byte("stream: Eicar-Test-Signature FOUND\x00"))
					} else {
						_, _ = c.Write([]byte("stream: OK\x00"))
					}
				}
			}(conn)
		}
	}()
	return ln.Addr().String()
}

// closedAddress: an address nothing listens on
func closedAddress(t *testing.T) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	addr := ln.Addr().String()
	ln.Close()
	return addr
}

// runDueScans does what the worker does once
func runDueScans(t *testing.T, srv *Server, now time.Time) {
	t.Helper()
	due, err := srv.store.DueMediaScans(now, 100)
	if err != nil {
		t.Fatal(err)
	}
	for i := range due {
		srv.scanAttachment(context.Background(), &due[i], now)
	}
}

func uploadedID(t *testing.T, body []byte) (id, scan string) {
	t.Helper()
	var up struct{ ID, Scan string }
	if err := json.Unmarshal(body, &up); err != nil || up.ID == "" {
		t.Fatalf("upload answer: %s", body)
	}
	return up.ID, up.Scan
}

func TestAttachmentVirusCheck(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	srv.cfg.ClamAVAddress = fakeClamd(t, 1<<20)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", nil, nil, false)
	code := func(path string) (int, string) {
		rec := sessionCall(router, "GET", path, token, "", "")
		var e struct{ Code string }
		_ = json.Unmarshal(rec.Body.Bytes(), &e)
		return rec.Code, e.Code
	}

	// Waits for its check: not downloadable yet, the status says so
	rec := attachmentUpload(t, router, token, doc.ID, "nginx.log", []byte("upstream timed out\n"))
	clean, scan := uploadedID(t, rec.Body.Bytes())
	if rec.Code != http.StatusCreated || scan != storage.ScanPending {
		t.Fatalf("upload: %d %s", rec.Code, rec.Body.String())
	}
	if st, c := code("/api/v1/media/" + clean); st != http.StatusConflict || c != "file_scanning" {
		t.Fatalf("before the check: %d %s", st, c)
	}
	var status map[string]string
	_ = json.Unmarshal(sessionCall(router, "GET", "/api/v1/media/"+clean+"/status", token, "", "").Body.Bytes(), &status)
	if status["scan"] != storage.ScanPending {
		t.Fatalf("status: %v", status)
	}

	// A virus: deleted, the bullet's file says why
	rec = attachmentUpload(t, router, token, doc.ID, "eicar.com", []byte(`X5O!P%@AP[4\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*`))
	infected, _ := uploadedID(t, rec.Body.Bytes())
	// Larger than clamd's StreamMaxLength: clamd will never check it
	rec = attachmentUpload(t, router, token, doc.ID, "gross.bin", make([]byte, 1<<20+10))
	tooLarge, _ := uploadedID(t, rec.Body.Bytes())

	runDueScans(t, srv, time.Now())
	if rec := sessionCall(router, "GET", "/api/v1/media/"+clean, token, "", ""); rec.Code != http.StatusOK || rec.Body.String() != "upstream timed out\n" {
		t.Fatalf("clean file: %d", rec.Code)
	}
	if st, c := code("/api/v1/media/" + infected); st != http.StatusGone || c != "file_infected" {
		t.Fatalf("infected: %d %s", st, c)
	}
	m, _ := store.GetMedia(infected)
	if _, err := os.Stat(srv.mediaPath(m)); !os.IsNotExist(err) || m.ScanDetail != "Eicar-Test-Signature" {
		t.Fatalf("infected file must be gone: %v %+v", err, m)
	}
	if st, c := code("/api/v1/media/" + tooLarge); st != http.StatusGone || c != "file_unchecked" {
		t.Fatalf("too large for clamd: %d %s", st, c)
	}

	// The administration sees clamd answer
	st := srv.clamavStatus(context.Background())
	if !st.Configured || !st.Reachable || !strings.HasPrefix(st.Version, "ClamAV 1.4.3") || st.Pending != 0 {
		t.Fatalf("admin status: %+v", st)
	}
}

func TestAttachmentVirusCheckRetriesAndGivesUp(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	srv.cfg.ClamAVAddress = closedAddress(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", nil, nil, false)
	rec := attachmentUpload(t, router, token, doc.ID, "x.log", []byte("x"))
	id, _ := uploadedID(t, rec.Body.Bytes())

	// clamd does not answer: tried again later, still waiting
	now := time.Now()
	runDueScans(t, srv, now)
	m, _ := store.GetMedia(id)
	if m.Scan != storage.ScanPending || m.ScanTries != 1 {
		t.Fatalf("after an unreachable clamd: %+v", m)
	}
	if due, _ := store.DueMediaScans(now, 10); len(due) != 0 {
		t.Fatal("the retry must wait")
	}
	if next := store.NextMediaScanAt(); next.Before(now.Add(20 * time.Second)) {
		t.Fatalf("next try too early: %v", next)
	}
	if st := srv.clamavStatus(context.Background()); !st.Configured || st.Reachable || st.Pending != 1 {
		t.Fatalf("admin status: %+v", st)
	}

	// Still no answer after scanGiveUp: the unchecked file is deleted
	runDueScans(t, srv, now.Add(scanGiveUp+time.Minute))
	m, _ = store.GetMedia(id)
	if m.Scan != storage.ScanFailed || m.ScanDetail != "unreachable" {
		t.Fatalf("given up: %+v", m)
	}
	if rec := sessionCall(router, "GET", "/api/v1/media/"+id, token, "", ""); rec.Code != http.StatusGone {
		t.Fatalf("given up file: want 410, got %d", rec.Code)
	}

	// Images are never checked
	if rec := mediaUpload(t, router, token, doc.ID, tinyPNG(t, 0), "image/png"); rec.Code != http.StatusCreated || strings.Contains(rec.Body.String(), "scan") {
		t.Fatalf("image upload: %d %s", rec.Code, rec.Body.String())
	}
}

// Without CLAMAV_ADDRESS the files still waiting from an earlier configuration become downloadable
func TestAttachmentScansReleasedWithoutClamd(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	doc, _ := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", nil, nil, false)
	rec := attachmentUpload(t, router, token, doc.ID, "x.log", []byte("x"))
	id, scan := uploadedID(t, rec.Body.Bytes())
	if scan != "" {
		t.Fatalf("without clamd nothing waits: %s", scan)
	}
	if err := store.MarkMediaPending(id); err != nil {
		t.Fatal(err)
	}
	srv.releasePendingScans() // what the start does without CLAMAV_ADDRESS
	if rec := sessionCall(router, "GET", "/api/v1/media/"+id, token, "", ""); rec.Code != http.StatusOK {
		t.Fatalf("released: %d", rec.Code)
	}
}
