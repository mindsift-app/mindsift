package domain

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/drawing"
)

// NewID generates a readable prefixed ID (e.g. th_4f1c09e2b7a35d68c0e1f2a3). 96 random bits keep
// collisions out of reach; older IDs with 40 bits stay valid (FLAW-32).
func NewID(prefix string) string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%s_%s", prefix, hex.EncodeToString(b))
}

// NowISO returns the current UTC timestamp in ISO-8601 format
func NowISO() string {
	return time.Now().UTC().Format(time.RFC3339)
}

// A hashtag starts the text or follows whitespace or "(". Fragments in links (example.com/blog#ueberschrift)
// and words like "C#" are not tags. The browser uses the same rule (lib/markdown.tsx, lib/api.ts).
var hashtagRegex = regexp.MustCompile(`(?:^|[\s(])#([\p{L}\p{N}_-]+)`)

// legacyHashtagRegex is the rule before anchors were excluded; only used to clean up stored tags.
var legacyHashtagRegex = regexp.MustCompile(`#([\p{L}\p{N}_-]+)`)

// StaleAnchorTags returns tags the old rule found in content that the current rule does not, i.e. tags that
// only came from URL fragments and similar.
func StaleAnchorTags(content string) []string {
	current := map[string]bool{}
	for _, t := range ExtractTags(content) {
		current[t] = true
	}
	var stale []string
	seen := map[string]bool{}
	for _, m := range legacyHashtagRegex.FindAllStringSubmatch(content, -1) {
		t := strings.ToLower(m[1])
		if !current[t] && !seen[t] {
			seen[t] = true
			stale = append(stale, t)
		}
	}
	return stale
}

// ExtractTags extracts #hashtags from content
func ExtractTags(content string) []string {
	matches := hashtagRegex.FindAllStringSubmatch(content, -1)
	seen := make(map[string]bool)
	tags := make([]string, 0, len(matches))
	for _, m := range matches {
		if len(m) > 1 {
			tag := strings.ToLower(m[1])
			if !seen[tag] {
				seen[tag] = true
				tags = append(tags, tag)
			}
		}
	}
	return tags
}

type User struct {
	ID                  string   `json:"id"`
	Email               string   `json:"email"`
	Username            string   `json:"username,omitempty"`
	PasswordHash        string   `json:"-"`
	DisplayName         string   `json:"displayName"`
	AvatarURL           string   `json:"avatarUrl,omitempty"`
	Role                string   `json:"role"` // admin | manager | member
	IsActive            bool     `json:"isActive"`
	TokenVersion        int      `json:"tokenVersion"`
	AlarmChannels       []string `json:"alarmChannels"` // email | discord | webhook
	DiscordWebhookURL   string   `json:"discordWebhookUrl"`
	CustomWebhookURL    string   `json:"customWebhookUrl"`
	NotifyBeforeMinutes int      `json:"notifyBeforeMinutes"`
	// OrganizationIDs: the organizations the user belongs to (admin user list only)
	OrganizationIDs []string `json:"organizationIds,omitempty"`
	// Organizations: the user's own organizations with names (own profile only, to pick one for a group)
	Organizations []OrganizationRef `json:"organizations,omitempty"`
	CreatedAt     string            `json:"createdAt"`
	// Registered while registration needs approval and not approved yet (admin user list only)
	PendingApproval bool `json:"pendingApproval,omitempty"`
	// Registered and the e-mail address is not confirmed yet (admin user list only)
	EmailUnverified bool `json:"emailUnverified,omitempty"`
	// MFAEnabled: signs in with a second factor (only in the administration's user list)
	MFAEnabled bool `json:"mfaEnabled,omitempty"`
	// New login and alarm addresses waiting for the click on their link (own profile only)
	PendingEmail string `json:"pendingEmail,omitempty"`
	// EmailLinks: this server can mail confirmation links (mail server and BASE_URL; own profile only)
	EmailLinks bool `json:"emailLinks,omitempty"`
	// NoPassword: the account has no password of its own, it signs in through the OIDC provider (own profile
	// and admin user list); OIDC: it is linked to the provider (own profile only)
	NoPassword bool `json:"noPassword,omitempty"`
	OIDC       bool `json:"oidc,omitempty"`
	// MustChangePassword: a reset by the administration asked for an own password at the next sign-in; until
	// it is set, password sessions reach only that (own profile and admin user list)
	MustChangePassword bool `json:"mustChangePassword,omitempty"`
	// Only filled for the user's own profile (GET /auth/me, PATCH /auth/settings)
	NotificationSettings *NotificationSettings `json:"notificationSettings,omitempty"`
	// DoneRetentionDays: completed tasks are deleted this many days after ticking them off (0 = never)
	DoneRetentionDays int `json:"doneRetentionDays"`
	// VoiceInput: "" uses the server's Whisper (when set up), "browser" the browser's recognition
	VoiceInput string `json:"voiceInput"`
	// VoiceLanguage: "" follows the app language, "auto" lets Whisper detect it, else a Whisper language code
	VoiceLanguage string `json:"voiceLanguage"`
	// Language of the app: a supported code, or "" to follow the browser and then the server's default
	Language string `json:"language"`
	// Retention: how long finished and deleted things are kept (storage/retention.go);
	// RetentionNeverAllowed: whether "nie" may be chosen on this server
	Retention             *Retention `json:"retention,omitempty"`
	RetentionNeverAllowed bool       `json:"retentionNeverAllowed"`
	// TourOffered: the app already asked whether to take the guided tour (storage/tour.go). Only in the
	// own profile, so the app never reads a missing value as "not asked yet".
	TourOffered *bool `json:"tourOffered,omitempty"`
	// TypedRecognition: the app reads due dates and quantities from typed and dictated text (storage/
	// typed_recognition.go). Only in the own profile; missing counts as on.
	TypedRecognition *bool `json:"typedRecognition,omitempty"`
}

// Server roles: admins run everything, user managers ("Benutzerverwaltung") look after members,
// invites and organizations but not the server settings.
const (
	RoleAdmin   = "admin"
	RoleManager = "manager"
	RoleMember  = "member"
)

// Group roles (team_members.role): group admins manage the group's members and roles.
const (
	TeamRoleAdmin  = "admin"
	TeamRoleMember = "member"
)

// ValidTeamRole reports whether role is one of the group roles.
func ValidTeamRole(role string) bool {
	return role == TeamRoleAdmin || role == TeamRoleMember
}

// ValidRole reports whether role is one of the server roles.
func ValidRole(role string) bool {
	return role == RoleAdmin || role == RoleManager || role == RoleMember
}

// PublicUser is the safe view of another person: only what others need to find and recognise them in
// the directory and when sharing. It never carries private settings (webhooks, alarm e-mail, role,
// notification settings, token version). An allowlist, so new User fields do not leak by default.
type PublicUser struct {
	ID string `json:"id"`
	// Email only when the viewer typed it (lookup by exact address); others' addresses are not shown
	Email       string `json:"email,omitempty"`
	Username    string `json:"username,omitempty"`
	DisplayName string `json:"displayName"`
	AvatarURL   string `json:"avatarUrl,omitempty"`
	// Findable: the viewer may share with this person; others in the directory are only there because
	// they work on something together with the viewer (their names show there, nothing more)
	Findable bool `json:"findable"`
}

// ToPublicUser reduces a user to the fields others may see.
func ToPublicUser(u User) PublicUser {
	return PublicUser{
		ID:          u.ID,
		Username:    u.Username,
		DisplayName: u.DisplayName,
		AvatarURL:   u.AvatarURL,
	}
}

// ToPublicUsers maps a list of users to their public view.
func ToPublicUsers(users []User) []PublicUser {
	out := make([]PublicUser, 0, len(users))
	for _, u := range users {
		out = append(out, ToPublicUser(u))
	}
	return out
}

// NotificationSettings: which events reach a user over which channel, the daily summary and a pause.
type NotificationSettings struct {
	Paused            bool               `json:"paused"`
	IncludeOwnWatched bool               `json:"includeOwnWatched"`
	Events            NotificationEvents `json:"events"`
	DailySummary      DailySummary       `json:"dailySummary"`
}

type NotificationEvents struct {
	Due         ChannelChoice `json:"due"`         // task alarms (sent at once)
	Shared      ChannelChoice `json:"shared"`      // something was shared with me
	Assigned    ChannelChoice `json:"assigned"`    // someone assigned a task to me
	Mentioned   ChannelChoice `json:"mentioned"`   // someone @-mentioned me in a task or note
	TaskCreated ChannelChoice `json:"taskCreated"` // a task was added to a shared task list
	TaskDone    ChannelChoice `json:"taskDone"`    // a shared task was completed
	Watched     ChannelChoice `json:"watched"`     // a watched task changed
}

type ChannelChoice struct {
	Email   bool `json:"email"`
	Discord bool `json:"discord"`
	Webhook bool `json:"webhook"` // own webhook (customWebhookUrl), JSON payload
	Push    bool `json:"push"`    // web push to the user's browsers and phones
	// Desktop: a notification of the operating system, shown by the desktop app while one of its local
	// instances is open (only there: capability desktopNotify)
	Desktop bool `json:"desktop"`
}

// Any reports whether at least one channel is chosen.
func (c ChannelChoice) Any() bool { return c.Email || c.Discord || c.Webhook || c.Push || c.Desktop }

type DailySummary struct {
	Enabled bool   `json:"enabled"`
	Time    string `json:"time"` // HH:MM, server time zone
	Email   bool   `json:"email"`
	Discord bool   `json:"discord"`
	Webhook bool   `json:"webhook"`
	Push    bool   `json:"push"`
	Desktop bool   `json:"desktop"`
}

// Channels: the summary's channels as a choice
func (d DailySummary) Channels() ChannelChoice {
	return ChannelChoice{Email: d.Email, Discord: d.Discord, Webhook: d.Webhook, Push: d.Push, Desktop: d.Desktop}
}

// DefaultNotificationSettings for users who never saved any; task alarms follow the old alarm channels.
func DefaultNotificationSettings(alarmChannels []string) NotificationSettings {
	due := ChannelChoice{}
	for _, c := range alarmChannels {
		due.Email = due.Email || c == "email"
		due.Discord = due.Discord || c == "discord"
		due.Webhook = due.Webhook || c == "webhook"
	}
	return NotificationSettings{
		Events: NotificationEvents{
			Due:       due,
			Shared:    ChannelChoice{Email: true},
			Assigned:  ChannelChoice{Email: true},
			Mentioned: ChannelChoice{Email: true},
			Watched:   ChannelChoice{Email: true, Discord: true},
		},
		DailySummary: DailySummary{Time: "07:00", Email: true},
	}
}

// Channels returns the choice for an event kind (due, shared, assigned, mentioned, taskCreated, taskDone,
// watched).
func (n NotificationSettings) Channels(kind string) ChannelChoice {
	switch kind {
	case "due":
		return n.Events.Due
	case "shared":
		return n.Events.Shared
	case "assigned":
		return n.Events.Assigned
	case "mentioned":
		return n.Events.Mentioned
	case "taskCreated":
		return n.Events.TaskCreated
	case "taskDone":
		return n.Events.TaskDone
	case "watched":
		return n.Events.Watched
	}
	return ChannelChoice{}
}

type UserInvite struct {
	ID    string `json:"id"`
	Code  string `json:"code"`
	Email string `json:"email,omitempty"`
	Role  string `json:"role"` // always member: invites never make admins
	// Organizations the new account joins
	OrganizationIDs   []string `json:"organizationIds,omitempty"`
	OrganizationNames []string `json:"organizationNames,omitempty"`
	CreatedBy         string   `json:"createdBy"`
	ExpiresAt         string   `json:"expiresAt"`
	UsedBy            string   `json:"usedBy,omitempty"`
	// A link for several people: how often it may be used and how often it was
	MaxUses   int    `json:"maxUses"`
	UseCount  int    `json:"useCount"`
	CreatedAt string `json:"createdAt"`
	// Used up or expired: when the invite disappears from the list
	RemoveAt string `json:"removeAt,omitempty"`
}

type ThoughtStatus string

const (
	StatusInbox     ThoughtStatus = "inbox"
	StatusKept      ThoughtStatus = "kept"
	StatusDiscarded ThoughtStatus = "discarded"
	StatusConverted ThoughtStatus = "converted"
)

type SubTask struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	IsCompleted bool   `json:"isCompleted"`
	CreatedAt   string `json:"createdAt,omitempty"`
	// BlockID: the note checkbox this subtask is tied to, when its task is linked to a note
	BlockID string `json:"blockId,omitempty"`
}

type Thought struct {
	// IsWatching: the requesting user gets notified about changes (task watchers)
	IsWatching     bool          `json:"isWatching,omitempty"`
	ID             string        `json:"id"`
	UserID         string        `json:"userId"`
	Content        string        `json:"content"`
	Tags           []string      `json:"tags"`
	Priority       string        `json:"priority"` // low | normal | high | urgent
	Source         string        `json:"source"`   // manual | voice | webhook | agent
	Status         ThoughtStatus `json:"status"`
	IsCompleted    bool          `json:"isCompleted"`
	ConvertedType  string        `json:"convertedType,omitempty"`  // task | document | list_item | document_block
	ConvertedRefID string        `json:"convertedRefId,omitempty"` // referenced entity ID
	DocID          string        `json:"docId,omitempty"`
	BlockID        string        `json:"blockId,omitempty"`
	DueDate        string        `json:"dueDate,omitempty"`
	TaskListID     string        `json:"taskListId,omitempty"`
	KanbanStatus   string        `json:"kanbanStatus,omitempty"` // todo | in_progress | done
	Notes          string        `json:"notes,omitempty"`
	Subtasks       []SubTask     `json:"subtasks"`
	Assignees      []string      `json:"assignees"`            // user IDs; only people with access to the task list
	Recurrence     string        `json:"recurrence,omitempty"` // "" | daily | weekdays | weekly | monthly | yearly
	Reminders      []int         `json:"reminders"`            // minutes before the due date; empty = each person's lead time
	AlarmSent      bool          `json:"alarmSent,omitempty"`
	SortOrder      int           `json:"sortOrder"`
	CreatedAt      string        `json:"createdAt"`
	TriagedAt      string        `json:"triagedAt,omitempty"`
	Origin         *Origin       `json:"origin,omitempty"` // API key that created / last changed it
}

// Clone copies a task with slices of its own, so changing the copy leaves t as it is.
func (t *Thought) Clone() *Thought {
	out := *t
	out.Tags = slices.Clone(t.Tags)
	out.Subtasks = slices.Clone(t.Subtasks)
	out.Assignees = slices.Clone(t.Assignees)
	out.Reminders = slices.Clone(t.Reminders)
	if t.Origin != nil {
		o := *t.Origin
		out.Origin = &o
	}
	return &out
}

// Origin: which API key created an entry and which one changed it last, over which access ("api" for
// REST, "mcp"). Key names are resolved when reading; it stays when the user edits the entry.
type Origin struct {
	CreatedVia string `json:"createdVia,omitempty"`
	CreatedKey string `json:"createdKey,omitempty"`
	ChangedVia string `json:"changedVia,omitempty"`
	ChangedKey string `json:"changedKey,omitempty"`
	ChangedAt  string `json:"changedAt,omitempty"`
	// The key was deleted since (its name is gone)
	CreatedKeyDeleted bool `json:"createdKeyDeleted,omitempty"`
	ChangedKeyDeleted bool `json:"changedKeyDeleted,omitempty"`
}

type ThoughtReorderItem struct {
	ID           string  `json:"id"`
	SortOrder    int     `json:"sortOrder"`
	KanbanStatus *string `json:"kanbanStatus,omitempty"`
}

// TaskOrder is a task's place after a move, as stored: what the reorder endpoint answers and sends with
// TASK_REORDERED, so clients can set the order without loading the tasks again.
type TaskOrder struct {
	ID           string `json:"id"`
	SortOrder    int    `json:"sortOrder"`
	KanbanStatus string `json:"kanbanStatus"`
	IsCompleted  bool   `json:"isCompleted"`
}

type ListItemReorderItem struct {
	ID        string  `json:"id"`
	SortOrder int     `json:"sortOrder"`
	Category  *string `json:"category,omitempty"`
	Content   *string `json:"content,omitempty"`
}

type TaskListShare struct {
	ID         string `json:"id"`
	TaskListID string `json:"taskListId"`
	TargetType string `json:"targetType"` // team | user
	TargetID   string `json:"targetId"`
	TargetName string `json:"targetName,omitempty"`
	Email      string `json:"-"` // others' addresses are not shown (only names), see sharing-and-permissions.md
	AvatarURL  string `json:"avatarUrl,omitempty"`
	Permission string `json:"permission"` // editor | viewer
	CreatedAt  string `json:"createdAt"`
}

type TaskListMember struct {
	UserID      string `json:"userId"`
	DisplayName string `json:"displayName"`
	Email       string `json:"-"` // others' addresses are not shown (only names), see sharing-and-permissions.md
	AvatarURL   string `json:"avatarUrl,omitempty"`
	Role        string `json:"role"` // owner | member
}

type KanbanColumn struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Color  string `json:"color,omitempty"`
	IsDone bool   `json:"isDone,omitempty"`
}

type TaskList struct {
	ID         string `json:"id"`
	UserID     string `json:"userId"`
	SpaceID    string `json:"spaceId,omitempty"`
	SpaceName  string `json:"spaceName,omitempty"`
	OwnerName  string `json:"ownerName,omitempty"`
	IsOwner    bool   `json:"isOwner"`
	Permission string `json:"permission,omitempty"` // owner | editor | viewer
	// IsMuted: the requesting person muted this shared list (no list-wide notifications from it)
	IsMuted    bool             `json:"isMuted,omitempty"`
	Members    []TaskListMember `json:"members,omitempty"`
	Shares     []TaskListShare  `json:"shares,omitempty"`
	Columns    []KanbanColumn   `json:"columns,omitempty"`
	Title      string           `json:"title"`
	Icon       string           `json:"icon"`
	Color      string           `json:"color"`
	TasksCount int              `json:"tasksCount,omitempty"`
	CreatedAt  string           `json:"createdAt"`
	UpdatedAt  string           `json:"updatedAt"`
}

// Organization is defined by server admins; each user belongs to at most one.
// OrganizationRef names an organization (what members may know about their own ones).
type OrganizationRef struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type Organization struct {
	ID          string `json:"id"`
	Name        string `json:"name"`
	MemberCount int    `json:"memberCount"`
	CreatedAt   string `json:"createdAt"`
}

type Team struct {
	ID          string       `json:"id"`
	OrgID       string       `json:"orgId,omitempty"`
	Name        string       `json:"name"`
	Description string       `json:"description"`
	Members     []TeamMember `json:"members"`
	CreatedAt   string       `json:"createdAt"`
}

type TeamMember struct {
	TeamID      string `json:"teamId"`
	UserID      string `json:"userId"`
	DisplayName string `json:"displayName"`
	Email       string `json:"-"` // others' addresses are not shown (only names), see sharing-and-permissions.md
	AvatarURL   string `json:"avatarUrl,omitempty"`
	Role        string `json:"role"` // TeamRoleAdmin | TeamRoleMember
	JoinedAt    string `json:"joinedAt"`
}

type SystemSettings struct {
	SharingMode string `json:"sharingMode"` // private | organizations | open
	// AllowRegistration mirrors RegistrationMode == "open" (older clients and the setup wizard)
	AllowRegistration bool `json:"allowRegistration"`
	// Who may register without an invite: closed | approval | domain | domain+approval | open
	RegistrationMode string `json:"registrationMode"`
	// E-mail domains for the domain modes, comma separated ("firma.de, familie.de")
	RegistrationDomains string `json:"registrationDomains"`
	// Set by REGISTRATION_MODE / REGISTRATION_DOMAINS (or ALLOW_REGISTRATION=true): not editable here
	RegistrationConfiguredViaEnv bool `json:"registrationConfiguredViaEnv,omitempty"`
	// Self-registrations confirm their e-mail address by link first (needs SMTP and BASE_URL)
	RegistrationVerifyEmail bool `json:"registrationVerifyEmail"`
	// Set by REGISTRATION_VERIFY_EMAIL: not editable here
	RegistrationVerifyViaEnv bool `json:"registrationVerifyConfiguredViaEnv,omitempty"`
	// Mails with links to unknown people can be sent (SMTP and BASE_URL configured)
	EmailLinksAvailable bool   `json:"emailLinksAvailable,omitempty"`
	InstanceName        string `json:"instanceName"`
	SMTPHost            string `json:"smtpHost"`
	SMTPPort            string `json:"smtpPort"`
	SMTPUser            string `json:"smtpUser"`
	// SMTPPass is never sent to the browser (FLAW-34): reads leave it empty and set SMTPPassSet;
	// writing it empty keeps the stored password
	SMTPPass    string `json:"smtpPass"`
	SMTPPassSet bool   `json:"smtpPassSet,omitempty"`
	// SMTPPassUnreadable: a password is stored (encrypted with SECRETS_KEY) but does not decrypt, the
	// key changed; no mail goes out until an admin enters it again. Read only.
	SMTPPassUnreadable bool `json:"smtpPassUnreadable,omitempty"`
	// SMTPPassViaEnv: the password comes from SMTP_PASS (host and user are those of the environment); it
	// is not stored and takes precedence over one entered here. Read only.
	SMTPPassViaEnv bool `json:"smtpPassViaEnv,omitempty"`
	// SMTPPassEnvHost and SMTPPassEnvUser: the mail server and user SMTP_PASS belongs to (set only with
	// SMTP_PASS), so the form locks the password field while it names them and frees it for another server
	// before saving. Read only.
	SMTPPassEnvHost string `json:"smtpPassEnvHost,omitempty"`
	SMTPPassEnvUser string `json:"smtpPassEnvUser,omitempty"`
	SMTPFrom        string `json:"smtpFrom"`
	// SMTPFromName is shown as sender when SMTPFrom is a bare address (empty = "MindSift")
	SMTPFromName   string `json:"smtpFromName"`
	SMTPTLS        bool   `json:"smtpTls"`
	SMTPSkipVerify bool   `json:"smtpSkipVerify"` // accept self-signed certificates
	// AllowPrivateWebhooks lets alarm webhooks reach LAN addresses (and plain http); localhost and cloud
	// metadata stay blocked
	AllowPrivateWebhooks bool `json:"allowPrivateWebhooks"`
	// ViaEnv (read only) for the switches the environment can fix: ALLOW_PRIVATE_WEBHOOKS,
	// PUSH_KNOWN_SERVICES_ONLY, LINK_PREVIEWS, BACKUP_ENABLED / BACKUP_TIME / BACKUP_RETENTION_DAYS;
	// SMTPDisabledViaEnv: SMTP_DISABLED=true, no mail goes out
	AllowPrivateWebhooksViaEnv  bool `json:"allowPrivateWebhooksConfiguredViaEnv,omitempty"`
	PushKnownServicesOnlyViaEnv bool `json:"pushKnownServicesOnlyConfiguredViaEnv,omitempty"`
	LinkPreviewsViaEnv          bool `json:"linkPreviewsConfiguredViaEnv,omitempty"`
	BackupEnabledViaEnv         bool `json:"backupEnabledConfiguredViaEnv,omitempty"`
	BackupTimeViaEnv            bool `json:"backupTimeConfiguredViaEnv,omitempty"`
	BackupRetentionDaysViaEnv   bool `json:"backupRetentionDaysConfiguredViaEnv,omitempty"`
	SMTPDisabledViaEnv          bool `json:"smtpDisabledViaEnv,omitempty"`
	// BackupSecretsKeyExcluded (read only): complete backups carry no secrets.key (BACKUP_EXCLUDE_SECRETS_KEY
	// or SECRETS_KEY); the admin keeps the key separately
	BackupSecretsKeyExcluded bool `json:"backupSecretsKeyExcluded,omitempty"`
	// PushKnownServicesOnly: web push only to the push services of the big browsers (Google, Mozilla,
	// Apple, Microsoft) instead of any https address a browser names. Off by default.
	PushKnownServicesOnly *bool `json:"pushKnownServicesOnly,omitempty"`
	// MFARequired: who must sign in with a second factor: "" (nobody, the default), "admins" or "all".
	// nil in an update leaves it unchanged.
	MFARequired          *string `json:"mfaRequired,omitempty"`
	SMTPConfiguredViaEnv bool    `json:"smtpConfiguredViaEnv,omitempty"`
	// OIDC: the sign-in through an OpenID Connect provider as the environment sets it (OIDC_*); shown only
	OIDC *OIDCStatus `json:"oidc,omitempty"`
	// Automatic backups: on/off, daily time (HH:MM, server time zone) and how many days to keep them
	BackupEnabled       bool   `json:"backupEnabled"`
	BackupTime          string `json:"backupTime"`
	BackupRetentionDays int    `json:"backupRetentionDays"`
	// RetentionAllowNever: people may keep finished and deleted things for good ("nie"); nil in an
	// update leaves it unchanged. RetentionNeverViaEnv: fixed by RETENTION_ALLOW_NEVER, not editable.
	RetentionAllowNever  *bool `json:"retentionAllowNever,omitempty"`
	RetentionNeverViaEnv bool  `json:"retentionNeverViaEnv,omitempty"`
	// MCPEnabled: AI agents may connect over MCP (and claude.ai / ChatGPT over OAuth); nil in an update
	// leaves it unchanged. MCPViaEnv: fixed by MCP_ENABLED, not editable.
	MCPEnabled *bool `json:"mcpEnabled,omitempty"`
	MCPViaEnv  bool  `json:"mcpConfiguredViaEnv,omitempty"`
	// PeopleSearch: names are suggested while typing when sharing; off, people are added by their exact
	// e-mail address or username. nil in an update leaves it unchanged; ViaEnv: fixed by PEOPLE_SEARCH.
	PeopleSearch       *bool `json:"peopleSearch,omitempty"`
	PeopleSearchViaEnv bool  `json:"peopleSearchConfiguredViaEnv,omitempty"`
	// PublicLinks: owners may share a note by a public link (read only, always expiring); nil in an
	// update leaves it unchanged; ViaEnv: fixed by PUBLIC_LINKS. Always off in demo mode.
	PublicLinks       *bool `json:"publicLinks,omitempty"`
	PublicLinksViaEnv bool  `json:"publicLinksConfiguredViaEnv,omitempty"`
	// PublicLinkMaxDays: the longest a public link may live (1–14 days); 0 in an update leaves it
	// unchanged; ViaEnv: fixed by PUBLIC_LINKS_MAX_DAYS.
	PublicLinkMaxDays       int  `json:"publicLinkMaxDays,omitempty"`
	PublicLinkMaxDaysViaEnv bool `json:"publicLinkMaxDaysConfiguredViaEnv,omitempty"`
	// CalendarFeeds: people may subscribe to their open tasks in a calendar app (read-only iCalendar feed
	// behind a secret address; default on). nil in an update leaves it unchanged; ViaEnv: fixed by
	// CALENDAR_FEEDS.
	CalendarFeeds       *bool `json:"calendarFeeds,omitempty"`
	CalendarFeedsViaEnv bool  `json:"calendarFeedsConfiguredViaEnv,omitempty"`
	// LinkPreviews: the server fetches previews of web addresses in notes (default on); off, it fetches
	// nothing and the app shows no preview cards. nil in an update leaves it unchanged. Off in demo mode.
	LinkPreviews *bool `json:"linkPreviews,omitempty"`
	// ImageQuality: how strongly the app compresses pictures before uploading them (always at most
	// 2048 px): "high" (default), "medium", "low" or "off" (uploaded as it is). Empty in an update leaves
	// it unchanged; ViaEnv: fixed by MEDIA_IMAGE_QUALITY.
	ImageQuality       string `json:"imageQuality,omitempty"`
	ImageQualityViaEnv bool   `json:"imageQualityConfiguredViaEnv,omitempty"`
	// AudioCompression: "recordings" (default: recordings in the app use AudioBitrate) or "off" (the
	// browser's own bitrate). Uploaded audio files are stored as sent either way. Empty in an update
	// leaves it unchanged; ViaEnv: fixed by MEDIA_AUDIO_COMPRESSION.
	AudioCompression       string `json:"audioCompression,omitempty"`
	AudioCompressionViaEnv bool   `json:"audioCompressionConfiguredViaEnv,omitempty"`
	// AudioBitrate: bitrate of recordings in kbit/s (8–320, default 32); 0 in an update leaves it
	// unchanged; ViaEnv: fixed by MEDIA_AUDIO_BITRATE.
	AudioBitrate       int  `json:"audioBitrate,omitempty"`
	AudioBitrateViaEnv bool `json:"audioBitrateConfiguredViaEnv,omitempty"`
	// AudioUploads: people may upload audio files from their device (default on); off, only recordings
	// made in the app. nil in an update leaves it unchanged; ViaEnv: fixed by MEDIA_AUDIO_UPLOADS.
	AudioUploads       *bool `json:"audioUploads,omitempty"`
	AudioUploadsViaEnv bool  `json:"audioUploadsConfiguredViaEnv,omitempty"`
	// AudioLimitMB: the largest audio file in a note, recorded or uploaded (1–2000, default 7 MB; the
	// demo's limit when lower); 0 in an update leaves it unchanged; ViaEnv: fixed by MEDIA_MAX_AUDIO_MB.
	AudioLimitMB       int  `json:"audioLimitMB,omitempty"`
	AudioLimitMBViaEnv bool `json:"audioLimitMBConfiguredViaEnv,omitempty"`
	// Files: any file (logs, archives, documents) may be attached to notes as a download (default on;
	// off: no new attachments, the existing ones stay). nil in an update leaves it unchanged; ViaEnv:
	// fixed by MEDIA_FILES.
	Files       *bool `json:"files,omitempty"`
	FilesViaEnv bool  `json:"filesConfiguredViaEnv,omitempty"`
	// FileLimitMB: the largest attached file (1–10000, default 25; the demo's limit when lower); 0 in an
	// update leaves it unchanged; ViaEnv: fixed by MEDIA_MAX_FILE_MB.
	FileLimitMB       int  `json:"fileLimitMB,omitempty"`
	FileLimitMBViaEnv bool `json:"fileLimitMBConfiguredViaEnv,omitempty"`
	// Images: new images may go into notes (default on; off: no uploads, copies or MCP images, the
	// existing ones stay). ExternalImages: images may be copied from other addresses (default on). nil
	// in an update leaves each unchanged; ViaEnv: fixed by MEDIA_IMAGES / MEDIA_EXTERNAL_IMAGES.
	Images               *bool `json:"images,omitempty"`
	ImagesViaEnv         bool  `json:"imagesConfiguredViaEnv,omitempty"`
	ExternalImages       *bool `json:"externalImages,omitempty"`
	ExternalImagesViaEnv bool  `json:"externalImagesConfiguredViaEnv,omitempty"`
	// ImageLimitMB: the largest image (1–1000, default 15; the demo's limit when lower); 0 in an update
	// leaves it unchanged; ViaEnv: fixed by MEDIA_MAX_IMAGE_MB.
	ImageLimitMB       int  `json:"imageLimitMB,omitempty"`
	ImageLimitMBViaEnv bool `json:"imageLimitMBConfiguredViaEnv,omitempty"`
	// MediaQuotaMB: media storage per person in MB, 0 = unlimited (default). nil in an update leaves it
	// unchanged; ViaEnv: fixed by MEDIA_QUOTA_MB.
	MediaQuotaMB       *int `json:"mediaQuotaMB,omitempty"`
	MediaQuotaMBViaEnv bool `json:"mediaQuotaMBConfiguredViaEnv,omitempty"`
	// Speech: voice input (mode, Whisper server, model, limits); nil in an update leaves it unchanged
	Speech *SpeechSettings `json:"speech,omitempty"`
	// Legal: imprint, privacy notice and the footer's own link; nil in an update leaves them unchanged
	Legal *LegalSettings `json:"legal,omitempty"`
	// DefaultLanguage: language for people without their own choice whose browser language MindSift does
	// not speak, and for the demo; empty in an update leaves it unchanged
	DefaultLanguage string `json:"defaultLanguage,omitempty"`
	// TimeZone: the server's time zone as an IANA name ("Europe/Berlin"); "" = not set (TZ, else UTC).
	// nil in an update leaves it unchanged. ServerTime: the zone in effect right now (read only).
	TimeZone   *string     `json:"timeZone,omitempty"`
	ServerTime *ServerTime `json:"serverTime,omitempty"`
}

// LegalSettings: imprint and privacy notice (a link and/or Markdown text each) and a link of one's own in
// the footer, shown even before login. ConfiguredViaEnv names the fields the environment fixes
// (LEGAL_*: imprintUrl, imprintContent, privacyUrl, privacyContent, customLink); read only.
type LegalSettings struct {
	ImprintURL       string   `json:"imprintUrl"`
	ImprintContent   string   `json:"imprintContent"`
	PrivacyURL       string   `json:"privacyUrl"`
	PrivacyContent   string   `json:"privacyContent"`
	CustomLinkLabel  string   `json:"customLinkLabel"`
	CustomLinkURL    string   `json:"customLinkUrl"`
	ConfiguredViaEnv []string `json:"configuredViaEnv,omitempty"`
}

// SpeechSettings: voice input as the administration sets it. Mode: "server" (own Whisper server),
// "browser" (the browser's recognition) or "off"; "" = server when an address is known, else browser.
// AllowBrowser: in server mode people may pick the browser's recognition instead. APIKey is never
// sent to the browser (APIKeySet says whether one is stored, APIKeyUnreadable that it no longer
// decrypts); empty in an update keeps it, ClearAPIKey removes it. Numbers 0 = the default.
// ConfiguredViaEnv names the fields STT_* fixes (mode, allowBrowser, url, apiKey, model, maxSeconds,
// maxUploadMb, maxParallel, perUserPerHour, timeoutSeconds, vadFilter, chunked, chunkSeconds); read only.
// Chunked: the app sends recordings in pieces while speaking (nil = on), ChunkSeconds the longest piece.
type SpeechSettings struct {
	Mode             string   `json:"mode"`
	AllowBrowser     *bool    `json:"allowBrowser,omitempty"`
	URL              string   `json:"url"`
	APIKey           string   `json:"apiKey,omitempty"`
	APIKeySet        bool     `json:"apiKeySet,omitempty"`
	APIKeyUnreadable bool     `json:"apiKeyUnreadable,omitempty"`
	ClearAPIKey      bool     `json:"clearApiKey,omitempty"`
	Model            string   `json:"model"`
	MaxSeconds       int      `json:"maxSeconds,omitempty"`
	MaxUploadMB      int      `json:"maxUploadMb,omitempty"`
	MaxParallel      int      `json:"maxParallel,omitempty"`
	PerUserPerHour   int      `json:"perUserPerHour,omitempty"`
	TimeoutSeconds   int      `json:"timeoutSeconds,omitempty"`
	VADFilter        *bool    `json:"vadFilter,omitempty"`
	Chunked          *bool    `json:"chunked,omitempty"`
	ChunkSeconds     int      `json:"chunkSeconds,omitempty"`
	ConfiguredViaEnv []string `json:"configuredViaEnv,omitempty"`
}

// ServerTime is the time zone the server works in and its time now, for the administration.
type ServerTime struct {
	Zone   string `json:"zone"`   // IANA name in effect
	Source string `json:"source"` // setting | env (TZ) | default (UTC)
	Now    string `json:"now"`    // RFC 3339 with the zone's offset
	// Fallback: the zone without the setting (TZ, else UTC)
	Fallback string `json:"fallback"`
}

// UnmarshalJSON accepts smtpPort as text or number: older clients sent a number, which made the whole
// settings request fail with "Invalid JSON".
func (s *SystemSettings) UnmarshalJSON(data []byte) error {
	type plain SystemSettings
	aux := struct {
		*plain
		SMTPPort json.RawMessage `json:"smtpPort"`
	}{plain: (*plain)(s)}
	if err := json.Unmarshal(data, &aux); err != nil {
		return err
	}
	port := strings.TrimSpace(string(aux.SMTPPort))
	switch {
	case port == "" || port == "null":
	case strings.HasPrefix(port, `"`):
		var str string
		if err := json.Unmarshal(aux.SMTPPort, &str); err != nil {
			return err
		}
		s.SMTPPort = strings.TrimSpace(str)
	default:
		var n json.Number
		if err := json.Unmarshal(aux.SMTPPort, &n); err != nil {
			return err
		}
		s.SMTPPort = n.String()
	}
	return nil
}

type DocumentBlock struct {
	ID         string  `json:"id"`
	DocumentID string  `json:"documentId,omitempty"`
	Type       string  `json:"type"` // h1 | h2 | h3 | paragraph | todo | bullet | code | callout | warning | error | divider | table | progress
	Content    string  `json:"content"`
	Checked    bool    `json:"checked,omitempty"`
	Lang       string  `json:"lang,omitempty"`
	Lines      string  `json:"lines,omitempty"`  // marked lines of a code block or file preview ("3-5,12")
	Height     int     `json:"height,omitempty"` // height of a code block or file preview in CSS px, 0 = automatic
	Level      int     `json:"level"`
	Position   float64 `json:"position"`
	Collapsed  bool    `json:"collapsed,omitempty"`
	TaskID     string  `json:"taskId,omitempty"`
	SubtaskOf  string  `json:"subtaskOf,omitempty"` // checkbox tied to a subtask of this task
}

func CompileBlocksToMarkdown(blocks []DocumentBlock) string {
	var sb strings.Builder
	for _, b := range blocks {
		lvl := b.Level
		if lvl < 0 {
			lvl = 0
		}
		indent := strings.Repeat("  ", lvl)
		switch b.Type {
		case "h1":
			sb.WriteString(indent + "- # " + b.Content + "\n")
		case "h2":
			sb.WriteString(indent + "- ## " + b.Content + "\n")
		case "h3":
			sb.WriteString(indent + "- ### " + b.Content + "\n")
		case "todo":
			mark := "[ ]"
			if b.Checked {
				mark = "[x]"
			}
			sb.WriteString(indent + "- " + mark + " " + b.Content + "\n")
		case "code":
			sb.WriteString(indent + "- ```" + b.Lang + "\n" + b.Content + "\n" + indent + "  ```\n")
		case "table":
			sb.WriteString(indent + "- " + strings.ReplaceAll(b.Content, "\n", "\n"+indent+"  ") + "\n")
		case "divider":
			sb.WriteString(indent + "- ---\n")
		case drawing.BlockType:
			sb.WriteString(indent + "- " + drawing.Describe(b.Content) + "\n")
		case "numbered":
			sb.WriteString(indent + "1. " + b.Content + "\n")
		default:
			sb.WriteString(indent + "- " + b.Content + "\n")
		}
	}
	return sb.String()
}

type DocShare struct {
	ID          string `json:"id"`
	DocID       string `json:"docId"`
	TargetType  string `json:"targetType,omitempty"` // user | team
	TargetID    string `json:"targetId,omitempty"`
	TargetName  string `json:"targetName,omitempty"`
	UserID      string `json:"userId,omitempty"`
	UserEmail   string `json:"-"` // not shown to others, see sharing-and-permissions.md
	DisplayName string `json:"displayName,omitempty"`
	Permission  string `json:"permission"` // read | write
	CreatedBy   string `json:"createdBy"`
	CreatedAt   string `json:"createdAt"`
}

type Document struct {
	ID            string          `json:"id"`
	UserID        string          `json:"userId"`
	SpaceID       string          `json:"spaceId,omitempty"`
	Title         string          `json:"title"`
	Icon          string          `json:"icon"`
	Content       string          `json:"content"`
	MarkdownCache string          `json:"markdownCache,omitempty"`
	Blocks        []DocumentBlock `json:"blocks"`
	Tags          []string        `json:"tags"`
	FolderID      string          `json:"folderId,omitempty"`
	FolderPath    string          `json:"folderPath,omitempty"`
	IsPinned      bool            `json:"isPinned"`
	// IsTemplate: the person marked the note as one of their templates (doc_templates, per person)
	IsTemplate bool   `json:"isTemplate"`
	IsArchived bool   `json:"isArchived"`
	CreatedAt  string `json:"createdAt"`
	UpdatedAt  string `json:"updatedAt"`

	// Collaboration & Permissions
	Permission string     `json:"permission"` // owner | write | read
	IsOwner    bool       `json:"isOwner"`
	OwnerName  string     `json:"ownerName,omitempty"`
	SharedWith []DocShare `json:"sharedWith,omitempty"`
	// HasPublicLink: the note has a valid public link (only set for its owner)
	HasPublicLink    bool   `json:"hasPublicLink,omitempty"`
	SharedFolderID   string `json:"sharedFolderId,omitempty"`
	SubFolderPath    string `json:"subFolderPath,omitempty"`
	IsSharedFolder   bool   `json:"isSharedFolder,omitempty"`
	FolderPermission string `json:"folderPermission,omitempty"`

	// Only in the note list (GetDocumentList), which carries no bullets: what the folder tree, the hashtag
	// list and the to-do counts need of them. OpenTodos: open to-dos with text; TagCounts: per hashtag the
	// live bullets carrying it; TagOpenTodos: per hashtag the open to-dos among those bullets.
	OpenTodos    int            `json:"openTodos,omitempty"`
	TagCounts    map[string]int `json:"tagCounts,omitempty"`
	TagOpenTodos map[string]int `json:"tagOpenTodos,omitempty"`
}

// NoteTodo: a to-do bullet with text, for the to-do collection over all notes (GET /documents/todos).
type NoteTodo struct {
	DocID   string `json:"docId"`
	BlockID string `json:"blockId"`
	Content string `json:"content"`
	Checked bool   `json:"checked"`
}

type TagSummary struct {
	Tag   string `json:"tag"`
	Count int    `json:"count"`
	// The visible notes carrying the hashtag (sorted; empty for a hashtag that only has a tag page)
	DocIDs []string `json:"docIds"`
}

type MatchedTagBlock struct {
	RootBlock DocumentBlock   `json:"rootBlock"`
	Children  []DocumentBlock `json:"children"`
}

type TagDocumentGroup struct {
	DocID         string            `json:"docId"`
	Title         string            `json:"title"`
	Icon          string            `json:"icon"`
	FolderPath    string            `json:"folderPath"`
	UpdatedAt     string            `json:"updatedAt"`
	IsOwner       bool              `json:"isOwner"`
	Permission    string            `json:"permission"`
	OwnerName     string            `json:"ownerName,omitempty"`
	MatchedBlocks []MatchedTagBlock `json:"matchedBlocks"`
}

type TagDetails struct {
	Tag           string             `json:"tag"`
	NoteContent   string             `json:"noteContent"`
	NoteUpdatedAt string             `json:"noteUpdatedAt,omitempty"`
	Documents     []TagDocumentGroup `json:"documents"`
	TotalMatches  int                `json:"totalMatches"`
}

type ListShare struct {
	ID         string `json:"id"`
	ListID     string `json:"listId"`
	TargetType string `json:"targetType"` // team | user
	TargetID   string `json:"targetId"`
	TargetName string `json:"targetName,omitempty"`
	Email      string `json:"-"`    // others' addresses are not shown (only names), see sharing-and-permissions.md
	Role       string `json:"role"` // editor | viewer
	CreatedBy  string `json:"createdBy"`
	CreatedAt  string `json:"createdAt"`
}

type ListItem struct {
	ID              string  `json:"id"`
	ListID          string  `json:"listId"`
	Content         string  `json:"content"`
	Category        string  `json:"category,omitempty"`
	Quantity        string  `json:"quantity,omitempty"`
	IsCompleted     bool    `json:"isCompleted"`
	CompletedBy     string  `json:"completedBy,omitempty"`
	CompletedByName string  `json:"completedByName,omitempty"`
	CreatedBy       string  `json:"createdBy,omitempty"`
	CreatedByName   string  `json:"createdByName,omitempty"`
	SortOrder       int     `json:"sortOrder"`
	CreatedAt       string  `json:"createdAt"`
	CompletedAt     string  `json:"completedAt,omitempty"`
	Origin          *Origin `json:"origin,omitempty"` // API key that created / last changed it
}

type SharedList struct {
	ID        string           `json:"id"`
	UserID    string           `json:"userId"`
	OwnerName string           `json:"ownerName,omitempty"`
	IsOwner   bool             `json:"isOwner"`
	Role      string           `json:"role,omitempty"` // editor | viewer
	Title     string           `json:"title"`
	Icon      string           `json:"icon"`
	ListType  string           `json:"listType"` // shopping | checklist | vacation
	Items     []ListItem       `json:"items"`
	Shares    []ListShare      `json:"shares,omitempty"`
	Members   []TaskListMember `json:"members,omitempty"` // owner + everyone the list is shared with
	UpdatedAt string           `json:"updatedAt"`
	CreatedAt string           `json:"createdAt"`
}

// UserTheme is a custom CSS theme of one user.
type UserTheme struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	CSS       string `json:"css"`
	CreatedAt string `json:"createdAt"`
	UpdatedAt string `json:"updatedAt"`
}

type APIKey struct {
	ID         string `json:"id"`
	UserID     string `json:"userId"`
	Name       string `json:"name"`
	KeyPrefix  string `json:"keyPrefix"`
	KeyHash    string `json:"-"`
	RawKey     string `json:"rawKey,omitempty"` // Only returned once on creation
	Scopes     string `json:"scopes"`
	LastUsedAt string `json:"lastUsedAt,omitempty"`
	CreatedAt  string `json:"createdAt"`
	// Kind: "key" (secret shown once) or "oauth" (a connection agreed to on the consent page)
	Kind string `json:"kind"`
}

type WSMessage struct {
	Event     string `json:"event"` // ITEM_CREATED | ITEM_UPDATED | ITEM_TOGGLED | ITEM_DELETED | LIST_CLEARED | USER_PRESENCE
	ListID    string `json:"list_id"`
	Payload   any    `json:"payload"`
	Timestamp string `json:"timestamp"`
}

type DashboardStats struct {
	InboxCount         int `json:"inboxCount"`
	TasksOpenCount     int `json:"tasksOpenCount"`
	TasksDoneCount     int `json:"tasksDoneCount"`
	DocsCount          int `json:"docsCount"`
	DocsTodosOpenCount int `json:"docsTodosOpenCount"`
	ListsCount         int `json:"listsCount"`
	ListItemsOpenCount int `json:"listItemsOpenCount"` // unchecked items in all lists the user sees
	DiscardedCount     int `json:"discardedCount"`
}

type FullExport struct {
	ExportedAt string       `json:"exportedAt"`
	Version    string       `json:"version"`
	User       User         `json:"user"`
	Thoughts   []Thought    `json:"thoughts"`
	Documents  []Document   `json:"documents"`
	Lists      []SharedList `json:"lists"`
	TaskLists  []TaskList   `json:"taskLists,omitempty"`
	Themes     []UserTheme  `json:"themes,omitempty"`
}

type SharedFolder struct {
	ID         string        `json:"id"`
	OwnerID    string        `json:"ownerId"`
	OwnerName  string        `json:"ownerName,omitempty"`
	Name       string        `json:"name"`
	MountPath  string        `json:"mountPath"`
	IsOwner    bool          `json:"isOwner"`
	Permission string        `json:"permission"` // owner | write | read
	Shares     []FolderShare `json:"shares,omitempty"`
	CreatedAt  string        `json:"createdAt"`
	UpdatedAt  string        `json:"updatedAt"`
}

type FolderShare struct {
	ID         string `json:"id"`
	FolderID   string `json:"folderId"`
	TargetType string `json:"targetType"` // team | user
	TargetID   string `json:"targetId"`
	TargetName string `json:"targetName,omitempty"`
	Email      string `json:"-"` // others' addresses are not shown (only names), see sharing-and-permissions.md
	AvatarURL  string `json:"avatarUrl,omitempty"`
	Permission string `json:"permission"` // read | write
	CreatedBy  string `json:"createdBy"`
	CreatedAt  string `json:"createdAt"`
}

// Retention: delays in days for completed tasks, the task, triage and notes trash and ticked-off list
// items; 0 = keep for good.
type Retention struct {
	DoneTasks   int `json:"doneTasks"`
	TaskTrash   int `json:"taskTrash"`
	TriageTrash int `json:"triageTrash"`
	NoteTrash   int `json:"noteTrash"`
	ListDone    int `json:"listDone"`
}

// OIDCStatus: what the administration sees of the sign-in through an OpenID Connect provider. Enabled is
// false while the variables are set but cannot be used (Reason: no_base_url, demo); Reachable and Error tell
// whether the provider answered its discovery the last time it was asked.
type OIDCStatus struct {
	Configured    bool   `json:"configured"`
	Enabled       bool   `json:"enabled"`
	Reason        string `json:"reason,omitempty"`
	Name          string `json:"name,omitempty"`
	Issuer        string `json:"issuer,omitempty"`
	ClientID      string `json:"clientId,omitempty"`
	RedirectURL   string `json:"redirectUrl,omitempty"`
	LogoutURL     string `json:"logoutUrl,omitempty"` // back-channel logout; empty while that is off
	Scopes        string `json:"scopes,omitempty"`
	AdminGroup    string `json:"adminGroup,omitempty"`
	AutoCreate    bool   `json:"autoCreate"`
	PasswordLogin bool   `json:"passwordLogin"`
	Reachable     *bool  `json:"reachable,omitempty"`
	Error         string `json:"error,omitempty"`
	LinkedUsers   int    `json:"linkedUsers"`
}
