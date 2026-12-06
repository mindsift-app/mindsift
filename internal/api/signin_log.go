package api

import (
	"log/slog"
	"net/http"
	"strings"
	"unicode"

	"github.com/mindsift-app/mindsift/internal/domain"
)

// Sign-ins in the server log, one line per attempt, for administrators and tools like fail2ban or
// CrowdSec. The texts and keys are fixed (Doku/operations.md names them), ip comes right after the
// message so a filter finds it before any value a visitor typed:
//
//	INFO msg="Signed in"      ip=<client> method=<how> user=<username> user_id=<id> [second_factor=…] [emergency_access=true]
//
// The second step of a sign-in (mfa.go) logs method=password with second_factor=totp|recovery|passkey.
// The password step before it logs INFO msg="Second factor asked" ip=… method=password user=…
// password_correct=true, and a wrong second factor carries password_correct=true as well: the password is
// known to whoever tries.
//	WARN msg="Sign-in failed" ip=<client> reason=<why> method=<how> login=<name> [user_id=<id>]
//
// login is the account's username when the attempt named a real account, else the name as typed (cut
// and cleaned by logSafe), so an administrator sees which names someone guesses (e.g. a pattern like
// first.last). A password typed into the name field ends up there too; the operator chose that over
// masking (2026-12-06). Passwords, codes and tokens are never logged. ip is the client address as clientIPMiddleware resolved it (TRUSTED_PROXIES).

// Ways of signing in (method=)
const (
	signInPassword     = "password"
	signInPasskey      = "passkey"
	signInOIDC         = "oidc"
	signInDesktop      = "desktop"
	signInSetup        = "setup"
	signInRegistration = "registration"
)

// Reasons of a failed sign-in (reason=)
const (
	signInUnknownAccount    = "unknown_account"
	signInWrongPassword     = "wrong_password"
	signInWrongSecondFactor = "wrong_second_factor"
	signInPasskeyRefused    = "passkey_refused"
	signInLocked            = "locked"       // too many failed attempts (loginGuard)
	signInRateLimited       = "rate_limited" // too many requests from the address (loginGuard.throttle)
	signInExpired           = "expired"      // the second step, passkey challenge or OIDC state/ticket is unknown or old
	signInDisabled          = "account_disabled"
	signInUnverified        = "account_unverified"
	signInPending           = "account_pending"
	signInPasswordLoginOff  = "password_login_off"
	signInProviderRefused   = "provider_refused" // OIDC: cancelled or failed at the provider, or its answer did not pass the checks
	signInNoAccount         = "no_account"       // OIDC: no account for the identity and OIDC_AUTO_CREATE off
)

// maxLoggedLogin: a typed name is cut to this many characters in the log
const maxLoggedLogin = 100

func (s *Server) signInLogger() *slog.Logger {
	if s.signInLog != nil {
		return s.signInLog
	}
	return slog.Default()
}

// logSignedIn: a session started for user.
func (s *Server) logSignedIn(r *http.Request, user *domain.User, method string, attrs ...any) {
	args := append([]any{"ip", clientIPFrom(r).ip, "method", method, "user", logSafe(user.Username), "user_id", user.ID}, attrs...)
	// With OIDC_PASSWORD_LOGIN=false only administrators get in without the provider (emergency access)
	if (method == signInPassword || method == signInPasskey) && !s.passwordLoginOn() {
		args = append(args, "emergency_access", true)
	}
	s.signInLogger().Info("Signed in", args...)
}

// logSignInFailed: an attempt for a known account (user) or, with user nil, for the typed login.
func (s *Server) logSignInFailed(r *http.Request, method, reason string, user *domain.User, typed string, attrs ...any) {
	args := []any{"ip", clientIPFrom(r).ip, "reason", reason, "method", method}
	if user != nil {
		args = append(args, "login", logSafe(user.Username), "user_id", user.ID)
	} else {
		args = append(args, "login", loggedLogin(typed))
	}
	s.signInLogger().Warn("Sign-in failed", append(args, attrs...)...)
}

// loggedLogin: a typed name that matched no account, as it goes into the log (in full, cleaned).
func loggedLogin(typed string) string {
	if typed == "" {
		return ""
	}
	return logSafe(strings.TrimSpace(typed))
}

// logSafe cuts a value from outside to maxLoggedLogin characters and replaces control and format
// characters (line breaks, U+2028/2029, bidirectional controls), so it cannot start a forged line,
// whatever handler writes the log.
func logSafe(v string) string {
	if r := []rune(v); len(r) > maxLoggedLogin {
		v = string(r[:maxLoggedLogin])
	}
	return strings.Map(func(c rune) rune {
		if unicode.IsControl(c) || unicode.Is(unicode.Cf, c) || c == 0x2028 || c == 0x2029 {
			return '?'
		}
		return c
	}, v)
}

// inactiveReason: why an account that is not active may not sign in.
func (s *Server) inactiveReason(user *domain.User) string {
	switch {
	case s.store.IsEmailUnverified(user.ID):
		return signInUnverified
	case s.store.IsPendingRegistration(user.ID):
		return signInPending
	}
	return signInDisabled
}
