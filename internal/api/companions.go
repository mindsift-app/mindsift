package api

import (
	"context"
	"log/slog"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/i18n"
	"github.com/mindsift-app/mindsift/internal/storage"
)

// The services that may run next to MindSift (install.sh adds them to docker-compose.override.yml) and
// the images this version recommends. install.sh holds the same values (WHISPER_IMAGE, CLAMAV_IMAGE;
// TestCompanionImagesMatchInstallScript checks that they agree). Whisper (speaches) is pinned, since a
// new version may change its API; ClamAV follows its LTS line, whose patches come with every pull.
const (
	recommendedWhisperImage = "ghcr.io/speaches-ai/speaches:0.8.3-cpu"
	recommendedClamAVImage  = "clamav/clamav:1.4"
	// recommendedClamAVVersion: an engine older than this major.minor gets a hint in the administration
	recommendedClamAVVersion = "1.4"
	// clamdSignaturesMaxAge: older signatures mean freshclam does not update them (no network, stopped)
	clamdSignaturesMaxAge = 3 * 24 * time.Hour
)

// clamdVersion is what clamd's VERSION answer says: "ClamAV 1.4.4/27480/Sat Dec  5 08:00:00 2026"
// (engine, signature version, date of the signatures). Fields it cannot read stay empty or zero.
type clamdVersion struct {
	Engine     string
	Signatures time.Time
}

var clamdVersionRe = regexp.MustCompile(`^ClamAV\s+([0-9][0-9.]*)(?:/[0-9]+/(.+))?$`)

func parseClamdVersion(s string) clamdVersion {
	m := clamdVersionRe.FindStringSubmatch(strings.TrimSpace(s))
	if m == nil {
		return clamdVersion{}
	}
	out := clamdVersion{Engine: m[1]}
	if m[2] != "" {
		if t, err := time.Parse("Mon Jan _2 15:04:05 2006", strings.Join(strings.Fields(m[2]), " ")); err == nil {
			out.Signatures = t
		} else if t, err := time.Parse("Mon Jan 2 15:04:05 2006", strings.Join(strings.Fields(m[2]), " ")); err == nil {
			out.Signatures = t
		}
	}
	return out
}

// versionBelow: version a (e.g. "1.3.2") is older than min (major.minor, e.g. "1.4"); false when either
// cannot be read.
func versionBelow(a, min string) bool {
	parse := func(v string) []int {
		var out []int
		for _, p := range strings.Split(v, ".") {
			n, err := strconv.Atoi(p)
			if err != nil {
				return nil
			}
			out = append(out, n)
		}
		return out
	}
	av, mv := parse(a), parse(min)
	if len(av) == 0 || len(mv) == 0 {
		return false
	}
	for i := range mv {
		x := 0
		if i < len(av) {
			x = av[i]
		}
		if x != mv[i] {
			return x < mv[i]
		}
	}
	return false
}

const (
	companionFirstCheck = 10 * time.Minute // clamd loads its signatures after a start
	companionCheckEvery = 12 * time.Hour
	centerKindSystem    = "system" // a notice about the server itself, for admins
)

// startCompanionCheck looks after the services next to MindSift (a background job, only with
// CLAMAV_ADDRESS): when clamd is older than recommended or its signatures are old, every admin gets a
// notice in the notification center, once per version or signature date.
func (s *Server) startCompanionCheck() {
	wait := companionFirstCheck
	for {
		if !s.wait(wait) {
			return
		}
		ctx, cancel := s.stopContext()
		s.checkCompanions(ctx)
		cancel()
		wait = companionCheckEvery
	}
}

func (s *Server) checkCompanions(ctx context.Context) {
	st := s.clamavStatus(ctx)
	if !st.Configured || !st.Reachable {
		return
	}
	type notice struct{ group, title, text string }
	var notices []func(lang string) notice
	engine := parseClamdVersion(st.Version).Engine
	if st.Outdated {
		notices = append(notices, func(lang string) notice {
			return notice{"companion:clamav:" + engine,
				i18n.T(lang, "ClamAV aktualisieren"),
				i18n.T(lang, "ClamAV {have} läuft, empfohlen ist {want}. Install-Skript erneut ausführen oder das Image in docker-compose.override.yml ändern.", "have", engine, "want", recommendedClamAVImage)}
		})
	}
	if st.SignaturesOld {
		notices = append(notices, func(lang string) notice {
			return notice{"companion:clamav-signatures:" + st.SignaturesDate,
				i18n.T(lang, "Virensignaturen veraltet"),
				i18n.T(lang, "Die Signaturen von ClamAV sind vom {date}: freshclam aktualisiert sie nicht (Netzwerk des Containers prüfen).", "date", st.SignaturesDate)}
		})
	}
	if len(notices) == 0 {
		return
	}
	slog.Warn("ClamAV needs attention", "version", st.Version, "outdated", st.Outdated, "signatures_old", st.SignaturesOld, "recommended", recommendedClamAVImage)
	users, err := s.store.GetAllUsers()
	if err != nil {
		return
	}
	for _, u := range users {
		if u.Role != domain.RoleAdmin || !u.IsActive {
			continue
		}
		lang := s.userLanguage(u.ID)
		for _, n := range notices {
			x := n(lang)
			s.storeCenterEntry(u.ID, storage.CenterEntry{Kind: centerKindSystem, Title: x.title, Text: x.text}, x.group, storage.CenterOnce, "")
		}
	}
}
