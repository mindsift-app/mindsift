package api

import (
	"bufio"
	"context"
	"net"
	"os"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/mindsift-app/mindsift/internal/auth"
)

// fakeClamdVersion answers PING and VERSION like a clamd of that version.
func fakeClamdVersion(t *testing.T, version string) string {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	go func() {
		for {
			c, err := ln.Accept()
			if err != nil {
				return
			}
			cmd, _ := bufio.NewReader(c).ReadString(0)
			switch strings.TrimRight(cmd, "\x00") {
			case "zPING":
				_, _ = c.Write([]byte("PO" + "NG\x00"))
			case "zVERSION":
				_, _ = c.Write([]byte(version + "\x00"))
			}
			c.Close()
		}
	}()
	return ln.Addr().String()
}

// install.sh writes the same images it offers on an update as the app recommends
func TestCompanionImagesMatchInstallScript(t *testing.T) {
	t.Parallel()
	script, err := os.ReadFile("../../install.sh")
	if err != nil {
		t.Fatal(err)
	}
	for name, want := range map[string]string{"WHISPER_IMAGE": recommendedWhisperImage, "CLAMAV_IMAGE": recommendedClamAVImage} {
		m := regexp.MustCompile(`(?m)^` + name + `="([^"]+)"`).FindSubmatch(script)
		if m == nil || string(m[1]) != want {
			t.Errorf("install.sh %s = %q, the app recommends %q", name, m, want)
		}
	}
	compose, err := os.ReadFile("../../docker-compose.yml")
	if err != nil {
		t.Fatal(err)
	}
	for _, image := range []string{recommendedWhisperImage, recommendedClamAVImage} {
		if !regexp.MustCompile(`image: ` + regexp.QuoteMeta(image) + `\b`).Match(compose) {
			t.Errorf("docker-compose.yml does not name %s in its commented block", image)
		}
	}
}

func TestParseClamdVersion(t *testing.T) {
	t.Parallel()
	v := parseClamdVersion("ClamAV 1.4.4/27480/Sat Dec  5 08:00:00 2026")
	if v.Engine != "1.4.4" || v.Signatures.Format(time.RFC3339) != "2026-12-05T08:00:00Z" {
		t.Fatalf("parsed: %+v", v)
	}
	if v := parseClamdVersion("ClamAV 1.3.1"); v.Engine != "1.3.1" || !v.Signatures.IsZero() {
		t.Fatalf("without signatures: %+v", v)
	}
	if v := parseClamdVersion("Unsinn"); v.Engine != "" {
		t.Fatalf("nonsense: %+v", v)
	}
	for _, c := range []struct {
		a, min string
		below  bool
	}{{"1.3.2", "1.4", true}, {"1.4.0", "1.4", false}, {"1.5.5", "1.4", false}, {"0.103.12", "1.4", true}, {"", "1.4", false}, {"x", "1.4", false}} {
		if got := versionBelow(c.a, c.min); got != c.below {
			t.Errorf("versionBelow(%q, %q) = %v", c.a, c.min, got)
		}
	}
}

// An outdated clamd gives every admin one notice per version, however often the check runs
func TestCompanionCheckNotifiesAdmins(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	old := fakeClamdVersion(t, "ClamAV 1.3.2/27000/Mon Nov  2 08:00:00 2026")
	srv.cfg.ClamAVAddress = old
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	srv.checkCompanions(context.Background())
	srv.checkCompanions(context.Background())
	entries, _, err := store.CenterEntries(claims.UserID, 50)
	if err != nil {
		t.Fatal(err)
	}
	var kinds []string
	for _, e := range entries {
		if e.Kind == centerKindSystem {
			kinds = append(kinds, e.Title)
		}
	}
	if len(kinds) != 2 {
		t.Fatalf("want the update and the signature notice once each, got %v", kinds)
	}
	st := srv.clamavStatus(context.Background())
	if !st.Outdated || !st.SignaturesOld || st.SignaturesDate != "2026-11-02" || st.Recommended != recommendedClamAVImage {
		t.Fatalf("status: %+v", st)
	}
}
