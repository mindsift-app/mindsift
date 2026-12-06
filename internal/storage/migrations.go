package storage

import (
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/mindsift-app/mindsift/internal/domain"
)

// Schema migrations (FLAW-13). Every step runs exactly once per database and is recorded in
// schema_migrations; a failing step stops the start with its error instead of being ignored.
// New schema changes are appended as new steps (next free id), never edited into old ones.
// PRAGMA user_version mirrors the highest applied id. Ids 1 and 2 were used by earlier releases
// (database wipes on start), so the first step here is 3. Ids 57, 58 and 64 were never used: no step
// with them was ever committed; they were skipped while changes worked on in parallel took the next ids
// (2026-11-15). Ids are never renumbered or reused, since databases record the ids they ran.

type migration struct {
	id   int
	name string
	run  func(s *Store) error
}

var migrations = []migration{
	{3, "Base schema v0.4.1", (*Store).migrateBaseline},
	{4, "Sessions", (*Store).migrateSessions},
	{5, "Media", (*Store).migrateMedia},
	{6, "Link previews", (*Store).migrateLinkPreviews},
	{7, "Notifications", (*Store).migrateNotifications},
	{8, "Journal", (*Store).migrateJournal},
	{9, "Web-Push", (*Store).migratePush},
	{10, "Registration and invite links", (*Store).migrateRegistration},
	{11, "Email confirmation", (*Store).migrateEmailVerification},
	{12, "Marker for entries from AI agents", (*Store).migrateAgentMark},
	{13, "Origin of entries (API keys)", (*Store).migrateOrigin},
	{14, "Clean up completed tasks", (*Store).migrateDoneCleanup},
	{15, "Voice input per person", (*Store).migrateVoiceInput},
	{16, "Retention and trash for tasks", (*Store).migrateRetention},
	{17, "OAuth for MCP access", (*Store).migrateOAuth},
	{18, "Folders in the trash", (*Store).migrateFolderTrash},
	{19, "Language per person", (*Store).migrateLanguage},
	{20, "Usernames from display names", (*Store).migrateUsernames},
	{21, "Voice input language per person", (*Store).migrateVoiceLanguage},
	{22, "Hidden values in notes", (*Store).migrateNoteSecrets},
	{23, "Several organizations per person", (*Store).migrateOrganizationMembers},
	{24, "Public links to notes", (*Store).migratePublicLinks},
	{25, "Cleanup of used invites", (*Store).migrateInviteCleanup},
	{26, "Order of lists per person", (*Store).migrateListOrder},
	{27, "Folder paths without spaces around slashes", (*Store).migrateFolderPaths},
	{28, "Links to notes carry the note's id", (*Store).migrateWikiLinksToIDs},
	{29, "Muted task lists and due alarms per person", (*Store).migrateTaskAlerts},
	{30, "Mentions in notes", (*Store).migrateMentions},
	{31, "Notification center", (*Store).migrateCenter},
	{32, "Reminders per task", (*Store).migrateReminders},
	{33, "New e-mail addresses wait for confirmation", (*Store).migrateEmailChanges},
	{34, "Profile pictures only uploaded or emoji", (*Store).migrateAvatars},
	{35, "Mail alarms go to the login address", (*Store).migrateAlarmToLoginAddress},
	{36, "Guided tour offered once to new accounts", (*Store).migrateTourOffer},
	{37, "Two-factor sign-in: authenticator app, recovery codes, trusted devices", (*Store).migrateMFA},
	{38, "Passkeys", (*Store).migratePasskeys},
	{39, "Sign-in through an OpenID Connect provider", (*Store).migrateOIDC},
	{40, "Accounts without an e-mail address", (*Store).migrateEmailOptional},
	{41, "References from bullets to files and hidden values", (*Store).migrateBlockRefs},
	{42, "Indexes for tasks from bullets and for deleted bullets", (*Store).migrateLookupIndexes},
	{43, "SMTP password encrypted with SECRETS_KEY", (*Store).migrateSealSMTPPass},
	{44, "Note text stored only once", (*Store).migrateNoteStorage},
	{45, "Usernames unique in the database", (*Store).migrateUniqueUsernames},
	{46, "Hidden values copied with a bullet belong to its note", (*Store).migrateSecretCopies},
	{47, "Search of tasks and list items without a copy of the text", (*Store).migrateItemSearch},
	{48, "Unused copy of a note's markdown removed", (*Store).migrateDropMarkdownCache},
	{49, "Database file shrinks after deletes (incremental auto_vacuum)", (*Store).migrateIncrementalVacuum},
	{50, "Index for the open to-dos of the note list", (*Store).migrateOpenTodoIndex},
	{51, "Leaner note list: indexes for its hashtag counts and shares, unused documents.content removed", (*Store).migrateNoteList},
	{52, "Code blocks keep no hidden values; smaller results of note operations", (*Store).migrateCodeBlocksAndOpResults},
	{53, "Covering index for the note search", (*Store).migrateSearchCoverIndex},
	{54, "Record of changes made on the command line", (*Store).migrateCLIEvents},
	{55, "Calendar subscription per person", (*Store).migrateCalendarFeeds},
	{56, "When a list item was last ticked or opened", (*Store).migrateListItemDoneChangedAt},
	{59, "Provider session id of OIDC sessions (back-channel logout)", (*Store).migrateOIDCSessionID},
	{60, "Audit log of the administration (takes over the command line's record)", (*Store).migrateAuditLog},
	{61, "Note templates per person", (*Store).migrateNoteTemplates},
	{62, "History of list items for suggestions while typing", (*Store).migrateListItemHistory},
	{63, "New password at the next sign-in after a reset by the administration", (*Store).migrateMustChangePassword},
	{65, "When a task was last ticked, opened or moved to another column", (*Store).migrateTaskStatusChangedAt},
	{66, "Repeating tasks know the occurrence they follow", (*Store).migrateRecurrenceOf},
	{67, "When a task was last changed and how often; switch for dates and quantities in typed text", (*Store).migrate67},
	{68, "Task alarms remember which channels got through", (*Store).migrateAlarmDelivered},
	{69, "Queued notifications remember which channels got through", (*Store).migrateQueueDelivered},
	{70, "The daily summary remembers the channels that failed, to try them again", (*Store).migrateDailySummaryRetry},
	{71, "Folders that only existed through their notes are kept as folders", (*Store).migrateKeepNoteFolders},
	{72, "Transcriptions done by the server in the background", (*Store).migrateTranscriptions},
	{73, "Duplicate index on the task list of tasks removed", (*Store).migrateDropTaskListIndex},
	{74, "Tasks without a due date, link or triage time hold '' instead of NULL", (*Store).migrateThoughtNulls},
	{75, "Files attached to notes keep their name", (*Store).migrateMediaName},
	{76, "Virus check of attached files (ClamAV)", (*Store).migrateMediaScan},
	{77, "Marked lines and a chosen height for code blocks and file previews", (*Store).migrateBlockLines},
}

// migrationBlockRefs creates block_refs: until it has run (earlier steps that rewrite notes), writing a
// block leaves the table alone, and the step itself fills it from all blocks.
const migrationBlockRefs = 41

// migrationNoteStorage (note_storage.go) adds the columns the compact log and the search index need:
// until it has run, notes are written the way before and the step converts them.
const migrationNoteStorage = 44

func (s *Store) migrate() error {
	// A database without any table is new (or was just emptied by the demo reset): nothing to back up
	var tables int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`).Scan(&tables); err != nil {
		return err
	}
	if _, err := s.db.Exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
		id INTEGER PRIMARY KEY,
		name TEXT NOT NULL,
		applied_at TEXT NOT NULL
	)`); err != nil {
		return err
	}
	applied := map[int]bool{}
	lastApplied := 0
	rows, err := s.db.Query(`SELECT id FROM schema_migrations`)
	if err != nil {
		return err
	}
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			_ = rows.Close()
			return err
		}
		applied[id] = true
		lastApplied = max(lastApplied, id)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	_ = rows.Close()

	known, pending := 0, false
	for _, m := range migrations {
		known = max(known, m.id)
		pending = pending || !applied[m.id]
	}
	// An older binary on a database a newer one has migrated would run on a schema it does not know
	if lastApplied > known {
		return s.newerDatabase(lastApplied, known)
	}
	// The demo's sample data is disposable and reset at start anyway: no copy of it (WithDemoMode)
	if pending && tables > 0 && s.systemBackupDir != "" && !s.demoMode {
		if err := s.backupBeforeMigrations(lastApplied); err != nil {
			return err
		}
	}

	last := 0
	s.blockRefsReady.Store(false) // the demo reset migrates an emptied database again
	// Taken from the schema, not from the order of the steps: a step that runs after 44 was applied
	// (one added later with a lower id) must write the log in the new form, or it would break it
	ready, err := s.hasNoteStorageColumns()
	if err != nil {
		return err
	}
	s.noteStorageReady.Store(ready)
	for _, m := range migrations {
		last = m.id
		if !applied[m.id] {
			slog.Info("Database migration", "id", m.id, "name", m.name)
			if err := m.run(s); err != nil {
				return fmt.Errorf("Migration %d (%s): %w", m.id, m.name, err)
			}
			if _, err := s.db.Exec(`INSERT INTO schema_migrations (id, name, applied_at) VALUES (?, ?, ?)`,
				m.id, m.name, domain.NowISO()); err != nil {
				return err
			}
		}
		if m.id == migrationBlockRefs {
			s.blockRefsReady.Store(true)
		}
		if m.id == migrationNoteStorage {
			s.noteStorageReady.Store(true)
		}
	}
	if _, err = s.db.Exec(fmt.Sprintf(`PRAGMA user_version = %d`, last)); err != nil {
		return err
	}
	s.migrationsFinished()
	return nil
}

// Before pending migrations run on a database with content, a gzip-compressed copy of it goes to
// $DATA_DIR/backups/system/pre-migration-<last applied id>-<time>.db.gz, the way back after an update.
// The last preMigrationKeep copies stay, each for at most preMigrationMaxAge (the newest one too: they
// hold accounts deleted since, and the daily backups cover later mistakes); they are not part of the
// daily backups (other name, own expiry). Without the copy nothing is migrated. Migrations are not one transaction: a step
// that fails can leave the database half migrated, and a restart loop would copy that state again and
// again. So the marker file names the copy taken before the attempt, until the migrations have run
// through; while it is there, that copy is kept besides the newest ones.

const (
	preMigrationKeep   = 3
	preMigrationMaxAge = 90 * 24 * time.Hour
	preMigrationMarker = "pre-migration-pending"
)

var (
	preMigrationNameRe = regexp.MustCompile(`^pre-migration-(\d+)-(\d{4}-\d{2}-\d{2}-\d{6})\.db\.gz$`)
	// migrationNow: the time in the name of the copy (tests set it)
	migrationNow = time.Now
)

// NewerDatabaseError: the database has a migration this binary does not know, so an older MindSift was
// started on a database a newer one has already migrated.
type NewerDatabaseError struct {
	DatabaseID int // highest migration applied to the database
	KnownID    int // highest migration this binary knows
	BackupDir  string
}

func (e *NewerDatabaseError) Error() string {
	where := "a pre-migration backup"
	if e.BackupDir != "" {
		where = "a pre-migration backup from " + e.BackupDir
	}
	return fmt.Sprintf("the database has migration %d, this MindSift version knows only up to %d: an older version is running on a database a newer version has migrated. "+
		"Run the newer image again, or roll back: stop MindSift, restore %s (unpack it and put it in place of mindsift.db, removing mindsift.db-wal and mindsift.db-shm) and start the older image",
		e.DatabaseID, e.KnownID, where)
}

func (s *Store) newerDatabase(dbID, known int) error {
	err := &NewerDatabaseError{DatabaseID: dbID, KnownID: known, BackupDir: s.systemBackupDir}
	slog.Error("Database is newer than this MindSift version; not starting, so it stays untouched",
		"database_migration", dbID, "known_migration", known, "backups", s.systemBackupDir)
	return err
}

// backupBeforeMigrations writes the copy before migrating; an error stops the start before anything
// changed (a full disk, most likely).
func (s *Store) backupBeforeMigrations(lastApplied int) error {
	dir := s.systemBackupDir
	now := migrationNow()
	name := fmt.Sprintf("pre-migration-%d-%s.db.gz", lastApplied, now.Format("2006-01-02-150405"))
	if err := s.writeSnapshot(dir, name, now); err != nil {
		slog.Error("Backup before the database migration failed; MindSift does not migrate without one and stops. "+
			"The copy needs free space of about the size of the database (mindsift.db) in the backup folder; free some and start again",
			"folder", dir, "error", err)
		return fmt.Errorf("backup before the database migration to %s failed, the database was not changed (free disk space and start again): %w", dir, err)
	}
	marker := filepath.Join(dir, preMigrationMarker)
	pinned := ""
	if b, err := os.ReadFile(marker); err == nil {
		prev := strings.TrimSpace(string(b))
		if _, err := os.Stat(filepath.Join(dir, prev)); err == nil && preMigrationNameRe.MatchString(prev) && prev != name {
			pinned = prev
		}
	}
	if pinned == "" {
		if err := os.WriteFile(marker, []byte(name+"\n"), 0o600); err != nil {
			slog.Warn("Could not note the pre-migration backup as pending", "file", marker, "error", err)
		}
	}
	slog.Info("Backup written before the database migration; to go back after the update, restore it (see README, Rolling back)",
		"file", filepath.Join(dir, name), "last_migration", lastApplied)
	if pinned != "" {
		slog.Warn("An earlier migration attempt did not finish; the backup from before it is kept as well",
			"file", filepath.Join(dir, pinned))
	}
	if err := prunePreMigrationBackups(dir, preMigrationKeep, pinned); err != nil {
		slog.Warn("Removing old pre-migration backups failed", "folder", dir, "error", err)
	}
	return nil
}

// migrationsFinished: the attempt went through, so its copy no longer needs to be kept on its own.
func (s *Store) migrationsFinished() {
	if s.systemBackupDir == "" {
		return
	}
	if err := os.Remove(filepath.Join(s.systemBackupDir, preMigrationMarker)); err != nil && !errors.Is(err, os.ErrNotExist) {
		slog.Warn("Could not remove the marker of the pre-migration backup", "folder", s.systemBackupDir, "error", err)
	}
}

// prunePreMigrationBackups keeps the newest keep copies in dir, pinned among them when given.
func prunePreMigrationBackups(dir string, keep int, pinned string) error {
	entries, err := os.ReadDir(dir)
	if err != nil {
		return err
	}
	type copyFile struct{ name, stamp string }
	var files []copyFile
	for _, e := range entries {
		if m := preMigrationNameRe.FindStringSubmatch(e.Name()); m != nil && !e.IsDir() && e.Name() != pinned {
			files = append(files, copyFile{e.Name(), m[2]})
		}
	}
	sort.Slice(files, func(i, j int) bool {
		if files[i].stamp != files[j].stamp {
			return files[i].stamp > files[j].stamp
		}
		return files[i].name > files[j].name
	})
	if pinned != "" {
		keep--
	}
	for i := max(keep, 0); i < len(files); i++ {
		if err := os.Remove(filepath.Join(dir, files[i].name)); err != nil {
			return err
		}
	}
	return nil
}

// ExpirePreMigrationBackups deletes the copies from before migrations that are older than
// preMigrationMaxAge, the newest one included; the age is the time in the name (server time zone).
// The copy named by the marker of an unfinished attempt stays. Returns how many went.
func (s *Store) ExpirePreMigrationBackups(now time.Time) (int, error) {
	dir := s.systemBackupDir
	if dir == "" {
		return 0, nil
	}
	entries, err := os.ReadDir(dir)
	if errors.Is(err, os.ErrNotExist) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	pinned := ""
	if b, err := os.ReadFile(filepath.Join(dir, preMigrationMarker)); err == nil {
		pinned = strings.TrimSpace(string(b))
	}
	cutoff := now.Add(-preMigrationMaxAge)
	removed := 0
	for _, e := range entries {
		m := preMigrationNameRe.FindStringSubmatch(e.Name())
		if m == nil || e.IsDir() || e.Name() == pinned {
			continue
		}
		taken, err := time.ParseInLocation("2006-01-02-150405", m[2], time.Local)
		if err != nil || !taken.Before(cutoff) {
			continue
		}
		if err := os.Remove(filepath.Join(dir, e.Name())); err != nil {
			return removed, err
		}
		removed++
	}
	return removed, nil
}

var addColumnRe = regexp.MustCompile(`(?is)^\s*ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+(\w+)\s+(.+?);?\s*$`)

// execSchemaStatement runs one schema statement; "ALTER TABLE … ADD COLUMN" only when the column is
// missing, so that a real error is never mistaken for "already there".
func (s *Store) execSchemaStatement(q string) error {
	if m := addColumnRe.FindStringSubmatch(q); m != nil {
		return s.addColumnIfMissing(m[1], m[2], m[3])
	}
	if _, err := s.db.Exec(q); err != nil {
		return fmt.Errorf("%w (%s)", err, strings.TrimSpace(q))
	}
	return nil
}

func (s *Store) addColumnIfMissing(table, column, definition string) error {
	exists, err := s.columnExists(table, column)
	if err != nil || exists {
		return err
	}
	if _, err := s.db.Exec(fmt.Sprintf(`ALTER TABLE %s ADD COLUMN %s %s`, table, column, definition)); err != nil {
		return fmt.Errorf("add column %s.%s: %w", table, column, err)
	}
	return nil
}

func (s *Store) columnExists(table, column string) (bool, error) {
	rows, err := s.db.Query(fmt.Sprintf(`PRAGMA table_info(%s)`, table))
	if err != nil {
		return false, err
	}
	defer rows.Close()
	for rows.Next() {
		var cid, notNull, pk int
		var name, typ string
		var dflt sql.NullString
		if err := rows.Scan(&cid, &name, &typ, &notNull, &dflt, &pk); err != nil {
			return false, err
		}
		if strings.EqualFold(name, column) {
			return true, nil
		}
	}
	return false, rows.Err()
}

// migrateOpenTodoIndex indexes the open to-dos per note: the note list counts them for every listed note
// (attachListStats, sqlOpenTodo), which read every bullet of every note. Partial, so only open to-dos get
// an entry; the query names the same conditions, so SQLite can use it.
func (s *Store) migrateOpenTodoIndex() error {
	_, err := s.db.Exec(`CREATE INDEX IF NOT EXISTS idx_blocks_open_todo ON blocks(document_id) WHERE type = 'todo' AND checked = 0 AND deleted = 0`)
	return err
}

// migrateDropTaskListIndex is migration 73: idx_thoughts_task_list (task_list_id) is the first column of
// idx_thoughts_list_sort (task_list_id, sort_order, created_at), which answers every lookup by list the
// same way (EXPLAIN QUERY PLAN: emptying a deleted list's tasks uses it as a covering index, the other
// queries plan alike). The second index only cost a write per changed task. The baseline (step 3) still
// creates it, so this step also removes it from new databases.
func (s *Store) migrateDropTaskListIndex() error {
	_, err := s.db.Exec(`DROP INDEX IF EXISTS idx_thoughts_task_list`)
	return err
}

// migrateThoughtNulls is migration 74: due_date, converted_type, converted_ref_id and triaged_at of
// thoughts are declared without NOT NULL (the baseline's CREATE TABLE; SQLite cannot add the constraint
// without rebuilding the table with its triggers and search index). The app always writes an empty string
// there, but a row from outside it (import, hand-made INSERT) may hold NULL, which scanThought did not
// read: the task was missing from every list. The step turns those NULLs into empty strings; scanThought
// reads NULL as empty too, for rows that arrive later.
func (s *Store) migrateThoughtNulls() error {
	_, err := s.db.Exec(`UPDATE thoughts SET due_date = COALESCE(due_date, ''), converted_type = COALESCE(converted_type, ''),
		converted_ref_id = COALESCE(converted_ref_id, ''), triaged_at = COALESCE(triaged_at, '')
		WHERE due_date IS NULL OR converted_type IS NULL OR converted_ref_id IS NULL OR triaged_at IS NULL`)
	return err
}

// migrateListItemDoneChangedAt is migration 56: list_items.done_changed_at holds when the checked state
// last changed (doneTimeLayout, UTC), so a tick sent late by a phone that was offline does not undo a
// change somebody made after it (SetListItemDone). Empty: never changed since the column exists.
func (s *Store) migrateListItemDoneChangedAt() error {
	return s.execSchemaStatement(`ALTER TABLE list_items ADD COLUMN done_changed_at TEXT NOT NULL DEFAULT ''`)
}

// migrateTaskStatusChangedAt is migration 65: thoughts.status_changed_at holds when a task's status
// (completed, Kanban column) last changed (doneTimeLayout, UTC), so a tick sent late by a phone that was
// offline does not undo a change somebody made after it (UpdateTask). UpdateTask sets it to when the
// change was made; the trigger stamps every other change (Kanban drag, a to-do ticked in its note, the
// API) with the time it is written. Empty: not changed since the column exists.
func (s *Store) migrateTaskStatusChangedAt() error {
	if err := s.execSchemaStatement(`ALTER TABLE thoughts ADD COLUMN status_changed_at TEXT NOT NULL DEFAULT ''`); err != nil {
		return err
	}
	return s.execSchemaStatement(`CREATE TRIGGER IF NOT EXISTS trg_thoughts_status_changed AFTER UPDATE OF is_completed, kanban_status ON thoughts
		WHEN (NEW.is_completed != OLD.is_completed OR NEW.kanban_status != OLD.kanban_status)
			AND NEW.status_changed_at = OLD.status_changed_at BEGIN
			UPDATE thoughts SET status_changed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
		END`)
}

// migrateRecurrenceOf: thoughts.recurrence_of is the task a repeating task's next occurrence was spawned
// from (spawnNextOccurrence). A task spawns again whenever it is completed and has no open successor;
// recurrence_spawned (spawned once, for good) is no longer read. Successors spawned before stay unlinked.
func (s *Store) migrateRecurrenceOf() error {
	if err := s.addColumnIfMissing("thoughts", "recurrence_of", "TEXT NOT NULL DEFAULT ''"); err != nil {
		return err
	}
	return s.execSchemaStatement(`CREATE INDEX IF NOT EXISTS idx_thoughts_recurrence_of ON thoughts(recurrence_of) WHERE recurrence_of != ''`)
}

// migrate67: two independent steps that share the number (one free id for this round of work):
// migrateTaskUpdatedAt and the personal switch of typed_recognition.go.
func (s *Store) migrate67() error {
	if err := s.migrateTypedRecognition(); err != nil {
		return err
	}
	return s.migrateTaskUpdatedAt()
}

// taskChangeColumns: the columns of thoughts whose change counts as a change of the task (content, notes,
// due date, status, priority, task list, subtasks, recurrence, reminders, tags). Moving a task within its
// column (sort_order), the alarm mark and the link to a note bullet do not count.
const taskChangeColumns = `content, notes, due_date, is_completed, kanban_status, status, priority, task_list_id, subtasks, recurrence, reminders, tags`

// sqlTaskTouched: what the triggers set on a changed task. RFC 3339 in UTC, like created_at.
const sqlTaskTouched = `updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now'), revision = revision + 1`

// migrateTaskUpdatedAt is part of migration 67: thoughts.updated_at holds when a task last changed and
// thoughts.revision counts its changes (the calendar feed sends them as LAST-MODIFIED and SEQUENCE). Both
// are kept by triggers, so every way of changing a task (app, Kanban, a to-do ticked in its note, sync
// from the note, API, MCP) counts without each write path knowing about it, and no request sends a
// statement more. A change of the assignees (task_assignees) counts as well. Existing tasks start with
// updated_at = created_at; a task inserted later keeps an empty updated_at until its first change
// (readers fall back to created_at, see sqlTaskUpdatedAt).
func (s *Store) migrateTaskUpdatedAt() error {
	if err := s.addColumnIfMissing("thoughts", "updated_at", "TEXT NOT NULL DEFAULT ''"); err != nil {
		return err
	}
	if err := s.addColumnIfMissing("thoughts", "revision", "INTEGER NOT NULL DEFAULT 0"); err != nil {
		return err
	}
	changed := []string{}
	for _, c := range strings.Split(taskChangeColumns, ", ") {
		changed = append(changed, "NEW."+c+" IS NOT OLD."+c)
	}
	return s.execInTx(
		stmt(`UPDATE thoughts SET updated_at = created_at WHERE updated_at = ''`),
		stmt(`CREATE TRIGGER IF NOT EXISTS trg_thoughts_updated AFTER UPDATE OF `+taskChangeColumns+` ON thoughts
			WHEN NEW.revision = OLD.revision AND (`+strings.Join(changed, " OR ")+`) BEGIN
				UPDATE thoughts SET `+sqlTaskTouched+` WHERE id = NEW.id;
			END`),
		stmt(`CREATE TRIGGER IF NOT EXISTS trg_task_assignees_added AFTER INSERT ON task_assignees BEGIN
				UPDATE thoughts SET `+sqlTaskTouched+` WHERE id = NEW.task_id;
			END`),
		stmt(`CREATE TRIGGER IF NOT EXISTS trg_task_assignees_removed AFTER DELETE ON task_assignees BEGIN
				UPDATE thoughts SET `+sqlTaskTouched+` WHERE id = OLD.task_id;
			END`),
	)
}

// sqlTaskUpdatedAt reads when the task t last changed (created_at until its first change).
const sqlTaskUpdatedAt = `COALESCE(NULLIF(t.updated_at, ''), t.created_at)`

// migrateSearchCoverIndex is migration 53: the note search (sqlNoteSearchHits) looks up every matched
// bullet by its key in the index and reads deleted, document_id and id of it. With only
// idx_blocks_fts_rowid that is one seek in the index and one in the table per match; the covering index
// answers it from the index alone (search for a common word: 17.8 to 12.1 ms). idx_blocks_fts_rowid stays:
// it keeps the key unique, and a key held twice would make the external-content index delete the text of
// the wrong bullet. The extra index is written when a bullet is inserted, deleted or restored, not when
// its text changes.
func (s *Store) migrateSearchCoverIndex() error {
	_, err := s.db.Exec(`CREATE INDEX IF NOT EXISTS idx_blocks_fts_cover ON blocks(fts_rowid, deleted, document_id, id)`)
	return err
}

// migrateNoteList is migration 51, for the note list:
//   - its hashtag counts (attachListStats) looked up every tag row of every listed note in block_tags
//     and in blocks. idx_block_tags_doc_tag (replacing idx_block_tags_doc, a prefix of it) holds what
//     the counts need, in the order of their groups; idx_block_tags_block leads from the open to-dos to
//     their hashtags. Both on block_tags; an index on blocks for the join would be written with every
//     change of a bullet;
//   - the counts no longer check each row against blocks, so rows of bullets that are not live bullets
//     of their note go: a new note re-indexed its hashtags under the ids it was given, also where a
//     bullet had got a new one because the id belonged to another note (createDocument);
//   - the notes shared through a team start from the person's teams (sqlSharedDocIDs), which read all of
//     team_members without idx_team_members_user;
//   - documents.content has been empty since migration 44 except for a note whose blocks_json could not
//     be converted, and that note's text is in blocks_json (loadDocBlocks, JournalDays). DROP COLUMN
//     writes every row of documents once.
func (s *Store) migrateNoteList() error {
	if err := s.execInTx(
		stmt(`DELETE FROM block_tags WHERE NOT EXISTS (SELECT 1 FROM blocks b
			WHERE b.id = block_tags.block_id AND b.document_id = block_tags.document_id AND b.deleted = 0)`),
		stmt(`CREATE INDEX IF NOT EXISTS idx_block_tags_doc_tag ON block_tags(document_id, tag, block_id)`),
		stmt(`DROP INDEX IF EXISTS idx_block_tags_doc`),
		stmt(`CREATE INDEX IF NOT EXISTS idx_block_tags_block ON block_tags(block_id, document_id, tag)`),
		stmt(`CREATE INDEX IF NOT EXISTS idx_team_members_user ON team_members(user_id)`),
	); err != nil {
		return err
	}
	if ok, err := s.columnExists("documents", "content"); err != nil || !ok {
		return err
	}
	_, err := s.db.Exec(`ALTER TABLE documents DROP COLUMN content`)
	return err
}

// migrateLookupIndexes adds indexes for two lookups that read whole tables:
//   - tasks created from bullets of a note (converted_ref_id "<note id>:<bullet id>"): opening a note,
//     purging it and deleting an account's notes look them up by the note's id prefix
//     (sqlTasksOfNoteBlocks), which was a scan of every thought,
//   - deleted bullets older than the retention (CompactDocs every six hours), a scan of every block.
//
// Both are partial: only tasks from bullets and only deleted bullets get an entry.
func (s *Store) migrateLookupIndexes() error {
	for _, q := range []string{
		`CREATE INDEX IF NOT EXISTS idx_thoughts_doc_block ON thoughts(converted_ref_id) WHERE converted_type = 'document_block'`,
		`CREATE INDEX IF NOT EXISTS idx_blocks_deleted_at ON blocks(deleted_at) WHERE deleted = 1`,
	} {
		if _, err := s.db.Exec(q); err != nil {
			return err
		}
	}
	return nil
}

// migrateMediaName is migration 75: attached files (kind "file") keep the name they were uploaded with,
// for the download and the extension in backups. Images and recordings leave it empty.
func (s *Store) migrateMediaName() error {
	return s.execSchemaStatement(`ALTER TABLE media ADD COLUMN name TEXT NOT NULL DEFAULT ''`)
}

// migrateMediaScan is migration 76: the virus check of attached files (CLAMAV_ADDRESS). scan is ”
// (nothing to check or checked clean), pending, infected or failed; scan_detail the virus or the reason,
// scan_tries the attempts that did not reach clamd, scan_next_at when the next one is due.
func (s *Store) migrateMediaScan() error {
	for _, col := range []string{
		"scan TEXT NOT NULL DEFAULT ''", "scan_detail TEXT NOT NULL DEFAULT ''",
		"scan_tries INTEGER NOT NULL DEFAULT 0", "scan_next_at TEXT NOT NULL DEFAULT ''",
	} {
		name := strings.Fields(col)[0]
		if err := s.execSchemaStatement(`ALTER TABLE media ADD COLUMN ` + col); err != nil {
			return fmt.Errorf("media.%s: %w", name, err)
		}
	}
	return s.execSchemaStatement(`CREATE INDEX IF NOT EXISTS idx_media_scan ON media(scan) WHERE scan = 'pending'`)
}

// migrateBlockLines is migration 77: a bullet's marked lines (code blocks and the preview of attached
// files, "3-5,12", see blockfmt.ParseLines) and the height its code or preview was dragged to (CSS px,
// 0 = automatic).
func (s *Store) migrateBlockLines() error {
	if err := s.execSchemaStatement(`ALTER TABLE blocks ADD COLUMN lines TEXT NOT NULL DEFAULT ''`); err != nil {
		return fmt.Errorf("blocks.lines: %w", err)
	}
	if err := s.execSchemaStatement(`ALTER TABLE blocks ADD COLUMN height INTEGER NOT NULL DEFAULT 0`); err != nil {
		return fmt.Errorf("blocks.height: %w", err)
	}
	return nil
}
