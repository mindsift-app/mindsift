package api

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/domain"
)

// An agent attaches a file (as text or base64), reads an attached log in pieces with line numbers and
// marks the lines that matter.
func TestMCPReadAndAddNoteFile(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	call := mcpCaller(t, srv)
	agentKey, _ := store.CreateAPIKey(claims.UserID, "Agent", []string{"notes:read", "notes:write"})
	readKey, _ := store.CreateAPIKey(claims.UserID, "Leser", []string{"notes:read"})
	doc, err := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", []domain.DocumentBlock{{ID: "blk_t1", Type: "text", Content: "Start", Level: 0}}, nil, false)
	if err != nil {
		t.Fatal(err)
	}

	// A config as text, with a marked line
	yml, _ := json.Marshal("services:\n  web:\n    image: nginx\n")
	res, isErr, msg := call(agentKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"docker-compose.yml","text":`+string(yml)+`,"lines":"3"}`)
	if isErr {
		t.Fatalf("add text file: %s", msg)
	}
	ymlBullet, _ := res["addedId"].(string)
	found := false
	for _, b := range res["bullets"].([]any) {
		if m := b.(map[string]any); m["id"] == ymlBullet {
			found = m["type"] == "file" && m["lines"] == "3"
		}
	}
	if !found {
		t.Fatalf("file bullet with marks: %v", res["bullets"])
	}

	// A log as base64, read in pieces
	var sb strings.Builder
	for i := 1; i <= 700; i++ {
		fmt.Fprintf(&sb, "2026-12-06 12:00:%02d %s Zeile %d\n", i%60, map[bool]string{true: "ERROR", false: "INFO"}[i == 640], i)
	}
	data := base64.StdEncoding.EncodeToString([]byte(sb.String()))
	res, isErr, msg = call(agentKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"nginx.log","data":"`+data+`"}`)
	if isErr {
		t.Fatalf("add base64 file: %s", msg)
	}
	logBullet, _ := res["addedId"].(string)

	res, isErr, msg = call(readKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"`+logBullet+`"}`)
	if isErr {
		t.Fatalf("read: %s", msg)
	}
	lines, _ := res["lines"].(string)
	if !strings.HasPrefix(lines, "1| 2026-12-06 12:00:01 INFO Zeile 1\n") || res["to"] != float64(200) || res["nextFrom"] != float64(201) || res["more"] != true {
		t.Fatalf("first piece: to %v next %v more %v\n%.200s", res["to"], res["nextFrom"], res["more"], lines)
	}
	res, _, _ = call(readKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"`+logBullet+`","from":601,"lines":500}`)
	lines, _ = res["lines"].(string)
	if !strings.Contains(lines, "640| 2026-12-06 12:00:40 ERROR Zeile 640\n") || res["to"] != float64(700) || res["more"] == true {
		t.Fatalf("last piece: to %v more %v", res["to"], res["more"])
	}
	// The agent marks what it found; the bullet shows it
	if _, isErr, msg := call(agentKey.RawKey, "update_note_bullet", `{"noteId":"`+doc.ID+`","bulletId":"`+logBullet+`","lines":"640"}`); isErr {
		t.Fatalf("mark: %s", msg)
	}
	res, _, _ = call(readKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"`+logBullet+`","from":640,"lines":1}`)
	if res["marked"] != "640" {
		t.Fatalf("marked after update: %v", res["marked"])
	}

	// No text: nothing to read; a text bullet is no file; reading needs no write right, attaching does
	zip := base64.StdEncoding.EncodeToString(append([]byte("PK\x03\x04"), make([]byte, 30)...))
	res, _, _ = call(agentKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"a.zip","data":"`+zip+`"}`)
	zipBullet, _ := res["addedId"].(string)
	if res, isErr, _ := call(readKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"`+zipBullet+`"}`); isErr || res["text"] != false {
		t.Fatalf("zip: %v", res)
	}
	if _, isErr, _ := call(readKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"blk_t1"}`); !isErr {
		t.Fatal("a text bullet is no file")
	}
	if _, isErr, _ := call(readKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"x.txt","text":"x"}`); !isErr {
		t.Fatal("attaching needs notes:write")
	}
	if _, isErr, _ := call(agentKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"x.txt","text":"x","data":"eA=="}`); !isErr {
		t.Fatal("text and data together must be refused")
	}
	// Someone else's note: not found
	_, otherToken := newTestUser(t, store, "fremd@example.com")
	otherClaims, _ := auth.ValidateToken(testJWTSecret, otherToken)
	otherKey, _ := store.CreateAPIKey(otherClaims.UserID, "Fremd", []string{"notes:read"})
	if _, isErr, _ := call(otherKey.RawKey, "read_note_file", `{"noteId":"`+doc.ID+`","bulletId":"`+logBullet+`"}`); !isErr {
		t.Fatal("a stranger must not read the file")
	}
	// Attachments switched off
	off := false
	srv.cfg.Media.Files = &off
	if _, isErr, _ := call(agentKey.RawKey, "add_note_file", `{"noteId":"`+doc.ID+`","name":"y.txt","text":"y"}`); !isErr {
		t.Fatal("attachments off must refuse add_note_file")
	}
}
