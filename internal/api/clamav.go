package api

import (
	"bufio"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net"
	"os"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/storage"
)

// Virus check of files attached to notes through clamd (CLAMAV_ADDRESS). An upload is stored at once and
// marked pending; until clamd has checked it nobody can download it (409 file_scanning). A clean file
// becomes downloadable, a file clamd finds something in is deleted (410 file_infected). When clamd does
// not answer, the check is tried again with growing pauses; a file still unchecked after scanGiveUp is
// deleted (410 file_unchecked), as is one clamd refuses to check (larger than its StreamMaxLength).
// Images and recordings are not checked: the server only takes known formats there and the app
// re-encodes pictures.

const (
	scanGiveUp   = 30 * time.Minute // a file still unchecked after this long is given up
	scanPoll     = time.Minute      // the worker looks for due checks at least this often
	scanTimeout  = 5 * time.Minute  // one check (connect, stream, answer)
	clamdChunk   = 64 << 10
	clamdTimeout = 10 * time.Second // ping and version
)

var (
	errClamdUnreachable = errors.New("clamd unreachable")
	errClamdTooLarge    = errors.New("clamd refuses the size")
)

// clamdNetwork splits CLAMAV_ADDRESS into network and address: unix:/path, tcp://host:port or host:port.
func clamdNetwork(addr string) (network, address string) {
	switch {
	case strings.HasPrefix(addr, "unix:"):
		return "unix", strings.TrimPrefix(strings.TrimPrefix(addr, "unix:"), "//")
	case strings.HasPrefix(addr, "tcp://"):
		return "tcp", strings.TrimPrefix(addr, "tcp://")
	case strings.HasPrefix(addr, "/"):
		return "unix", addr
	}
	return "tcp", addr
}

// clamdDial opens a connection to clamd (the address the administrator set, so no guard against the
// server's own network: clamd normally runs right next to MindSift).
func clamdDial(ctx context.Context, addr string) (net.Conn, error) {
	network, address := clamdNetwork(addr)
	var d net.Dialer
	conn, err := d.DialContext(ctx, network, address)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", errClamdUnreachable, err)
	}
	if deadline, ok := ctx.Deadline(); ok {
		_ = conn.SetDeadline(deadline)
	}
	return conn, nil
}

// clamdCommand sends a command without data ("zPING", "zVERSION": z for answers ending in a NUL byte) and
// returns the answer.
func clamdCommand(ctx context.Context, addr, cmd string) (string, error) {
	conn, err := clamdDial(ctx, addr)
	if err != nil {
		return "", err
	}
	defer func() { _ = conn.Close() }()
	if _, err := conn.Write([]byte(cmd + "\x00")); err != nil {
		return "", fmt.Errorf("%w: %v", errClamdUnreachable, err)
	}
	answer, err := bufio.NewReader(conn).ReadString(0)
	if err != nil && answer == "" {
		return "", fmt.Errorf("%w: %v", errClamdUnreachable, err)
	}
	return strings.TrimRight(answer, "\x00\n"), nil
}

// clamdScan streams r to clamd (INSTREAM). found is the virus clamd names ("" when clean). An error
// wrapping errClamdUnreachable means no answer (try again later), errClamdTooLarge that clamd will never
// check this file.
func clamdScan(ctx context.Context, addr string, r io.Reader) (found string, err error) {
	conn, err := clamdDial(ctx, addr)
	if err != nil {
		return "", err
	}
	defer func() { _ = conn.Close() }()
	if _, err := conn.Write([]byte("zINSTREAM\x00")); err != nil {
		return "", fmt.Errorf("%w: %v", errClamdUnreachable, err)
	}
	buf := make([]byte, clamdChunk)
	var size [4]byte
	for {
		n, rerr := r.Read(buf)
		if n > 0 {
			binary.BigEndian.PutUint32(size[:], uint32(n))
			if _, err := conn.Write(append(size[:], buf[:n]...)); err != nil {
				// clamd closes the stream when it is over its limit; its answer says so
				return clamdAnswer(conn, err)
			}
		}
		if rerr == io.EOF {
			break
		}
		if rerr != nil {
			return "", rerr // the file on disk, not clamd
		}
	}
	if _, err := conn.Write([]byte{0, 0, 0, 0}); err != nil {
		return clamdAnswer(conn, err)
	}
	return clamdAnswer(conn, nil)
}

// clamdAnswer reads clamd's verdict: "stream: OK", "stream: <name> FOUND" or "<reason> ERROR".
func clamdAnswer(conn net.Conn, writeErr error) (string, error) {
	answer, err := bufio.NewReader(conn).ReadString(0)
	answer = strings.TrimSpace(strings.TrimRight(answer, "\x00\n"))
	if answer == "" {
		if writeErr == nil {
			writeErr = err
		}
		return "", fmt.Errorf("%w: %v", errClamdUnreachable, writeErr)
	}
	switch {
	case strings.HasSuffix(answer, " FOUND"):
		name := strings.TrimSuffix(strings.TrimPrefix(answer, "stream: "), " FOUND")
		return strings.TrimSpace(name), nil
	case strings.HasSuffix(answer, "OK"):
		return "", nil
	case strings.Contains(answer, "size limit exceeded"):
		return "", errClamdTooLarge
	}
	return "", fmt.Errorf("%w: %s", errClamdUnreachable, answer)
}

// clamdStatus: whether clamd answers and its version, for the administration.
type clamdStatus struct {
	Configured bool   `json:"configured"`
	Reachable  bool   `json:"reachable"`
	Version    string `json:"version,omitempty"`
	Error      string `json:"error,omitempty"`
	Pending    int    `json:"pending"` // files waiting for their check
	// Recommended: the image this version recommends; Outdated: the engine is older than that line;
	// SignaturesDate / SignaturesOld: when its signatures were made, older than clamdSignaturesMaxAge
	Recommended    string `json:"recommended"`
	Outdated       bool   `json:"outdated,omitempty"`
	SignaturesDate string `json:"signaturesDate,omitempty"`
	SignaturesOld  bool   `json:"signaturesOld,omitempty"`
}

func (s *Server) clamavStatus(ctx context.Context) *clamdStatus {
	addr := s.cfg.ClamAVAddress
	if addr == "" {
		return &clamdStatus{}
	}
	out := &clamdStatus{Configured: true, Pending: s.store.CountPendingScans(), Recommended: recommendedClamAVImage}
	ctx, cancel := context.WithTimeout(ctx, clamdTimeout)
	defer cancel()
	pong, err := clamdCommand(ctx, addr, "zPING")
	if err != nil || !strings.EqualFold(pong, "pong") {
		out.Error = "unreachable"
		return out
	}
	out.Reachable = true
	if v, err := clamdCommand(ctx, addr, "zVERSION"); err == nil {
		out.Version = v
		parsed := parseClamdVersion(v)
		out.Outdated = versionBelow(parsed.Engine, recommendedClamAVVersion)
		if !parsed.Signatures.IsZero() {
			out.SignaturesDate = parsed.Signatures.Format("2006-01-02")
			out.SignaturesOld = time.Since(parsed.Signatures) > clamdSignaturesMaxAge
		}
	}
	return out
}

// scanEnabled: attached files are checked before anyone can download them.
func (s *Server) scanEnabled() bool { return s.cfg.ClamAVAddress != "" }

// wakeScans makes the worker look for waiting checks now.
func (s *Server) wakeScans() {
	select {
	case s.scanWake <- struct{}{}:
	default:
	}
}

// scanBackoff: the pause after the n-th attempt that did not reach clamd (30 s, 1, 2, 4, 5, 5 … min).
func scanBackoff(n int) time.Duration {
	d := 30 * time.Second << max(0, min(n-1, 4))
	return min(d, 5*time.Minute)
}

// releasePendingScans: without CLAMAV_ADDRESS, the files still waiting from an earlier configuration
// become downloadable as without a check (at the start, before any request).
func (s *Server) releasePendingScans() {
	if n, err := s.store.ReleasePendingScans(); err != nil {
		slog.Warn("Releasing files waiting for a virus check failed", "error", err)
	} else if n > 0 {
		slog.Warn("CLAMAV_ADDRESS is not set any more: files waiting for a virus check are downloadable unchecked", "count", n)
	}
}

// runAttachmentScans is the worker (a background job, only with CLAMAV_ADDRESS): it checks waiting files
// one by one and sleeps until the next one is due or an upload wakes it; it ends with Close.
func (s *Server) runAttachmentScans() {
	stopCtx, cancel := s.stopContext()
	defer cancel()
	slog.Info("Attached files are checked for viruses", "clamd", s.cfg.ClamAVAddress)
	for {
		due, err := s.store.DueMediaScans(time.Now(), 20)
		if err != nil {
			slog.Warn("Reading the virus check queue failed", "error", err)
		}
		for i := range due {
			if stopCtx.Err() != nil {
				return
			}
			s.scanAttachment(stopCtx, &due[i], time.Now())
		}
		if len(due) == 20 {
			continue
		}
		wait := scanPoll
		if next := s.store.NextMediaScanAt(); !next.IsZero() {
			wait = min(max(time.Until(next), time.Second), scanPoll)
		}
		t := time.NewTimer(wait)
		select {
		case <-s.stop:
			t.Stop()
			return
		case <-s.scanWake:
		case <-t.C:
		}
		t.Stop()
	}
}

// scanAttachment checks one waiting file and records the outcome.
func (s *Server) scanAttachment(ctx context.Context, m *storage.Media, now time.Time) {
	path := s.mediaPath(m)
	f, err := os.Open(path)
	if err != nil {
		slog.Warn("A file waiting for its virus check is missing", "id", m.ID, "error", err)
		logFailed("Recording a failed virus check", s.store.SetMediaScan(m.ID, storage.ScanFailed, "missing"), "id", m.ID)
		return
	}
	ctx, cancel := context.WithTimeout(ctx, scanTimeout)
	found, err := clamdScan(ctx, s.cfg.ClamAVAddress, f)
	cancel()
	f.Close()
	switch {
	case err == nil && found == "":
		logFailed("Recording a clean virus check", s.store.SetMediaScan(m.ID, "", ""), "id", m.ID)
	case err == nil:
		slog.Warn("Virus found in an attached file, the file is deleted", "id", m.ID, "doc", m.DocID, "owner", m.OwnerID, "virus", found)
		s.dropScannedFile(m, storage.ScanInfected, found)
	case errors.Is(err, errClamdTooLarge):
		slog.Warn("clamd does not check files this large (StreamMaxLength), the file is deleted", "id", m.ID, "size", m.Size)
		s.dropScannedFile(m, storage.ScanFailed, "too_large")
	case errors.Is(err, errClamdUnreachable) || ctx.Err() != nil:
		created, _ := time.Parse(time.RFC3339, m.CreatedAt)
		if now.Sub(created) >= scanGiveUp {
			slog.Warn("clamd did not answer for too long, the unchecked file is deleted", "id", m.ID, "tries", m.ScanTries+1, "error", err)
			s.dropScannedFile(m, storage.ScanFailed, "unreachable")
			return
		}
		slog.Warn("clamd did not answer, the virus check is tried again", "id", m.ID, "tries", m.ScanTries+1, "error", err)
		logFailed("Scheduling a virus check again", s.store.RetryMediaScan(m.ID, now.Add(scanBackoff(m.ScanTries+1))), "id", m.ID)
	default:
		// Reading the file failed: try again like an unreachable clamd
		slog.Warn("Reading a file for its virus check failed", "id", m.ID, "error", err)
		logFailed("Scheduling a virus check again", s.store.RetryMediaScan(m.ID, now.Add(scanBackoff(m.ScanTries+1))), "id", m.ID)
	}
}

// dropScannedFile deletes a file that must not be downloaded and keeps why; its bullet stays and says so.
func (s *Server) dropScannedFile(m *storage.Media, scan, detail string) {
	if err := os.Remove(s.mediaPath(m)); err != nil && !os.IsNotExist(err) {
		slog.Error("Deleting a file that failed its virus check failed", "id", m.ID, "error", err)
	}
	logFailed("Recording the virus check", s.store.SetMediaScan(m.ID, scan, detail), "id", m.ID)
}
