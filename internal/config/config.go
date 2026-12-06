package config

import (
	"bytes"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"net/url"
	"os"
	"path/filepath"
	"runtime/debug"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/i18n"
)

type Config struct {
	Port         string
	DataDir      string
	DatabasePath string
	JWTSecret    string
	// SecretsKey encrypts hidden values in notes (SECRETS_KEY or $DATA_DIR/secrets.key), 32 bytes
	SecretsKey []byte
	// SecretsKeySource: where SecretsKey came from: "SECRETS_KEY", "secrets.key", or "generated" when this
	// start made a new one (no SECRETS_KEY and no usable secrets.key)
	SecretsKeySource string
	// MetricsToken: Prometheus scrapes /metrics with it as bearer token (METRICS_TOKEN or METRICS_TOKEN_FILE);
	// empty = no /metrics at all
	MetricsToken string
	BaseURL      string
	// BaseURLSet: BASE_URL was configured explicitly. Links in mails (password reset) are only built
	// from it, never from the request's Host header.
	BaseURLSet        bool
	AllowRegistration bool
	// RegistrationMode / RegistrationDomains: REGISTRATION_MODE (closed | approval | domain |
	// domain+approval | open) and REGISTRATION_DOMAINS. When set they win over the admin settings,
	// which then cannot change them. ALLOW_REGISTRATION=true counts as REGISTRATION_MODE=open;
	// ALLOW_REGISTRATION=false (the template default) leaves the choice to the admin settings.
	RegistrationMode    string
	RegistrationDomains string
	// RegistrationVerifyEmail: REGISTRATION_VERIFY_EMAIL ("true"/"false", "" = admin settings decide)
	RegistrationVerifyEmail string
	LogLevel                string
	Debug                   bool
	DemoMode                bool
	// DemoResetMinutes: in demo mode the database is reset to the sample data this often (0 = never)
	DemoResetMinutes int
	// TrustedProxies: whose X-Forwarded-For/X-Real-IP is believed ("private", "all", "none" or CIDRs)
	TrustedProxies string
	// OAuthIdleDays: OAUTH_IDLE_DAYS, after this many unused days an OAuth connection (MCP) is
	// removed (0 = never)
	OAuthIdleDays int
	// DisableLoginProtection: LOGIN_PROTECTION=false switches off locking logins after repeated
	// failures (the zero value keeps it on)
	DisableLoginProtection bool

	// Optional SMTP environment variables (can also be overridden/configured in DB system_settings)
	SMTPHost string
	SMTPPort string
	SMTPUser string
	SMTPPass string
	SMTPFrom string
	// SMTPFromName is the sender's display name when SMTP_FROM is a bare address
	SMTPFromName string
	SMTPTLS      bool
	// SMTPSkipVerify accepts self-signed or mismatching certificates (internal mail servers)
	SMTPSkipVerify bool
	// SMTPDisabled: SMTP_DISABLED=true sends no mail at all and locks the mail server in the
	// administration. With SMTP_HOST set, the SMTP_* variables are the mail server and lock it too.
	SMTPDisabled bool
	// InstanceName: INSTANCE_NAME, the name of the instance until the administration sets one
	InstanceName string
	// LinkPreviews, PushKnownServicesOnly, AllowPrivateWebhooks, BackupEnabled: LINK_PREVIEWS,
	// PUSH_KNOWN_SERVICES_ONLY, ALLOW_PRIVATE_WEBHOOKS, BACKUP_ENABLED=true/false fix the switch in the
	// administration; BackupTime (BACKUP_TIME, HH:MM) and BackupRetentionDays (BACKUP_RETENTION_DAYS,
	// 1–365) fix the time and how long backups are kept. Unset (nil, "", 0) leaves each to the settings.
	LinkPreviews          *bool
	PushKnownServicesOnly *bool
	AllowPrivateWebhooks  *bool
	BackupEnabled         *bool
	BackupTime            string
	BackupRetentionDays   int
	// BackupExcludeSecretsKey: BACKUP_EXCLUDE_SECRETS_KEY=true keeps secrets.key out of the complete backups
	// (BackupSecretsKey); the admin then keeps the key separately like a master password
	BackupExcludeSecretsKey bool

	// Legal notices (Impressum, Datenschutz): an external URL and/or Markdown text, shown even before login
	Legal LegalTexts

	// RetentionAllowNever: RETENTION_ALLOW_NEVER=true/false fixes whether people may keep finished and
	// deleted things for good; unset (nil) leaves it to the system settings
	RetentionAllowNever *bool
	// MCPEnabled: MCP_ENABLED=true/false fixes whether the MCP endpoint (and OAuth for connectors) is on;
	// unset (nil) leaves it to the system settings
	MCPEnabled *bool
	// RESTAPIKeysOff: API_KEYS_ENABLED=false refuses API keys on the REST API (unset or true: allowed); they
	// keep working on the MCP endpoint, which MCP_ENABLED and the system settings switch on their own
	RESTAPIKeysOff bool
	// PeopleSearch: PEOPLE_SEARCH=true/false fixes whether names are suggested when sharing; PublicLinks:
	// PUBLIC_LINKS=true/false fixes whether notes may be shared by public link (false forbids it outright);
	// PublicLinkMaxDays: PUBLIC_LINKS_MAX_DAYS (1–14) fixes how long such a link may live. Unset leaves
	// each to the system settings.
	PeopleSearch      *bool
	PublicLinks       *bool
	PublicLinkMaxDays int
	// CalendarFeeds: CALENDAR_FEEDS=true/false fixes whether people may subscribe to their tasks in a
	// calendar app (false forbids it outright); unset leaves it to the system settings.
	CalendarFeeds *bool
	// UpdateCheckOff: UPDATE_CHECK=false stops the daily look for a new MindSift release (api/update.go);
	// the server then sends no request for it at all
	UpdateCheckOff bool
	// AppVersion: the version the binary was built as (main.version, set by the image build from
	// APP_VERSION, e.g. "v0.80.0"); empty or "-dev" for builds that are not a release
	AppVersion string
	// DefaultLanguage: DEFAULT_LANGUAGE gives the server's default language until the admin picks one in
	// the system settings (unsupported or unset: German; English in demo mode)
	DefaultLanguage string
	// Speech recognition, configured only by environment (STT_*)
	Speech SpeechConfig

	// Images and audio in notes (MEDIA_*)
	Media MediaConfig

	// NotifyDigestMinutes: notifications (except task alarms) are bundled over this many minutes
	NotifyDigestMinutes int

	// DrawLiveMaxMB: DRAW_LIVE_MAX_MB, what all live drawing sessions may hold in memory together (each
	// up to 1 MB). Unset: derived from the memory the server may use (drawLiveDefaultMB), since the
	// server's memory grows by about 3 MB per MB held, more for a moment while full sessions end.
	DrawLiveMaxMB int
	// ClamAVAddress: CLAMAV_ADDRESS, where clamd listens (host:port, tcp://host:port or unix:/path); set, every
	// file attached to a note is checked there before anyone can download it. Empty: no check.
	ClamAVAddress string
	// RestoreUploadMaxGB: RESTORE_UPLOAD_MAX_GB, the largest backup the administration takes as an upload to
	// restore (default 100)
	RestoreUploadMaxGB int

	// Web push (VAPID_*): keys are generated and stored in the database when not set
	VAPIDPublicKey  string
	VAPIDPrivateKey string
	VAPIDSubject    string

	// InitialAdmin: ADMIN_USER / ADMIN_PASSWORD (or ADMIN_PASSWORD_FILE) / ADMIN_EMAIL create the first
	// administrator on the first start, while the database has no account yet (api.CreateInitialAdmin);
	// ignored afterwards
	InitialAdmin InitialAdmin

	// OIDC: sign-in through an OpenID Connect provider (OIDC_*); checked by OIDCConfig.Resolve at the start
	OIDC OIDCConfig

	// Desktop: the server runs inside the desktop app (desktop.go, set by ApplyDesktop only); nil on a server
	Desktop *Desktop
}

// OIDCConfig: OIDC_ISSUER, OIDC_CLIENT_ID and OIDC_CLIENT_SECRET (or OIDC_CLIENT_SECRET_FILE) switch the
// sign-in through a provider on (Authentik, Authelia, Keycloak, Dex, Google …). Name is the text on the
// button (OIDC_NAME); members of AdminGroup at the provider (OIDC_ADMIN_GROUP) are administrators.
// AutoCreate (OIDC_AUTO_CREATE, default true) creates accounts at the first sign-in; PasswordLogin
// (OIDC_PASSWORD_LOGIN, default true) false leaves the password only to administrators (emergency access).
// BackchannelLogout (OIDC_BACKCHANNEL_LOGOUT, default true) lets the provider end MindSift sessions when the
// person signs out there (OpenID Connect Back-Channel Logout 1.0).
// An existing account is never taken over by its address; its owner links it in the settings.
type OIDCConfig struct {
	Issuer            string
	ClientID          string
	ClientSecret      string
	ClientSecretFile  string
	Name              string
	AdminGroup        string
	Scopes            []string
	AutoCreate        bool
	PasswordLogin     bool
	BackchannelLogout bool
	// The values of OIDC_AUTO_CREATE, OIDC_PASSWORD_LOGIN and OIDC_BACKCHANNEL_LOGOUT as set, so Resolve can
	// refuse what is no boolean
	rawAutoCreate, rawPasswordLogin, rawBackchannelLogout string
}

// Configured: OIDC_ISSUER is set (whether it can be used is up to Resolve, BASE_URL and the demo).
func (c OIDCConfig) Configured() bool { return c.Issuer != "" }

// DefaultOIDCScopes are asked for when OIDC_SCOPES is not set; "groups" is added with OIDC_ADMIN_GROUP.
var DefaultOIDCScopes = []string{"openid", "email", "profile"}

func loadOIDC() OIDCConfig {
	c := OIDCConfig{
		Issuer:               strings.TrimSpace(os.Getenv("OIDC_ISSUER")),
		ClientID:             strings.TrimSpace(os.Getenv("OIDC_CLIENT_ID")),
		ClientSecret:         strings.TrimSpace(os.Getenv("OIDC_CLIENT_SECRET")),
		ClientSecretFile:     strings.TrimSpace(os.Getenv("OIDC_CLIENT_SECRET_FILE")),
		Name:                 strings.TrimSpace(os.Getenv("OIDC_NAME")),
		AdminGroup:           strings.TrimSpace(os.Getenv("OIDC_ADMIN_GROUP")),
		Scopes:               strings.Fields(strings.ReplaceAll(os.Getenv("OIDC_SCOPES"), ",", " ")),
		rawAutoCreate:        strings.TrimSpace(os.Getenv("OIDC_AUTO_CREATE")),
		rawPasswordLogin:     strings.TrimSpace(os.Getenv("OIDC_PASSWORD_LOGIN")),
		rawBackchannelLogout: strings.TrimSpace(os.Getenv("OIDC_BACKCHANNEL_LOGOUT")),
	}
	// Taking over an existing account by its address at the provider is gone; an installation that still
	// sets the variable starts as before, the log says what to do instead
	if strings.TrimSpace(os.Getenv("OIDC_LINK_BY_EMAIL")) != "" {
		slog.Warn("OIDC_LINK_BY_EMAIL was removed and is ignored: a sign-in through the provider never takes over an existing account by its address. " +
			"The owner links the account under Settings → Security; you can remove the variable")
	}
	return c
}

// parseBool reads a yes/no value: true/false, 1/0, yes/no or on/off, in any case and with surrounding
// spaces; empty gives def, anything else def with ok=false. Every yes/no variable goes through it (envBool,
// envBoolPtr), so they all take the same values.
func parseBool(raw string, def bool) (value, ok bool) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "":
		return def, true
	case "true", "1", "yes", "on":
		return true, true
	case "false", "0", "no", "off":
		return false, true
	}
	return def, false
}

// Resolve checks the OIDC_* variables and fills in what follows from them: the secret from
// OIDC_CLIENT_SECRET_FILE, the switches, the scopes and the button's name. Half a configuration (an issuer
// without client, a client without issuer, no secret), an issuer that is no http(s) address, a switch that
// is no boolean or a password login switched off without a provider is an error: the server does not start,
// so nobody is surprised by a sign-in that does not work. The errors name variables and paths, never the secret.
func (c *OIDCConfig) Resolve() error {
	autoCreate, ok := parseBool(c.rawAutoCreate, true)
	if !ok {
		return fmt.Errorf("OIDC_AUTO_CREATE is %q: set true or false", c.rawAutoCreate)
	}
	passwordLogin, ok := parseBool(c.rawPasswordLogin, true)
	if !ok {
		return fmt.Errorf("OIDC_PASSWORD_LOGIN is %q: set true or false", c.rawPasswordLogin)
	}
	backchannelLogout, ok := parseBool(c.rawBackchannelLogout, true)
	if !ok {
		return fmt.Errorf("OIDC_BACKCHANNEL_LOGOUT is %q: set true or false", c.rawBackchannelLogout)
	}
	c.AutoCreate, c.PasswordLogin, c.BackchannelLogout = autoCreate, passwordLogin, backchannelLogout
	if c.Issuer == "" {
		switch {
		case c.ClientID != "" || c.ClientSecret != "" || c.ClientSecretFile != "":
			return errors.New("OIDC_CLIENT_ID or OIDC_CLIENT_SECRET is set without OIDC_ISSUER: set the issuer address of the provider, or remove the OIDC variables")
		case !passwordLogin:
			return errors.New("OIDC_PASSWORD_LOGIN=false needs a provider (OIDC_ISSUER, OIDC_CLIENT_ID, OIDC_CLIENT_SECRET): without one nobody but the administrators could sign in")
		}
		return nil
	}
	u, err := url.Parse(c.Issuer)
	if err != nil || (u.Scheme != "https" && u.Scheme != "http") || u.Host == "" || u.RawQuery != "" || u.Fragment != "" {
		return fmt.Errorf("OIDC_ISSUER %q is not an http(s) address such as https://auth.example.com/application/o/mindsift/", c.Issuer)
	}
	if c.ClientID == "" {
		return errors.New("OIDC_ISSUER is set but OIDC_CLIENT_ID is missing")
	}
	if c.ClientSecretFile != "" {
		if c.ClientSecret != "" {
			return errors.New("OIDC_CLIENT_SECRET and OIDC_CLIENT_SECRET_FILE are both set: set only one of them")
		}
		data, err := os.ReadFile(c.ClientSecretFile)
		if err != nil {
			return fmt.Errorf("reading OIDC_CLIENT_SECRET_FILE failed: %w", err)
		}
		c.ClientSecret = strings.TrimSpace(string(data))
		if c.ClientSecret == "" {
			return fmt.Errorf("OIDC_CLIENT_SECRET_FILE %s is empty", c.ClientSecretFile)
		}
	}
	if c.ClientSecret == "" {
		return errors.New("OIDC_ISSUER is set but OIDC_CLIENT_SECRET (or OIDC_CLIENT_SECRET_FILE) is missing")
	}
	if c.Name == "" {
		c.Name = "SSO"
	}
	if len(c.Scopes) == 0 {
		c.Scopes = append([]string{}, DefaultOIDCScopes...)
		if c.AdminGroup != "" {
			c.Scopes = append(c.Scopes, "groups")
		}
	} else if !slices.Contains(c.Scopes, "openid") {
		c.Scopes = append([]string{"openid"}, c.Scopes...)
	}
	return nil
}

// InitialAdmin is the first administrator given by the environment. Password is kept exactly as set
// (spaces count, as in the setup wizard) and never logged. PasswordFile (ADMIN_PASSWORD_FILE, e.g. a
// Docker secret, so the password is not in the container's environment) is read only when the account is
// created (ResolvePassword).
type InitialAdmin struct {
	User         string
	Password     string
	PasswordFile string
	Email        string
}

// Set reports whether any of the variables is given.
func (a InitialAdmin) Set() bool {
	return a.User != "" || strings.TrimSpace(a.Password) != "" || a.PasswordFile != "" || a.Email != ""
}

// ResolvePassword gives the password from ADMIN_PASSWORD or, when ADMIN_PASSWORD_FILE is set, from that
// file (without the line break at its end). Both set, or a file that cannot be read or holds nothing, is
// an error; the errors name the path but never the file's content.
func (a InitialAdmin) ResolvePassword() (string, error) {
	if a.PasswordFile == "" {
		return a.Password, nil
	}
	if a.Password != "" {
		return "", errors.New("ADMIN_PASSWORD and ADMIN_PASSWORD_FILE are both set: set only one of them")
	}
	data, err := os.ReadFile(a.PasswordFile)
	if err != nil {
		return "", fmt.Errorf("reading ADMIN_PASSWORD_FILE failed: %w", err)
	}
	password := strings.TrimRight(string(data), "\r\n")
	if strings.TrimSpace(password) == "" {
		return "", fmt.Errorf("ADMIN_PASSWORD_FILE %s is empty", a.PasswordFile)
	}
	return password, nil
}

// MediaConfig limits uploads of images and audio recordings in notes. Sizes in MB; QuotaMB 0 = no limit
// per user. The demo uses DemoMaxMB for every file. MaxImageMB / MaxAudioMB 0 and QuotaMB -1 (not
// set): the administration decides.
type MediaConfig struct {
	MaxImageMB int
	MaxAudioMB int
	QuotaMB    int
	DemoMaxMB  int
	// ImageQuality: MEDIA_IMAGE_QUALITY=high|medium|low|off fixes how strongly the app compresses pictures
	// before uploading them; empty leaves it to the system settings.
	ImageQuality string
	// AudioCompression: MEDIA_AUDIO_COMPRESSION=recordings|off; AudioBitrate: MEDIA_AUDIO_BITRATE in
	// kbit/s; AudioUploads: MEDIA_AUDIO_UPLOADS (false: recordings only). Empty, 0 or nil leaves each to
	// the system settings, as MaxAudioMB 0 (MEDIA_MAX_AUDIO_MB not set) does for the audio limit.
	AudioCompression string
	AudioBitrate     int
	AudioUploads     *bool
	// Images: MEDIA_IMAGES=false refuses new images in notes; ExternalImages: MEDIA_EXTERNAL_IMAGES=false
	// refuses images from other addresses. nil leaves each to the system settings.
	Images         *bool
	ExternalImages *bool
	// Files: MEDIA_FILES=false refuses new file attachments in notes; MaxFileMB: MEDIA_MAX_FILE_MB, the
	// largest attachment. nil and 0 leave each to the system settings.
	Files     *bool
	MaxFileMB int
}

// SpeechConfig: with URL set, voice input is transcribed by a self-hosted, OpenAI-compatible Whisper
// server (e.g. speaches); otherwise the browser's own speech recognition is used. Config.Speech holds
// what the STT_* variables set (empty, 0 or nil: not set, the administration decides; each set value
// fixes its field there); the server works with the merged values (api.Server.speech).
type SpeechConfig struct {
	URL            string // base URL, e.g. http://whisper:8000
	Model          string
	APIKey         string
	Disabled       bool // STT_DISABLED=true hides voice input everywhere
	NoBrowser      bool // STT_ALLOW_BROWSER=false forbids the browser's recognition (it sends audio to Google/Microsoft)
	BrowserAllowed bool // STT_ALLOW_BROWSER=true: allowed, and the administration cannot forbid it
	MaxSeconds     int  // recordings stop after this long (enforced in the browser)
	MaxUploadMB    int
	MaxParallel    int // transcriptions running at the same time; more wait in line
	PerUserPerHour int
	TimeoutSeconds int
	VADFilter      *bool // ask the Whisper server to skip silence (fewer made-up repetitions); speaches understands it
	// Chunked: the app sends a recording in pieces while the person speaks (default on); ChunkSeconds is
	// the longest piece (cut earlier at a short pause)
	Chunked      *bool
	ChunkSeconds int
	// DefaultModel: STT_DEFAULT_MODEL, the model until the administration chooses one (does not fix it,
	// unlike STT_MODEL); the install script writes it
	DefaultModel string
}

// Defaults of voice input where neither STT_* nor the administration says anything
const (
	DefaultSTTModel          = "deepdml/faster-whisper-large-v3-turbo-ct2"
	DefaultSTTMaxSeconds     = 600
	DefaultSTTMaxUploadMB    = 25
	DefaultSTTMaxParallel    = 1
	DefaultSTTPerUserPerHour = 60
	DefaultSTTTimeoutSeconds = 120
	DefaultSTTChunkSeconds   = 8
)

// Mode is "server", "browser" or "off". The demo never uses the server, so visitors cannot keep
// its CPU busy.
func (s SpeechConfig) Mode(demo bool) string {
	switch {
	case s.Disabled:
		return "off"
	case s.URL != "" && !demo:
		return "server"
	case s.NoBrowser:
		return "off"
	default:
		return "browser"
	}
}

type LegalTexts struct {
	ImprintURL, ImprintContent     string
	PrivacyURL, PrivacyContent     string
	CustomLinkLabel, CustomLinkURL string
}

// Publicly known JWT secrets: the old code default and every example value ever published in
// .env.example, docker-compose.yml, the README, the docs or on the website. Signing with one of them
// would let anyone forge login tokens. Values shorter than minJWTSecretLength are refused anyway; the
// short examples stay listed so the log calls them what they are.
var insecureJWTSecrets = map[string]bool{
	"mindsift-default-selfhosted-jwt-secret-key-2026":  true,
	"change_this_to_a_secure_random_key_min_32_chars":  true,
	"put-a-long-random-value-here":                     true,
	"hier-ein-langer-zufaelliger-wert":                 true,
	"hier-einen-langen-geheimen-zufallswert-eintragen": true,
	"dein-sehr-langer-zufaelliger-geheimer-schluessel": true,
	"dein-geheimer-schluessel":                         true,
	"a-long-random-value":                              true,
	"un-valor-largo-y-aleatorio":                       true,
	"une-valeur-longue-et-aleatoire":                   true,
	"un-valore-lungo-e-casuale":                        true,
	"changeme":                                         true,
	"secret":                                           true,
}

// minJWTSecretLength: shorter JWT_SECRET values are ignored like the placeholders.
const minJWTSecretLength = 32

const jwtSecretFile = "jwt.secret"

// jwtSecretHowTo ends the warnings about an ignored JWT_SECRET.
const jwtSecretHowTo = "To sign with your own secret, set JWT_SECRET to at least 32 random characters (e.g. from: openssl rand -hex 32); to keep the generated one, remove JWT_SECRET."

// resolveJWTSecret uses JWT_SECRET when it is a real value of at least minJWTSecretLength characters.
// Otherwise (unset, a published placeholder or too short) it takes the random secret kept in the data
// directory, generating it on the first start, so logins survive restarts without anybody being able
// to forge tokens with a known or guessable value. The secret itself is never logged.
func resolveJWTSecret(fromEnv, dataDir string) string {
	v := strings.TrimSpace(fromEnv)
	if v != "" && !insecureJWTSecrets[v] && len(v) >= minJWTSecretLength {
		return v
	}
	path := filepath.Join(dataDir, jwtSecretFile)
	switch {
	case insecureJWTSecrets[v]:
		slog.Warn("JWT_SECRET is a publicly known example value and is ignored: sign-ins are signed with the random secret in the data directory instead. "+
			"Sign-ins made with the example value are no longer valid, so everyone has to sign in again once. "+jwtSecretHowTo, "path", path)
	case v != "":
		slog.Warn("JWT_SECRET is shorter than 32 characters and is ignored: sign-ins are signed with the random secret in the data directory instead. "+
			"Sign-ins made with the short value are no longer valid, so everyone has to sign in again once. "+jwtSecretHowTo, "path", path)
	}
	if data, err := os.ReadFile(path); err == nil {
		if s := strings.TrimSpace(string(data)); len(s) >= minJWTSecretLength {
			return s
		}
	}
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		panic("crypto/rand: " + err.Error())
	}
	secret := hex.EncodeToString(buf)
	_ = os.MkdirAll(dataDir, 0o755)
	if err := os.WriteFile(path, []byte(secret+"\n"), 0o600); err != nil {
		slog.Error("Saving the generated JWT secret failed – sign-ins only last until the next restart", "path", path, "error", err)
	} else if v == "" {
		slog.Warn("No JWT_SECRET set: generated a random secret and saved it in the data directory. Better set JWT_SECRET for production.", "path", path)
	} else {
		slog.Info("Generated a random JWT secret and saved it in the data directory", "path", path)
	}
	return secret
}

const secretsKeyFile = "secrets.key"

// resolveSecretsKey: the key for hidden values in notes. SECRETS_KEY (any long random string) keeps it
// out of the data directory, so a copy of the database alone reveals nothing; otherwise a random key is
// generated once and kept in the data directory. Its own key and not one derived from JWT_SECRET, so
// changing JWT_SECRET (signing everyone out) does not lose the values.
// source says where the key came from (the start checks it against the stored values, api/secrets_check.go).
func resolveSecretsKey(fromEnv, dataDir string) (key []byte, source string) {
	if v := strings.TrimSpace(fromEnv); v != "" {
		if len(v) < 32 {
			slog.Warn("SECRETS_KEY is shorter than 32 characters – please use a longer random value")
		}
		sum := sha256.Sum256([]byte(v))
		return sum[:], SecretsKeyFromEnv
	}
	path := filepath.Join(dataDir, secretsKeyFile)
	if data, err := os.ReadFile(path); err == nil {
		if key, err := hex.DecodeString(strings.TrimSpace(string(data))); err == nil && len(key) == 32 {
			return key, secretsKeyFile
		}
	}
	key = make([]byte, 32)
	if _, err := rand.Read(key); err != nil {
		panic("crypto/rand: " + err.Error())
	}
	_ = os.MkdirAll(dataDir, 0o755)
	if err := os.WriteFile(path, []byte(hex.EncodeToString(key)+"\n"), 0o600); err != nil {
		slog.Error("Saving the generated key for hidden values failed – they cannot be read after a restart", "path", path, "error", err)
	}
	return key, "generated"
}

// SecretsKeyFromEnv: SecretsKeySource of a key given by the SECRETS_KEY variable
const SecretsKeyFromEnv = "SECRETS_KEY"

// BackupSecretsKey: the key complete backups carry as secrets.key, so a move to a new server needs no
// manual step. nil when SECRETS_KEY gives the key (it lives outside the data directory on purpose and
// travels the same way) or BACKUP_EXCLUDE_SECRETS_KEY=true.
func (c *Config) BackupSecretsKey() []byte {
	if c.BackupExcludeSecretsKey || c.SecretsKeySource == SecretsKeyFromEnv || len(c.SecretsKey) != 32 {
		return nil
	}
	return c.SecretsKey
}

// TakeRestoredSecretsKey: the key the store opened with after a restore that brought its own secrets.key
// (storage.OpenStoreWithRestore), now in the data folder; the server seals and opens with it from here on.
func (c *Config) TakeRestoredSecretsKey(key []byte) {
	if len(key) == 32 && !bytes.Equal(key, c.SecretsKey) && c.SecretsKeySource != SecretsKeyFromEnv {
		c.SecretsKey, c.SecretsKeySource = key, secretsKeyFile
	}
}

// BackupSecretsKeyFromEnv is BackupSecretsKey for the command line (mindsift check --backup), which loads
// no whole configuration: secrets.key of the data directory as it is (nothing generated), nil as above.
func BackupSecretsKeyFromEnv(dataDir string) []byte {
	if strings.TrimSpace(os.Getenv("SECRETS_KEY")) != "" {
		return nil
	}
	if envBool("BACKUP_EXCLUDE_SECRETS_KEY", false) {
		return nil
	}
	data, err := os.ReadFile(filepath.Join(dataDir, secretsKeyFile))
	if err != nil {
		return nil
	}
	key, err := hex.DecodeString(strings.TrimSpace(string(data)))
	if err != nil || len(key) != 32 {
		return nil
	}
	return key
}

// MinMetricsTokenLength: shorter tokens leave /metrics off (it would be guessable).
const MinMetricsTokenLength = 16

// resolveMetricsToken reads METRICS_TOKEN or, for a Docker secret, the file in METRICS_TOKEN_FILE. A token
// that is too short switches /metrics off with a warning instead of opening it.
func resolveMetricsToken() string {
	token := strings.TrimSpace(os.Getenv("METRICS_TOKEN"))
	if path := strings.TrimSpace(os.Getenv("METRICS_TOKEN_FILE")); token == "" && path != "" {
		data, err := os.ReadFile(path)
		if err != nil {
			slog.Warn("Reading METRICS_TOKEN_FILE failed, /metrics stays off", "error", err)
			return ""
		}
		token = strings.TrimSpace(string(data))
	}
	if token != "" && len(token) < MinMetricsTokenLength {
		slog.Warn("METRICS_TOKEN is shorter than 16 characters, /metrics stays off", "length", len(token))
		return ""
	}
	return token
}

// legalContent reads Markdown from NAME or, for longer texts, from the file named in NAME_FILE.
func legalContent(name string) string {
	if v := strings.TrimSpace(os.Getenv(name)); v != "" {
		return v
	}
	if path := strings.TrimSpace(os.Getenv(name + "_FILE")); path != "" {
		data, err := os.ReadFile(path)
		if err != nil {
			slog.Warn("Reading the legal text failed", "variable", name+"_FILE", "error", err)
			return ""
		}
		return strings.TrimSpace(string(data))
	}
	return ""
}

// legalURL accepts only http(s) links, so a misconfiguration cannot inject javascript: URLs.
func legalURL(name string) string {
	v := strings.TrimSpace(os.Getenv(name))
	if v == "" {
		return ""
	}
	if !strings.HasPrefix(v, "https://") && !strings.HasPrefix(v, "http://") {
		slog.Warn("Legal text URL ignored: only http(s) allowed", "variable", name)
		return ""
	}
	return v
}

// legalCustomLink accepts only https links for the custom footer link.
func legalCustomLink(labelVar, urlVar string) (string, string) {
	u := strings.TrimSpace(os.Getenv(urlVar))
	if u == "" {
		return "", ""
	}
	if !strings.HasPrefix(u, "https://") {
		slog.Warn("Custom link URL ignored: only https allowed", "variable", urlVar, "url", u)
		return "", ""
	}
	label := strings.TrimSpace(os.Getenv(labelVar))
	return label, u
}

// DatabasePathFromEnv: the SQLite file from DATABASE_URL, else mindsift.db in DATA_DIR (./data). The
// command line (internal/cli) opens the same file as the server without the rest of Load.
func DatabasePathFromEnv() string {
	dbPath := filepath.Join(getEnv("DATA_DIR", "./data"), "mindsift.db")
	dbURL := getEnv("DATABASE_URL", "")
	if strings.HasPrefix(dbURL, "sqlite://") {
		dbPath = strings.TrimPrefix(dbURL, "sqlite://")
	} else if strings.HasPrefix(dbURL, "postgres") {
		slog.Warn("DATABASE_URL names a Postgres database, which MindSift does not support – using the SQLite file instead", "path", dbPath)
	} else if dbURL != "" {
		dbPath = dbURL
	}
	return dbPath
}

// DemoModeFromEnv: MINDSIFT_DEMO is the name; MINDA_DEMO and DEMO_MODE are earlier names that still switch it on.
func DemoModeFromEnv() bool {
	for _, name := range []string{"MINDSIFT_DEMO", "MINDA_DEMO", "DEMO_MODE"} {
		if envBool(name, false) {
			return true
		}
	}
	return false
}

func Load() *Config {
	port := getEnv("PORT", "8080")
	dataDir := getEnv("DATA_DIR", "./data")
	dbPath := DatabasePathFromEnv()

	jwtSecret := resolveJWTSecret(os.Getenv("JWT_SECRET"), filepath.Dir(dbPath))
	secretsKey, secretsKeySource := resolveSecretsKey(os.Getenv("SECRETS_KEY"), filepath.Dir(dbPath))
	baseURL := getEnv("BASE_URL", "http://localhost:"+port)
	allowReg := envBool("ALLOW_REGISTRATION", false)

	debug := envBool("DEBUG", false)
	logLevel := logLevelFromEnv(debug)

	demoMode := DemoModeFromEnv()

	smtpHost := getEnv("SMTP_HOST", "")
	smtpPort := getEnv("SMTP_PORT", "587")
	smtpUser := getEnv("SMTP_USER", "")
	smtpPass := getEnv("SMTP_PASS", "")
	smtpFrom := getEnv("SMTP_FROM", "")
	smtpTLS := envBool("SMTP_TLS", true)
	smtpSkipVerify := envBool("SMTP_SKIP_VERIFY", false)
	allowBrowserSpeech := envBoolPtr("STT_ALLOW_BROWSER")

	return &Config{
		Port:                    port,
		DataDir:                 dataDir,
		DatabasePath:            dbPath,
		JWTSecret:               jwtSecret,
		SecretsKey:              secretsKey,
		SecretsKeySource:        secretsKeySource,
		MetricsToken:            resolveMetricsToken(),
		BaseURL:                 baseURL,
		BaseURLSet:              strings.TrimSpace(os.Getenv("BASE_URL")) != "",
		AllowRegistration:       allowReg,
		RegistrationMode:        registrationMode(allowReg),
		RegistrationDomains:     strings.TrimSpace(os.Getenv("REGISTRATION_DOMAINS")),
		RegistrationVerifyEmail: boolEnvOrEmpty("REGISTRATION_VERIFY_EMAIL"),
		LogLevel:                logLevel,
		Debug:                   debug,
		DemoMode:                demoMode,
		DemoResetMinutes:        demoResetMinutes(),
		TrustedProxies:          getEnv("TRUSTED_PROXIES", "private"),
		RetentionAllowNever:     envBoolPtr("RETENTION_ALLOW_NEVER"),
		MCPEnabled:              envBoolPtr("MCP_ENABLED"),
		RESTAPIKeysOff:          !envBool("API_KEYS_ENABLED", true),
		PeopleSearch:            envBoolPtr("PEOPLE_SEARCH"),
		PublicLinks:             envBoolPtr("PUBLIC_LINKS"),
		PublicLinkMaxDays:       publicLinkMaxDaysFromEnv(),
		CalendarFeeds:           envBoolPtr("CALENDAR_FEEDS"),
		UpdateCheckOff:          !envBool("UPDATE_CHECK", true),
		DefaultLanguage:         defaultLanguage(demoMode),
		DisableLoginProtection:  !envBool("LOGIN_PROTECTION", true),
		OAuthIdleDays:           envInt("OAUTH_IDLE_DAYS", 90, 0, 36500),
		SMTPHost:                smtpHost,
		SMTPPort:                smtpPort,
		SMTPUser:                smtpUser,
		SMTPPass:                smtpPass,
		SMTPFrom:                smtpFrom,
		SMTPFromName:            getEnv("SMTP_FROM_NAME", "MindSift"),
		SMTPTLS:                 smtpTLS,
		SMTPSkipVerify:          smtpSkipVerify,
		SMTPDisabled:            envBool("SMTP_DISABLED", false),
		InstanceName:            strings.TrimSpace(getEnv("INSTANCE_NAME", "")),
		LinkPreviews:            envBoolPtr("LINK_PREVIEWS"),
		PushKnownServicesOnly:   envBoolPtr("PUSH_KNOWN_SERVICES_ONLY"),
		AllowPrivateWebhooks:    envBoolPtr("ALLOW_PRIVATE_WEBHOOKS"),
		BackupEnabled:           envBoolPtr("BACKUP_ENABLED"),
		BackupTime:              backupTimeFromEnv(),
		BackupRetentionDays:     envInt("BACKUP_RETENTION_DAYS", 0, 1, 365),
		BackupExcludeSecretsKey: envBool("BACKUP_EXCLUDE_SECRETS_KEY", false),
		Speech: SpeechConfig{
			URL:            strings.TrimRight(getEnv("STT_URL", ""), "/"),
			Model:          strings.TrimSpace(getEnv("STT_MODEL", "")),
			APIKey:         getEnv("STT_API_KEY", ""),
			Disabled:       envBool("STT_DISABLED", false),
			NoBrowser:      allowBrowserSpeech != nil && !*allowBrowserSpeech,
			BrowserAllowed: allowBrowserSpeech != nil && *allowBrowserSpeech,
			MaxSeconds:     envInt("STT_MAX_SECONDS", 0, 5, 3600),
			MaxUploadMB:    envInt("STT_MAX_UPLOAD_MB", 0, 1, 500),
			MaxParallel:    envInt("STT_MAX_PARALLEL", 0, 1, 32),
			PerUserPerHour: envInt("STT_PER_USER_PER_HOUR", 0, 1, 100000),
			TimeoutSeconds: envInt("STT_TIMEOUT_SECONDS", 0, 5, 3600),
			VADFilter:      envBoolPtr("STT_VAD_FILTER"),
			Chunked:        envBoolPtr("STT_CHUNKED"),
			ChunkSeconds:   envInt("STT_CHUNK_SECONDS", 0, 2, 30),
			DefaultModel:   strings.TrimSpace(getEnv("STT_DEFAULT_MODEL", "")),
		},
		NotifyDigestMinutes: envInt("NOTIFY_DIGEST_MINUTES", 5, 1, 1440),
		DrawLiveMaxMB:       envInt("DRAW_LIVE_MAX_MB", drawLiveDefaultMB(memoryLimit()), 1, 4096),
		RestoreUploadMaxGB:  envInt("RESTORE_UPLOAD_MAX_GB", 100, 1, 10000),
		VAPIDPublicKey:      strings.TrimSpace(os.Getenv("VAPID_PUBLIC_KEY")),
		VAPIDPrivateKey:     strings.TrimSpace(os.Getenv("VAPID_PRIVATE_KEY")),
		VAPIDSubject:        strings.TrimSpace(os.Getenv("VAPID_SUBJECT")),
		InitialAdmin: InitialAdmin{
			User:         strings.TrimSpace(os.Getenv("ADMIN_USER")),
			Password:     os.Getenv("ADMIN_PASSWORD"),
			PasswordFile: strings.TrimSpace(os.Getenv("ADMIN_PASSWORD_FILE")),
			Email:        strings.TrimSpace(os.Getenv("ADMIN_EMAIL")),
		},
		OIDC:          loadOIDC(),
		ClamAVAddress: strings.TrimSpace(os.Getenv("CLAMAV_ADDRESS")),
		Media: MediaConfig{
			MaxImageMB:       envInt("MEDIA_MAX_IMAGE_MB", 0, 1, 1000),
			MaxAudioMB:       envInt("MEDIA_MAX_AUDIO_MB", 0, 1, 2000),
			QuotaMB:          envInt("MEDIA_QUOTA_MB", -1, 0, 10000000),
			DemoMaxMB:        envInt("MEDIA_DEMO_MAX_MB", 3, 1, 100),
			ImageQuality:     imageQualityFromEnv(),
			AudioCompression: audioCompressionFromEnv(),
			AudioBitrate:     envInt("MEDIA_AUDIO_BITRATE", 0, 8, 320),
			AudioUploads:     envBoolPtr("MEDIA_AUDIO_UPLOADS"),
			Images:           envBoolPtr("MEDIA_IMAGES"),
			ExternalImages:   envBoolPtr("MEDIA_EXTERNAL_IMAGES"),
			Files:            envBoolPtr("MEDIA_FILES"),
			MaxFileMB:        envInt("MEDIA_MAX_FILE_MB", 0, 1, 10000),
		},
		Legal: func() LegalTexts {
			customLabel, customURL := legalCustomLink("LEGAL_CUSTOM_LINK_LABEL", "LEGAL_CUSTOM_LINK_URL")
			return LegalTexts{
				ImprintURL:      legalURL("LEGAL_IMPRINT_URL"),
				ImprintContent:  legalContent("LEGAL_IMPRINT_CONTENT"),
				PrivacyURL:      legalURL("LEGAL_PRIVACY_URL"),
				PrivacyContent:  legalContent("LEGAL_PRIVACY_CONTENT"),
				CustomLinkLabel: customLabel,
				CustomLinkURL:   customURL,
			}
		}(),
	}
}

// logLevelFromEnv: LOG_LEVEL, or debug while DEBUG is on.
func logLevelFromEnv(debug bool) string {
	if debug {
		return "debug"
	}
	return strings.ToLower(getEnv("LOG_LEVEL", "info"))
}

// LogJSONFromEnv: LOG_FORMAT=json, the log as one JSON object per line (for Loki, ELK and the like)
// instead of key=value text.
func LogJSONFromEnv() bool {
	return strings.EqualFold(strings.TrimSpace(getEnv("LOG_FORMAT", "text")), "json")
}

// LogLevelFromEnv is the level Load gives Config.LogLevel, read before Load: the server sets up its logger
// first, so the messages of Load itself (a generated JWT secret, ignored variables) are already in its
// format and filtered by its level.
// DEBUG is read without a warning here: Load warns about a value that is no yes/no, once the logger is set up.
func LogLevelFromEnv() slog.Level {
	debug, _ := parseBool(os.Getenv("DEBUG"), false)
	return (&Config{LogLevel: logLevelFromEnv(debug)}).SlogLevel()
}

// SlogLevel parses Config.LogLevel into a standard slog.Level.
func (c *Config) SlogLevel() slog.Level {
	switch strings.ToLower(strings.TrimSpace(c.LogLevel)) {
	case "debug":
		return slog.LevelDebug
	case "warn", "warning":
		return slog.LevelWarn
	case "error":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}

func getEnv(key, fallback string) string {
	if val, ok := os.LookupEnv(key); ok && strings.TrimSpace(val) != "" {
		return strings.TrimSpace(val)
	}
	return fallback
}

// envInt reads a whole number within [min, max]; anything else falls back to def (with a warning).
func envInt(key string, def, min, max int) int {
	raw := getEnv(key, "")
	if raw == "" {
		return def
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n < min || n > max {
		slog.Warn("Invalid value, using the default", "variable", key, "value", raw, "default", def)
		return def
	}
	return n
}

// drawLiveDefaultMB: a twelfth of the memory the server may use, so full live drawings take at most about
// a quarter of it (measured: ~3 MB of memory per MB held), between 16 and 128 MB; 64 when nothing is known.
func drawLiveDefaultMB(limit int64) int {
	if limit <= 0 {
		return 64
	}
	return min(max(int(limit/12>>20), 16), 128)
}

// memoryLimit: what the server may use, in bytes: GOMEMLIMIT (the entrypoint sets it from a container
// limit), else the machine's memory (/proc/meminfo, Linux only); 0 when neither is known.
func memoryLimit() int64 {
	if l := debug.SetMemoryLimit(-1); l > 0 && l < math.MaxInt64 {
		return l
	}
	data, err := os.ReadFile("/proc/meminfo")
	if err != nil {
		return 0
	}
	for _, line := range strings.Split(string(data), "\n") {
		if f := strings.Fields(line); len(f) >= 2 && f[0] == "MemTotal:" {
			if kb, err := strconv.ParseInt(f[1], 10, 64); err == nil {
				return kb << 10
			}
		}
	}
	return 0
}

// envBool reads a yes/no variable (parseBool); unset gives def, any other value def with a warning.
func envBool(key string, def bool) bool {
	if v := envBoolPtr(key); v != nil {
		return *v
	}
	return def
}

// EnvBool is envBool for the desktop app (desktop/), so its own switches take the same values.
func EnvBool(key string, def bool) bool { return envBool(key, def) }

// envBoolPtr reads a yes/no variable (parseBool) whose absence means "the admin settings decide": nil when
// unset, and nil with a warning for any other value.
func envBoolPtr(key string) *bool {
	raw := getEnv(key, "")
	if raw == "" {
		return nil
	}
	v, ok := parseBool(raw, false)
	if !ok {
		slog.Warn("Invalid value, ignored: allowed are true/false, 1/0, yes/no and on/off", "variable", key, "value", raw)
		return nil
	}
	return &v
}

// demoResetMinutes: DEMO_RESET_MINUTES, 0 = never; up to a year
func demoResetMinutes() int { return envInt("DEMO_RESET_MINUTES", 20, 0, 525600) }

// registrationMode reads REGISTRATION_MODE; unknown values are ignored ("" = admin settings decide).
func registrationMode(allowReg bool) string {
	switch m := strings.ToLower(strings.TrimSpace(os.Getenv("REGISTRATION_MODE"))); m {
	case "closed", "approval", "domain", "domain+approval", "open":
		return m
	case "":
	default:
		slog.Warn("Unknown REGISTRATION_MODE, ignored", "value", m)
	}
	if allowReg {
		return "open"
	}
	return ""
}

// boolEnvOrEmpty: "true" or "false" when the variable is set to a yes/no value, "" when unset or invalid.
func boolEnvOrEmpty(key string) string {
	if v := envBoolPtr(key); v != nil {
		return strconv.FormatBool(*v)
	}
	return ""
}

// publicLinkMaxDaysFromEnv reads PUBLIC_LINKS_MAX_DAYS: 0 (also unset or invalid) means the system
// settings decide; more than MaxPublicLinkDays is cut down to it.
func publicLinkMaxDaysFromEnv() int {
	return min(envInt("PUBLIC_LINKS_MAX_DAYS", 0, 0, math.MaxInt32), MaxPublicLinkDays)
}

// imageQualityFromEnv reads MEDIA_IMAGE_QUALITY (high, medium or low); anything else is ignored with a
// warning and leaves the level to the system settings.
func imageQualityFromEnv() string {
	v := strings.ToLower(strings.TrimSpace(os.Getenv("MEDIA_IMAGE_QUALITY")))
	switch v {
	case "", "high", "medium", "low", "off":
		return v
	}
	slog.Warn("MEDIA_IMAGE_QUALITY ignored: allowed are high, medium, low and off", "value", v)
	return ""
}

// audioCompressionFromEnv reads MEDIA_AUDIO_COMPRESSION (recordings or off); anything else is ignored
// with a warning and leaves it to the system settings.
func audioCompressionFromEnv() string {
	v := strings.ToLower(strings.TrimSpace(os.Getenv("MEDIA_AUDIO_COMPRESSION")))
	switch v {
	case "", "recordings", "off":
		return v
	}
	slog.Warn("MEDIA_AUDIO_COMPRESSION ignored: allowed are recordings and off", "value", v)
	return ""
}

// backupTimeFromEnv reads BACKUP_TIME (HH:MM, 24 hours); anything else is ignored with a warning.
func backupTimeFromEnv() string {
	v := strings.TrimSpace(os.Getenv("BACKUP_TIME"))
	if v == "" {
		return ""
	}
	if t, err := time.Parse("15:04", v); err != nil || t.Format("15:04") != v {
		slog.Warn("BACKUP_TIME ignored: expected HH:MM (24 hours)", "value", v)
		return ""
	}
	return v
}

// MaxPublicLinkDays is the hard limit for public links (storage.MaxPublicLinkDays): there is no link
// that lives for good.
const MaxPublicLinkDays = 14

// defaultLanguage: DEFAULT_LANGUAGE; the demo starts in English unless it says otherwise.
func defaultLanguage(demoMode bool) string {
	if v := i18n.Normalize(os.Getenv("DEFAULT_LANGUAGE")); v != "" || !demoMode {
		return v
	}
	return "en"
}
