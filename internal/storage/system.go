package storage

import (
	"log/slog"
	"strconv"
	"strings"

	"github.com/mindsift-app/mindsift/internal/clock"
	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/i18n"
)

// --- STATS, SEARCH & EXPORT ---

func (s *Store) GetDashboardStats(userID string) (*domain.DashboardStats, error) {
	st := &domain.DashboardStats{}
	logDBErr(s.db.QueryRow(`SELECT COUNT(*) FROM thoughts WHERE user_id = ? AND status = 'inbox'`, userID).Scan(&st.InboxCount))
	// Same tasks as GetTasks without a list ("Alle Aufgaben"): own ones plus those in shared task lists
	logDBErr(s.db.QueryRow(`SELECT COALESCE(SUM(is_completed = 0), 0), COALESCE(SUM(is_completed = 1), 0) FROM thoughts
		WHERE rowid IN (`+visibleTaskRowidsSQL+`) AND (status = 'kept' OR (status = 'converted' AND converted_type = 'task'))`,
		visibleTaskArgs(userID)...).Scan(&st.TasksOpenCount, &st.TasksDoneCount))
	logDBErr(s.db.QueryRow(`SELECT COUNT(*) FROM documents WHERE user_id = ? AND is_archived = 0`, userID).Scan(&st.DocsCount))
	logDBErr(s.db.QueryRow(`SELECT COUNT(*) FROM thoughts WHERE user_id = ? AND status = 'discarded'`, userID).Scan(&st.DiscardedCount))
	// Own lists and lists shared with the user directly or through a group
	visibleLists := `
		SELECT l.id
		FROM lists l
		LEFT JOIN list_shares ls ON ls.list_id = l.id AND (
		    (ls.target_type = 'user' AND ls.target_id = ?)
		    OR (ls.target_type = 'team' AND ls.target_id IN (SELECT team_id FROM team_members WHERE user_id = ?))
		)
		WHERE l.user_id = ? OR ls.id IS NOT NULL`
	logDBErr(s.db.QueryRow(`SELECT COUNT(DISTINCT id) FROM (`+visibleLists+`)`, userID, userID, userID).Scan(&st.ListsCount))
	logDBErr(s.db.QueryRow(`SELECT COUNT(*) FROM list_items WHERE is_completed = 0 AND list_id IN (`+visibleLists+`)`,
		userID, userID, userID).Scan(&st.ListItemsOpenCount))

	// Count open (uncompleted) To-Dos across accessible workspace documents (owned or shared)
	logDBErr(s.db.QueryRow(`
		SELECT COUNT(*) FROM blocks b JOIN documents d ON d.id = b.document_id
		WHERE (d.user_id = ? OR d.id IN (SELECT doc_id FROM doc_shares WHERE user_id = ?))
		  AND d.is_archived = 0 AND b.deleted = 0 AND b.type = 'todo' AND b.checked = 0`,
		userID, userID,
	).Scan(&st.DocsTodosOpenCount))

	return st, nil
}

func (s *Store) ExportUserData(userID string) (*domain.FullExport, error) {
	user, err := s.GetUserByID(userID)
	if err != nil {
		return nil, err
	}
	thoughts, _ := s.exportThoughts(userID)
	docs, _ := s.GetDocuments(userID)
	lists, _ := s.GetAllListsForUser(userID)
	taskLists, _ := s.GetTaskLists(userID)
	themes, _ := s.GetUserThemes(userID)

	return &domain.FullExport{
		ExportedAt: domain.NowISO(),
		Version:    "1.0.0",
		User:       *user,
		Thoughts:   thoughts,
		Documents:  docs,
		Lists:      lists,
		TaskLists:  taskLists,
		Themes:     themes,
	}, nil
}

// exportThoughts: every inbox entry and task of the user, without the limit of GetThoughts (which caps a
// page at 500 and took 200 here, so a backup lost every task beyond), plus the tasks other people added
// to the user's own task lists: the lists come along, and restoring them would otherwise lose those tasks.
func (s *Store) exportThoughts(userID string) ([]domain.Thought, error) {
	rows, err := s.db.Query(
		`SELECT id, user_id, content, tags, priority, source, status, is_completed, converted_type, converted_ref_id, due_date, task_list_id, kanban_status, notes, alarm_sent, created_at, triaged_at, subtasks, sort_order, recurrence, reminders, `+originColumns("")+`
		 FROM thoughts WHERE user_id = ? OR (task_list_id != '' AND task_list_id IN (SELECT id FROM task_lists WHERE user_id = ?))
		 ORDER BY sort_order ASC, created_at DESC`,
		userID, userID,
	)
	if err != nil {
		return nil, err
	}
	result := make([]domain.Thought, 0)
	for rows.Next() {
		t, err := scanThought(rows)
		if !dbFailed(err) {
			result = append(result, *t)
		}
	}
	err = rows.Err()
	_ = rows.Close()
	if err != nil {
		return nil, err
	}
	return result, nil
}

// --- SYSTEM SETTINGS ---

// SeedSMTPDefaultsFromEnv copies the mail server from the environment (SMTP_*) into the admin settings
// on the first start, so the administration shows it and can change it. The password is not copied: it
// stays in SMTP_PASS only, and the server takes it from there while host and user are those of the
// environment (Server.envSMTPPass). A copy older versions stored for that host and user is removed again.
func (s *Store) SeedSMTPDefaultsFromEnv(host, port, user, pass, from, fromName string, tls, skipVerify bool) {
	cur, err := s.GetSystemSettings()
	if err != nil || cur == nil {
		return
	}
	host, user = strings.TrimSpace(host), strings.TrimSpace(user)
	if host == "" {
		return
	}
	switch {
	case cur.SMTPHost == "":
		// Only populate DB from env if DB has no SMTP host configured yet and env provides one
		cur.SMTPHost = host
		if strings.TrimSpace(port) != "" {
			cur.SMTPPort = strings.TrimSpace(port)
		}
		cur.SMTPUser = user
		cur.SMTPPass = ""
		cur.SMTPFrom = strings.TrimSpace(from)
		cur.SMTPFromName = strings.TrimSpace(fromName)
		cur.SMTPTLS = tls
		cur.SMTPSkipVerify = skipVerify
	case pass != "" && cur.SMTPPass == pass && SMTPMatchesEnv(cur.SMTPHost, cur.SMTPUser, host, user):
		cur.SMTPPass = ""
	default:
		return
	}
	if err := s.UpdateSystemSettings(cur); err != nil {
		slog.Warn("Taking the mail settings from the environment failed", "error", err)
	}
}

// SMTPMatchesEnv: the stored mail server is the one SMTP_HOST and SMTP_USER name, so SMTP_PASS belongs to it.
func SMTPMatchesEnv(host, user, envHost, envUser string) bool {
	return strings.TrimSpace(envHost) != "" && strings.EqualFold(strings.TrimSpace(host), strings.TrimSpace(envHost)) &&
		strings.TrimSpace(user) == strings.TrimSpace(envUser)
}

// GetSystemSettings answers from memory after the first read: there is one process, and every change goes
// through UpdateSystemSettings (or the demo reset), which forgets the copy. Each caller gets a copy of its
// own and may change it. A failed read is not kept.
func (s *Store) GetSystemSettings() (*domain.SystemSettings, error) {
	s.settingsMu.Lock()
	if s.settingsCache != nil {
		out := cloneSystemSettings(s.settingsCache)
		s.settingsMu.Unlock()
		return out, nil
	}
	gen := s.settingsGen
	s.settingsMu.Unlock()

	settings, err := s.readSystemSettings()
	if err != nil {
		return settings, err
	}
	s.settingsMu.Lock()
	if gen == s.settingsGen {
		s.settingsCache = cloneSystemSettings(settings)
	}
	s.settingsMu.Unlock()
	return settings, nil
}

// forgetSystemSettings drops the copy in memory; the next GetSystemSettings reads the table again.
func (s *Store) forgetSystemSettings() {
	s.settingsMu.Lock()
	s.settingsCache = nil
	s.settingsGen++
	s.settingsMu.Unlock()
}

func cloneSystemSettings(in *domain.SystemSettings) *domain.SystemSettings {
	out := *in
	for _, p := range []**string{&out.MFARequired, &out.TimeZone} {
		if *p != nil {
			v := **p
			*p = &v
		}
	}
	if out.Speech != nil {
		v := *out.Speech
		v.ConfiguredViaEnv = append([]string(nil), v.ConfiguredViaEnv...)
		for _, p := range []**bool{&v.AllowBrowser, &v.VADFilter, &v.Chunked} {
			if *p != nil {
				b := **p
				*p = &b
			}
		}
		out.Speech = &v
	}
	if out.Legal != nil {
		v := *out.Legal
		v.ConfiguredViaEnv = append([]string(nil), v.ConfiguredViaEnv...)
		out.Legal = &v
	}
	if out.MediaQuotaMB != nil {
		v := *out.MediaQuotaMB
		out.MediaQuotaMB = &v
	}
	if out.ServerTime != nil {
		v := *out.ServerTime
		out.ServerTime = &v
	}
	for _, p := range []**bool{&out.PushKnownServicesOnly, &out.RetentionAllowNever, &out.MCPEnabled, &out.PeopleSearch, &out.PublicLinks, &out.LinkPreviews, &out.CalendarFeeds, &out.AudioUploads, &out.Images, &out.ExternalImages, &out.Files} {
		if *p != nil {
			v := **p
			*p = &v
		}
	}
	return &out
}

func (s *Store) readSystemSettings() (*domain.SystemSettings, error) {
	settings := &domain.SystemSettings{
		SharingMode:         SharingOrganizations,
		AllowRegistration:   false,
		InstanceName:        s.instanceNameDefault(),
		SMTPPort:            "587",
		SMTPTLS:             true,
		BackupTime:          DefaultBackupTime,
		BackupRetentionDays: DefaultBackupRetentionDays,
	}

	rows, err := s.db.Query(`SELECT key, value FROM system_settings`)
	if dbFailed(err) {
		return settings, err // with the defaults, for those who only read
	}
	defer rows.Close()

	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); !dbFailed(err) {
			switch k {
			case "sharing_mode":
				settings.SharingMode = v
			case "allow_registration":
				settings.AllowRegistration = (v == "true" || v == "1")
			case "registration_mode":
				settings.RegistrationMode = NormalizeRegistrationMode(v)
			case "registration_domains":
				settings.RegistrationDomains = v
			case "registration_verify_email":
				settings.RegistrationVerifyEmail = v == "true"
			case "instance_name":
				// "MindSift" is what every installation started with: INSTANCE_NAME takes its place until
				// the administration chooses a name of its own
				if v != "" && v != "MindSift" {
					settings.InstanceName = v
				}
			case "smtp_host":
				settings.SMTPHost = v
			case "smtp_port":
				if v != "" {
					settings.SMTPPort = v
				}
			case "smtp_user":
				settings.SMTPUser = v
			case "smtp_pass":
				pass, ok := s.readSMTPPass(v)
				settings.SMTPPass, settings.SMTPPassUnreadable = pass, !ok
			case "smtp_from":
				settings.SMTPFrom = v
			case "smtp_from_name":
				settings.SMTPFromName = v
			case "smtp_tls":
				settings.SMTPTLS = (v != "false" && v != "0")
			case "smtp_skip_verify":
				settings.SMTPSkipVerify = v == "true"
			case "allow_private_webhooks":
				settings.AllowPrivateWebhooks = v == "true"
			case "backup_enabled":
				settings.BackupEnabled = v == "true"
			case "backup_time":
				if ValidBackupTime(v) {
					settings.BackupTime = v
				}
			case "backup_retention_days":
				if n, err := strconv.Atoi(v); err == nil && ValidBackupRetentionDays(n) {
					settings.BackupRetentionDays = n
				}
			case "retention_allow_never":
				allow := v != "false"
				settings.RetentionAllowNever = &allow
			case "mcp_enabled":
				on := v != "false"
				settings.MCPEnabled = &on
			case "push_known_services_only":
				on := v == "true"
				settings.PushKnownServicesOnly = &on
			case "mfa_required":
				if ValidMFARequired(v) {
					settings.MFARequired = &v
				}
			case "people_search":
				on := v != "false"
				settings.PeopleSearch = &on
			case "public_links":
				on := v != "false"
				settings.PublicLinks = &on
			case "link_previews":
				on := v != "false"
				settings.LinkPreviews = &on
			case "calendar_feeds":
				on := v != "false"
				settings.CalendarFeeds = &on
			case "public_link_max_days":
				if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= MaxPublicLinkDays {
					settings.PublicLinkMaxDays = n
				}
			case "default_language":
				if i18n.Valid(v) {
					settings.DefaultLanguage = v
				}
			case "image_quality":
				if ValidImageQuality(v) {
					settings.ImageQuality = v
				}
			case "audio_compression":
				if ValidAudioCompression(v) {
					settings.AudioCompression = v
				}
			case "audio_bitrate":
				if n, err := strconv.Atoi(v); err == nil && ValidAudioBitrate(n) {
					settings.AudioBitrate = n
				}
			case "images":
				on := v != "false"
				settings.Images = &on
			case "external_images":
				on := v != "false"
				settings.ExternalImages = &on
			case "image_limit_mb":
				if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= MaxImageLimitMB {
					settings.ImageLimitMB = n
				}
			case "media_quota_mb":
				if n, err := strconv.Atoi(v); err == nil && n >= 0 && n <= MaxMediaQuotaMB {
					settings.MediaQuotaMB = &n
				}
			case "speech_mode", "speech_allow_browser", "speech_url", "speech_api_key", "speech_model", "speech_max_seconds",
				"speech_max_upload_mb", "speech_max_parallel", "speech_per_user_per_hour", "speech_timeout_seconds", "speech_vad_filter",
				"speech_chunked", "speech_chunk_seconds":
				if settings.Speech == nil {
					settings.Speech = &domain.SpeechSettings{}
				}
				s.readSpeechSetting(settings.Speech, k, v)
			case "legal_imprint_url", "legal_imprint_content", "legal_privacy_url", "legal_privacy_content", "legal_custom_link_label", "legal_custom_link_url":
				if settings.Legal == nil {
					settings.Legal = &domain.LegalSettings{}
				}
				*legalField(settings.Legal, k) = v
			case "audio_uploads":
				on := v != "false"
				settings.AudioUploads = &on
			case "audio_limit_mb":
				if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= MaxAudioLimitMB {
					settings.AudioLimitMB = n
				}
			case "files":
				on := v != "false"
				settings.Files = &on
			case "file_limit_mb":
				if n, err := strconv.Atoi(v); err == nil && n >= 1 && n <= MaxFileLimitMB {
					settings.FileLimitMB = n
				}
			case "time_zone":
				zone := v
				settings.TimeZone = &zone
			}
		}
	}
	if err := rows.Err(); dbFailed(err) {
		return settings, err
	}
	// Older installations only knew the open/closed switch
	if settings.RegistrationMode == "" {
		settings.RegistrationMode = RegistrationClosed
		if settings.AllowRegistration {
			settings.RegistrationMode = RegistrationOpen
		}
	}
	settings.AllowRegistration = settings.RegistrationMode == RegistrationOpen
	if settings.RetentionAllowNever == nil {
		allow := true
		settings.RetentionAllowNever = &allow
	}
	if settings.MCPEnabled == nil {
		on := true
		settings.MCPEnabled = &on
	}
	if settings.PeopleSearch == nil {
		on := true
		settings.PeopleSearch = &on
	}
	if settings.PushKnownServicesOnly == nil {
		off := false
		settings.PushKnownServicesOnly = &off
	}
	if settings.PublicLinks == nil {
		on := true
		settings.PublicLinks = &on
	}
	if settings.LinkPreviews == nil {
		on := true
		settings.LinkPreviews = &on
	}
	if settings.CalendarFeeds == nil {
		on := true
		settings.CalendarFeeds = &on
	}
	if settings.MFARequired == nil {
		nobody := MFARequiredNobody
		settings.MFARequired = &nobody
	}
	if settings.PublicLinkMaxDays == 0 {
		settings.PublicLinkMaxDays = MaxPublicLinkDays
	}
	if settings.ImageQuality == "" {
		settings.ImageQuality = ImageQualityHigh
	}
	if settings.AudioCompression == "" {
		settings.AudioCompression = AudioCompressionRecordings
	}
	if settings.AudioBitrate == 0 {
		settings.AudioBitrate = DefaultAudioBitrate
	}
	if settings.AudioUploads == nil {
		on := true
		settings.AudioUploads = &on
	}
	if settings.Legal == nil {
		settings.Legal = &domain.LegalSettings{}
	}
	if settings.Speech == nil {
		settings.Speech = &domain.SpeechSettings{}
	}
	if settings.Images == nil {
		on := true
		settings.Images = &on
	}
	if settings.ExternalImages == nil {
		on := true
		settings.ExternalImages = &on
	}
	if settings.ImageLimitMB == 0 {
		settings.ImageLimitMB = DefaultImageLimitMB
	}
	if settings.MediaQuotaMB == nil {
		unlimited := 0
		settings.MediaQuotaMB = &unlimited
	}
	if settings.AudioLimitMB == 0 {
		settings.AudioLimitMB = DefaultAudioLimitMB
	}
	if settings.Files == nil {
		on := true
		settings.Files = &on
	}
	if settings.FileLimitMB == 0 {
		settings.FileLimitMB = DefaultFileLimitMB
	}
	if settings.TimeZone == nil {
		notSet := ""
		settings.TimeZone = &notSet
	}
	return settings, nil
}

func (s *Store) UpdateSystemSettings(settings *domain.SystemSettings) error {
	defer s.forgetSystemSettings()
	// Clients that only send the old switch keep working
	settings.RegistrationMode = NormalizeRegistrationMode(settings.RegistrationMode)
	if settings.RegistrationMode == "" {
		settings.RegistrationMode = RegistrationClosed
		if settings.AllowRegistration {
			settings.RegistrationMode = RegistrationOpen
		}
	}
	settings.AllowRegistration = settings.RegistrationMode == RegistrationOpen
	settings.RegistrationDomains = strings.Join(ParseEmailDomains(settings.RegistrationDomains), ", ")
	regStr := "false"
	if settings.AllowRegistration {
		regStr = "true"
	}
	tlsStr := "false"
	if settings.SMTPTLS {
		tlsStr = "true"
	}
	skipVerifyStr := "false"
	if settings.SMTPSkipVerify {
		skipVerifyStr = "true"
	}
	privateHooksStr := "false"
	if settings.AllowPrivateWebhooks {
		privateHooksStr = "true"
	}
	if settings.SMTPPort == "" {
		settings.SMTPPort = "587"
	}
	settings.SharingMode = NormalizeSharingMode(settings.SharingMode)
	if settings.InstanceName == "" {
		settings.InstanceName = s.instanceNameDefault()
	}
	if !ValidBackupTime(settings.BackupTime) {
		settings.BackupTime = DefaultBackupTime
	}
	if !ValidBackupRetentionDays(settings.BackupRetentionDays) {
		settings.BackupRetentionDays = DefaultBackupRetentionDays
	}
	_, err := s.db.Exec(`INSERT INTO system_settings (key, value) VALUES 
		('sharing_mode', ?),
		('allow_registration', ?),
		('instance_name', ?),
		('smtp_host', ?),
		('smtp_port', ?),
		('smtp_user', ?),
		('smtp_from', ?),
		('smtp_from_name', ?),
		('smtp_tls', ?),
		('smtp_skip_verify', ?),
		('allow_private_webhooks', ?),
		('backup_enabled', ?),
		('backup_time', ?),
		('backup_retention_days', ?),
		('registration_mode', ?),
		('registration_domains', ?),
		('registration_verify_email', ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
		settings.SharingMode,
		regStr,
		settings.InstanceName,
		strings.TrimSpace(settings.SMTPHost),
		strings.TrimSpace(settings.SMTPPort),
		strings.TrimSpace(settings.SMTPUser),
		strings.TrimSpace(settings.SMTPFrom),
		strings.TrimSpace(settings.SMTPFromName),
		tlsStr,
		skipVerifyStr,
		privateHooksStr,
		strconv.FormatBool(settings.BackupEnabled),
		settings.BackupTime,
		strconv.Itoa(settings.BackupRetentionDays),
		settings.RegistrationMode,
		settings.RegistrationDomains,
		strconv.FormatBool(settings.RegistrationVerifyEmail),
	)
	// The SMTP password sealed with SECRETS_KEY (sealed.go). One that no longer opens stays as it is when
	// no new one comes with the settings, so saving other settings does not lose it.
	if err == nil && (settings.SMTPPass != "" || !settings.SMTPPassUnreadable) {
		var stored string
		if stored, err = s.storedSMTPPass(settings.SMTPPass); err == nil {
			_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('smtp_pass', ?)
				ON CONFLICT(key) DO UPDATE SET value = excluded.value`, stored)
		}
	}
	if err == nil && settings.RetentionAllowNever != nil {
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('retention_allow_never', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.FormatBool(*settings.RetentionAllowNever))
	}
	if err == nil && settings.MCPEnabled != nil {
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('mcp_enabled', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.FormatBool(*settings.MCPEnabled))
	}
	for key, v := range map[string]*bool{"people_search": settings.PeopleSearch, "public_links": settings.PublicLinks, "push_known_services_only": settings.PushKnownServicesOnly, "link_previews": settings.LinkPreviews, "calendar_feeds": settings.CalendarFeeds} {
		if err == nil && v != nil {
			_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES (?, ?)
				ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, strconv.FormatBool(*v))
		}
	}
	// Switched off: the cached previews (titles, pictures and icons of linked pages) go with it instead of
	// lingering until they expire
	if err == nil && settings.LinkPreviews != nil && !*settings.LinkPreviews {
		_, err = s.db.Exec(`DELETE FROM link_previews`)
	}
	if err == nil && settings.MFARequired != nil {
		if !ValidMFARequired(*settings.MFARequired) {
			return ErrInvalidMFARequired
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('mfa_required', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, *settings.MFARequired)
	}
	if err == nil && settings.PublicLinkMaxDays >= 1 && settings.PublicLinkMaxDays <= MaxPublicLinkDays {
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('public_link_max_days', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(settings.PublicLinkMaxDays))
	}
	if err == nil && settings.DefaultLanguage != "" {
		if !i18n.Valid(settings.DefaultLanguage) {
			return ErrInvalidLanguage
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('default_language', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, settings.DefaultLanguage)
	}
	if err == nil && settings.ImageQuality != "" {
		if !ValidImageQuality(settings.ImageQuality) {
			return ErrInvalidImageQuality
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('image_quality', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, settings.ImageQuality)
	}
	if err == nil && settings.AudioCompression != "" {
		if !ValidAudioCompression(settings.AudioCompression) {
			return ErrInvalidAudioCompression
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('audio_compression', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, settings.AudioCompression)
	}
	if err == nil && settings.AudioBitrate != 0 {
		if !ValidAudioBitrate(settings.AudioBitrate) {
			return ErrInvalidAudioBitrate
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('audio_bitrate', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(settings.AudioBitrate))
	}
	if err == nil && settings.Speech != nil {
		err = s.writeSpeechSettings(settings.Speech)
	}
	if err == nil && settings.Legal != nil {
		if verr := ValidateLegal(settings.Legal); verr != nil {
			return verr
		}
		for _, key := range legalKeys {
			if err == nil {
				_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES (?, ?)
					ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, strings.TrimSpace(*legalField(settings.Legal, key)))
			}
		}
	}
	for key, on := range map[string]*bool{"images": settings.Images, "external_images": settings.ExternalImages} {
		if err == nil && on != nil {
			_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES (?, ?)
				ON CONFLICT(key) DO UPDATE SET value = excluded.value`, key, strconv.FormatBool(*on))
		}
	}
	if err == nil && settings.ImageLimitMB != 0 {
		if settings.ImageLimitMB < 1 || settings.ImageLimitMB > MaxImageLimitMB {
			return ErrInvalidImageLimit
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('image_limit_mb', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(settings.ImageLimitMB))
	}
	if err == nil && settings.MediaQuotaMB != nil {
		if *settings.MediaQuotaMB < 0 || *settings.MediaQuotaMB > MaxMediaQuotaMB {
			return ErrInvalidMediaQuota
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('media_quota_mb', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(*settings.MediaQuotaMB))
	}
	if err == nil && settings.AudioUploads != nil {
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('audio_uploads', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.FormatBool(*settings.AudioUploads))
	}
	if err == nil && settings.AudioLimitMB != 0 {
		if settings.AudioLimitMB < 1 || settings.AudioLimitMB > MaxAudioLimitMB {
			return ErrInvalidAudioLimit
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('audio_limit_mb', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(settings.AudioLimitMB))
	}
	if err == nil && settings.Files != nil {
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('files', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.FormatBool(*settings.Files))
	}
	if err == nil && settings.FileLimitMB != 0 {
		if settings.FileLimitMB < 1 || settings.FileLimitMB > MaxFileLimitMB {
			return ErrInvalidFileLimit
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('file_limit_mb', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.Itoa(settings.FileLimitMB))
	}
	if err == nil && settings.TimeZone != nil {
		zone := strings.TrimSpace(*settings.TimeZone)
		if zone != "" {
			if _, zerr := clock.Load(zone); zerr != nil {
				return ErrInvalidTimeZone
			}
		}
		_, err = s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('time_zone', ?)
			ON CONFLICT(key) DO UPDATE SET value = excluded.value`, zone)
	}
	return err
}

// ErrInvalidTimeZone: the time zone setting is not an IANA name this server knows.
var ErrInvalidTimeZone = i18n.NewError("Unbekannte Zeitzone")

// SetupPending: the first administrator came from ADMIN_USER / ADMIN_PASSWORD and has not chosen the
// instance settings of the setup wizard yet (api.handleFinishSetup). Off when it cannot be read.
func (s *Store) SetupPending() bool {
	var v string
	err := s.db.QueryRow(`SELECT value FROM system_settings WHERE key = 'setup_pending'`).Scan(&v)
	return !dbFailed(err) && v == "true"
}

// SetSetupPending records whether the rest of the setup wizard is still to come.
func (s *Store) SetSetupPending(pending bool) error {
	_, err := s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('setup_pending', ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`, strconv.FormatBool(pending))
	return err
}

// BackupDir: the folder the desktop app writes its backups to, chosen in its setup wizard or settings
// (api.backupRoot; a normal server ignores it and always writes next to the database). "" = the default
// folder, also when it cannot be read.
func (s *Store) BackupDir() string {
	var v string
	if err := s.db.QueryRow(`SELECT value FROM system_settings WHERE key = 'backup_dir'`).Scan(&v); dbFailed(err) || err != nil {
		return ""
	}
	return v
}

// SetBackupDir stores the desktop app's backup folder ("" = the default). The caller has checked it.
func (s *Store) SetBackupDir(dir string) error {
	_, err := s.db.Exec(`INSERT INTO system_settings (key, value) VALUES ('backup_dir', ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value`, dir)
	return err
}

// Who must sign in with a second factor (domain.SystemSettings.MFARequired)
const (
	MFARequiredNobody = ""
	MFARequiredAdmins = "admins"
	MFARequiredAll    = "all"
)

var ErrInvalidMFARequired = i18n.NewError("Ungültige Einstellung für die Zwei-Faktor-Pflicht")

func ValidMFARequired(v string) bool {
	return v == MFARequiredNobody || v == MFARequiredAdmins || v == MFARequiredAll
}

// How strongly the app compresses pictures before uploading them (domain.SystemSettings.ImageQuality);
// the encoder qualities per level live in the frontend (lib/media.ts). "off" uploads the file as it is.
const (
	ImageQualityHigh   = "high"
	ImageQualityMedium = "medium"
	ImageQualityLow    = "low"
	ImageQualityOff    = "off"
)

var ErrInvalidImageQuality = i18n.NewError("Ungültige Bildqualität (erlaubt: high, medium, low, off)")

func ValidImageQuality(v string) bool {
	return v == ImageQualityHigh || v == ImageQualityMedium || v == ImageQualityLow || v == ImageQualityOff
}

// Audio in notes (domain.SystemSettings.AudioCompression): "recordings" records with AudioBitrate,
// "off" leaves the bitrate to the browser. Uploaded audio files are never re-encoded. AudioLimitMB
// applies to recordings and uploaded files alike.
const (
	AudioCompressionRecordings = "recordings"
	AudioCompressionOff        = "off"
	DefaultAudioBitrate        = 32 // kbit/s, plenty for speech in Opus
	MinAudioBitrate            = 8
	MaxAudioBitrate            = 320
	DefaultAudioLimitMB        = 7
	MaxAudioLimitMB            = 2000
	DefaultImageLimitMB        = 15
	MaxImageLimitMB            = 1000
	DefaultFileLimitMB         = 25 // attachments (logs, archives) in notes
	MaxFileLimitMB             = 10000
	MaxMediaQuotaMB            = 10000000
)

var (
	ErrInvalidAudioCompression = i18n.NewError("Ungültige Audio-Komprimierung (erlaubt: recordings, off)")
	ErrInvalidAudioBitrate     = i18n.NewError("Ungültige Bitrate (erlaubt: 8 bis 320 kbit/s)")
	ErrInvalidAudioLimit       = i18n.NewError("Ungültige Größenbegrenzung für Audiodateien")
	ErrInvalidFileLimit        = i18n.NewError("Ungültige Größenbegrenzung für Dateianhänge")
	ErrInvalidImageLimit       = i18n.NewError("Größenbegrenzung für Bilder: 1 bis 1000 MB")
	ErrInvalidMediaQuota       = i18n.NewError("Ungültiger Speicherplatz pro Person")
)

func ValidAudioCompression(v string) bool {
	return v == AudioCompressionRecordings || v == AudioCompressionOff
}

func ValidAudioBitrate(kbps int) bool { return kbps >= MinAudioBitrate && kbps <= MaxAudioBitrate }

// Imprint and privacy notice (domain.LegalSettings) in system_settings
var legalKeys = []string{"legal_imprint_url", "legal_imprint_content", "legal_privacy_url", "legal_privacy_content", "legal_custom_link_label", "legal_custom_link_url"}

func legalField(l *domain.LegalSettings, key string) *string {
	switch key {
	case "legal_imprint_url":
		return &l.ImprintURL
	case "legal_imprint_content":
		return &l.ImprintContent
	case "legal_privacy_url":
		return &l.PrivacyURL
	case "legal_privacy_content":
		return &l.PrivacyContent
	case "legal_custom_link_label":
		return &l.CustomLinkLabel
	}
	return &l.CustomLinkURL
}

// MaxLegalContentLength: the longest imprint or privacy text (Markdown) in bytes.
const MaxLegalContentLength = 100000

var (
	ErrLegalURL        = i18n.NewError("Links zu Impressum und Datenschutz müssen mit https:// oder http:// beginnen")
	ErrLegalCustomLink = i18n.NewError("Der eigene Link braucht eine Beschriftung (höchstens 60 Zeichen) und eine Adresse mit https://")
	ErrLegalContent    = i18n.NewError("Texte für Impressum und Datenschutz: höchstens 100.000 Zeichen")
)

// ValidateLegal: links only http(s) (the footer link https), a label for the footer link, texts within
// MaxLegalContentLength. Empty fields are fine.
func ValidateLegal(l *domain.LegalSettings) error {
	for _, u := range []string{l.ImprintURL, l.PrivacyURL} {
		u = strings.TrimSpace(u)
		if u != "" && !strings.HasPrefix(u, "https://") && !strings.HasPrefix(u, "http://") {
			return ErrLegalURL
		}
	}
	label, link := strings.TrimSpace(l.CustomLinkLabel), strings.TrimSpace(l.CustomLinkURL)
	if (label != "" || link != "") && (label == "" || len([]rune(label)) > 60 || !strings.HasPrefix(link, "https://")) {
		return ErrLegalCustomLink
	}
	if len(l.ImprintContent) > MaxLegalContentLength || len(l.PrivacyContent) > MaxLegalContentLength {
		return ErrLegalContent
	}
	return nil
}

// MaxPublicLinkDays: no public link lives longer than this (there is no link for good).
const MaxPublicLinkDays = 14

// MCPEnabledSetting: the admin's switch for the MCP endpoint in the system settings (default: on).
func (s *Store) MCPEnabledSetting() bool {
	var v string
	err := s.db.QueryRow(`SELECT value FROM system_settings WHERE key = 'mcp_enabled'`).Scan(&v)
	return !dbFailed(err) && v != "false" // off when the switch cannot be read
}
