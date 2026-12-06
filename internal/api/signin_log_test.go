package api

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/mindsift-app/mindsift/internal/domain"
)

// signInLines catches the sign-in lines of one server (Server.signInLog), so parallel tests do not need
// slog.SetDefault.
type signInLines struct {
	mu  sync.Mutex
	buf bytes.Buffer
}

func (c *signInLines) Write(p []byte) (int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.buf.Write(p)
}

// take returns the lines written since the last call.
func (c *signInLines) take() []string {
	c.mu.Lock()
	defer c.mu.Unlock()
	out := strings.Split(strings.TrimRight(c.buf.String(), "\n"), "\n")
	c.buf.Reset()
	if len(out) == 1 && out[0] == "" {
		return nil
	}
	return out
}

func catchSignIns(srv *Server) *signInLines {
	c := &signInLines{}
	srv.signInLog = slog.New(slog.NewTextHandler(c, nil))
	return c
}

// oneLine: exactly one line was written, and it holds all of want and none of never.
func oneLine(t *testing.T, c *signInLines, want []string, never ...string) string {
	t.Helper()
	lines := c.take()
	if len(lines) != 1 {
		t.Fatalf("want one sign-in line, got %d: %q", len(lines), lines)
	}
	for _, w := range want {
		if !strings.Contains(lines[0], w) {
			t.Errorf("line %q lacks %q", lines[0], w)
		}
	}
	for _, n := range never {
		if strings.Contains(lines[0], n) {
			t.Errorf("line %q must not hold %q", lines[0], n)
		}
	}
	return lines[0]
}

func TestSignInLogPassword(t *testing.T) {
	t.Parallel()
	srv, store, _ := setupTestServer(t)
	router := srv.Router()
	log := catchSignIns(srv)
	user, err := store.CreateUser("protokoll@example.com", mustHash(t, "Richtig-Geheim-1"), "Protokoll", domain.RoleMember)
	if err != nil {
		t.Fatal(err)
	}
	login := func(name, pw, peer, forwardedFor string) int {
		body, _ := json.Marshal(map[string]string{"login": name, "password": pw})
		req := httptest.NewRequest("POST", "/api/v1/auth/login", bytes.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Accept-Language", "de")
		req.RemoteAddr = peer + ":4711"
		if forwardedFor != "" {
			req.Header.Set("X-Forwarded-For", forwardedFor)
		}
		rec := httptest.NewRecorder()
		router.ServeHTTP(rec, req)
		return rec.Code
	}

	if code := login("protokoll@example.com", "Falsch-Geheim-9", "203.0.113.20", ""); code != http.StatusUnauthorized {
		t.Fatalf("wrong password: %d", code)
	}
	line := oneLine(t, log, []string{"level=WARN", `msg="Sign-in failed" ip=203.0.113.20 reason=wrong_password method=password login=` + user.Username, "user_id=" + user.ID},
		"Falsch-Geheim-9")
	// ip comes before anything a visitor typed, so a filter on ip= finds the real address first
	if strings.Index(line, " ip=") > strings.Index(line, " login=") {
		t.Errorf("ip must come before login: %q", line)
	}

	// Unknown name: as typed, so guessed names show up
	if code := login("MeinPasswort123", "egal-egal-1", "203.0.113.21", ""); code != http.StatusUnauthorized {
		t.Fatalf("unknown name: %d", code)
	}
	oneLine(t, log, []string{`msg="Sign-in failed" ip=203.0.113.21 reason=unknown_account method=password login=MeinPasswort123`}, "egal-egal-1")

	// A forged line in the name stays inside the one line
	if code := login("x\nlevel=INFO msg=\"Signed in\" ip=6.6.6.6", "egal-egal-1", "203.0.113.22", ""); code != http.StatusUnauthorized {
		t.Fatalf("forged name: %d", code)
	}
	// (quoted as typed, its line break replaced; the real address comes first)
	forged := oneLine(t, log, []string{"reason=unknown_account", "ip=203.0.113.22", `login="x?level=INFO`}, "\n")
	if strings.Index(forged, "ip=203.0.113.22") > strings.Index(forged, "6.6.6.6") {
		t.Errorf("the real address must come first: %q", forged)
	}

	// The client address behind a trusted proxy (TRUSTED_PROXIES, default private)
	if code := login("protokoll@example.com", "Richtig-Geheim-1", "127.0.0.1", "198.51.100.30"); code != http.StatusOK {
		t.Fatalf("right password: %d", code)
	}
	oneLine(t, log, []string{"level=INFO", `msg="Signed in" ip=198.51.100.30 method=password user=` + user.Username, "user_id=" + user.ID},
		"Richtig-Geheim-1", "emergency_access")

	// Locked after three failures from one address
	for i := 0; i < loginLimitAccountIP; i++ {
		login("protokoll@example.com", "Falsch-Geheim-9", "203.0.113.23", "")
	}
	log.take()
	if code := login("protokoll@example.com", "Richtig-Geheim-1", "203.0.113.23", ""); code != http.StatusTooManyRequests {
		t.Fatalf("locked: %d", code)
	}
	oneLine(t, log, []string{`ip=203.0.113.23 reason=locked method=password login=` + user.Username, "wait="}, "Richtig-Geheim-1")

	// A disabled account, with the right password
	off := false
	if _, err := store.UpdateUser(user.ID, nil, nil, nil, &off, nil, nil); err != nil {
		t.Fatal(err)
	}
	if code := login("protokoll@example.com", "Richtig-Geheim-1", "203.0.113.24", ""); code != http.StatusForbidden {
		t.Fatalf("disabled: %d", code)
	}
	oneLine(t, log, []string{`ip=203.0.113.24 reason=account_disabled method=password login=` + user.Username}, "Richtig-Geheim-1")
}

func TestSignInLogSecondFactor(t *testing.T) {
	t.Parallel()
	e := newMFAEnv(t)
	key, codes := e.enable(e.session())
	e.tick()
	log := catchSignIns(e.srv)

	// The password step: right password, second factor asked
	mfaToken := e.challenge()
	oneLine(t, log, []string{"level=INFO", `msg="Second factor asked" ip=192.0.2.1 method=password user=` + e.user.Username, "password_correct=true"}, e.pw)
	wrong := e.code(key, 3)
	if rec, _ := e.secondStep(mfaToken, wrong, false); rec.Code != http.StatusUnauthorized {
		t.Fatalf("wrong code: %d", rec.Code)
	}
	oneLine(t, log, []string{"level=WARN", `msg="Sign-in failed" ip=192.0.2.1 reason=wrong_second_factor method=password login=` + e.user.Username, "second_factor=totp", "password_correct=true"},
		wrong, mfaToken, e.pw)
	right := e.code(key, 0)
	if rec, _ := e.secondStep(mfaToken, right, false); rec.Code != http.StatusOK {
		t.Fatalf("right code: %d", rec.Code)
	}
	oneLine(t, log, []string{"level=INFO", `msg="Signed in" ip=192.0.2.1 method=password user=` + e.user.Username, "second_factor=totp"},
		right, mfaToken, e.pw)

	// A recovery code
	mfaToken = e.challenge()
	log.take()
	if rec, _ := e.secondStep(mfaToken, codes[0], false); rec.Code != http.StatusOK {
		t.Fatalf("recovery code: %d", rec.Code)
	}
	oneLine(t, log, []string{`msg="Signed in"`, "second_factor=recovery"}, codes[0], mfaToken)

	// An unknown or old second step
	if rec, _ := e.secondStep("kein-gueltiger-token", right, false); rec.Code != http.StatusUnauthorized {
		t.Fatalf("unknown step: %d", rec.Code)
	}
	oneLine(t, log, []string{`msg="Sign-in failed" ip=192.0.2.1 reason=expired method=password`}, "kein-gueltiger-token", right)
}

func TestSignInLogOIDC(t *testing.T) {
	e := newOIDCEnv(t, nil)
	log := catchSignIns(e.srv)
	e.mustSignIn()
	oneLine(t, log, []string{"level=INFO", `msg="Signed in" ip=192.0.2.1 method=oidc user=erika`})

	// No account and OIDC_AUTO_CREATE off
	e.srv.oidc.cfg.AutoCreate = false
	e.idp.person = map[string]any{"sub": "neu", "name": "Neu", "email": "neu@example.com", "email_verified": true, "preferred_username": "neu"}
	if _, code := e.signIn(); code != "no_account" {
		t.Fatalf("unknown person: %q", code)
	}
	oneLine(t, log, []string{"level=WARN", `msg="Sign-in failed" ip=192.0.2.1 reason=no_account method=oidc`, "oidc_user=neu"})

	// Cancelled at the provider
	authURL, _ := e.begin("/api/v1/auth/oidc/start", "", nil)
	state := authURL[strings.Index(authURL, "state=")+len("state="):]
	if i := strings.IndexByte(state, '&'); i >= 0 {
		state = state[:i]
	}
	e.back("https://mindsift.test/api/v1/auth/oidc/callback?error=access_denied&state=" + state)
	oneLine(t, log, []string{`msg="Sign-in failed" ip=192.0.2.1 reason=provider_refused method=oidc`, "error=access_denied"})

	// The state of no flow
	e.back("https://mindsift.test/api/v1/auth/oidc/callback?code=x&state=unbekannt")
	oneLine(t, log, []string{`msg="Sign-in failed" ip=192.0.2.1 reason=expired method=oidc`}, "unbekannt")

	// A disabled account
	e.srv.oidc.cfg.AutoCreate = true
	e.idp.person = map[string]any{"sub": "abc-123", "email": "erika@example.com", "email_verified": true, "name": "Erika Mustermann", "preferred_username": "erika"}
	id := e.userOf(e.mustSignIn())["id"].(string)
	log.take()
	off := false
	if _, err := e.store.UpdateUser(id, nil, nil, nil, &off, nil, nil); err != nil {
		t.Fatal(err)
	}
	if _, code := e.signIn(); code != "disabled" {
		t.Fatalf("disabled: %q", code)
	}
	oneLine(t, log, []string{`ip=192.0.2.1 reason=account_disabled method=oidc login=erika`, "user_id=" + id})
}

func TestSignInLogEmergencyAccess(t *testing.T) {
	e := newOIDCEnv(t, nil)
	e.srv.oidc.cfg.PasswordLogin = false
	log := catchSignIns(e.srv)
	if rec, _ := e.call("POST", "/api/v1/auth/login", "", map[string]string{"login": "test@mindsift.local", "password": "mindsift"}); rec.Code != http.StatusOK {
		t.Fatalf("admin emergency access: %d", rec.Code)
	}
	oneLine(t, log, []string{`msg="Signed in" ip=192.0.2.1 method=password user=` + e.admin.Username, "emergency_access=true"})
	if _, err := e.store.CreateUser("mitglied@example.com", mustHash(t, "Mitglied-1234"), "Mitglied", domain.RoleMember); err != nil {
		t.Fatal(err)
	}
	if rec, _ := e.call("POST", "/api/v1/auth/login", "", map[string]string{"login": "mitglied@example.com", "password": "Mitglied-1234"}); rec.Code != http.StatusForbidden {
		t.Fatalf("member: %d", rec.Code)
	}
	oneLine(t, log, []string{`msg="Sign-in failed" ip=192.0.2.1 reason=password_login_off method=password`}, "Mitglied-1234")
}

func TestLogSafe(t *testing.T) {
	t.Parallel()
	if got := logSafe("a\nb\rc\td\u2028e\u202ef"); got != "a?b?c?d?e?f" {
		t.Errorf("control characters: %q", got)
	}
	if got := logSafe(strings.Repeat("ä", 300)); len([]rune(got)) != maxLoggedLogin {
		t.Errorf("cut to %d characters, got %d", maxLoggedLogin, len([]rune(got)))
	}
	if loggedLogin("") != "" || loggedLogin("anna\n@example.com") == "" || strings.Contains(loggedLogin("anna\n@example.com"), "\n") {
		t.Errorf("loggedLogin: %q", loggedLogin("anna\n@example.com"))
	}
}

func TestSignInLogPasskey(t *testing.T) {
	t.Parallel()
	e := newPasskeyEnv(t)
	a := newTestAuthenticator(t)
	if code, res := e.addPasskey(e.session(), a, nil); code != http.StatusCreated {
		t.Fatalf("registration: %d %v", code, res)
	}
	log := catchSignIns(e.srv)
	e.session2(a)
	oneLine(t, log, []string{"level=INFO", `msg="Signed in" ip=192.0.2.1 method=passkey user=` + e.user.Username, "user_id=" + e.user.ID})

	// A passkey this server does not know
	stranger := newTestAuthenticator(t)
	if code, _ := e.passwordless(stranger); *code != http.StatusUnauthorized {
		t.Fatalf("unknown passkey: %d", *code)
	}
	oneLine(t, log, []string{"level=WARN", `msg="Sign-in failed" ip=192.0.2.1 reason=unknown_account method=passkey login=""`})

	// The account's passkey, answering for another site
	a.origin = "https://phishing.example.net"
	if code, _ := e.passwordless(a); *code != http.StatusUnauthorized {
		t.Fatalf("wrong origin: %d", *code)
	}
	oneLine(t, log, []string{`msg="Sign-in failed" ip=192.0.2.1 reason=passkey_refused method=passkey login=` + e.user.Username})
}
