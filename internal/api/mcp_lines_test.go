package api

import (
	"context"
	"encoding/json"
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/auth"
	"github.com/mindsift-app/mindsift/internal/blockfmt"
	"github.com/mindsift-app/mindsift/internal/collab"
	"github.com/mindsift-app/mindsift/internal/domain"
)

// Marked lines through the MCP: set with lines on code and file bullets, shown in get_note's fence and,
// for an attached file, as the marked lines themselves under its placeholder.
func TestMCPMarkedLines(t *testing.T) {
	t.Parallel()
	srv, store, token := setupTestServer(t)
	router := srv.Router()
	claims, _ := auth.ValidateToken(testJWTSecret, token)
	call := mcpCaller(t, srv)
	agentKey, _ := store.CreateAPIKey(claims.UserID, "Agent", []string{"notes:read", "notes:write"})
	key := agentKey.RawKey
	doc, err := store.CreateDocument(claims.UserID, "", "Vorfall", "", "", []domain.DocumentBlock{{ID: "blk_t1", Type: "text", Content: "Start", Level: 0}}, nil, false)
	if err != nil {
		t.Fatal(err)
	}

	res, isErr, msg := call(key, "add_note_bullet", `{"noteId":"`+doc.ID+`","type":"code","language":"bash","text":"eins\nzwei\ndrei","lines":"3,2"}`)
	if isErr {
		t.Fatalf("code with lines: %s", msg)
	}
	codeID, _ := res["addedId"].(string)
	for _, b := range res["bullets"].([]any) {
		if m := b.(map[string]any); m["id"] == codeID && m["lines"] != "2-3" {
			t.Fatalf("bullet lines: %v", m)
		}
	}
	if _, isErr, _ := call(key, "add_note_bullet", `{"noteId":"`+doc.ID+`","text":"x","lines":"2"}`); !isErr {
		t.Fatal("lines on a text bullet must be refused")
	}
	if _, isErr, _ := call(key, "update_note_bullet", `{"noteId":"`+doc.ID+`","bulletId":"`+codeID+`","lines":"5-3"}`); !isErr {
		t.Fatal("invalid lines must be refused")
	}
	if _, isErr, msg := call(key, "update_note_bullet", `{"noteId":"`+doc.ID+`","bulletId":"`+codeID+`","lines":"1"}`); isErr {
		t.Fatalf("update lines: %s", msg)
	}
	// Markdown with a marked fence
	md, _ := json.Marshal("```yaml {2}\na: 1\nb: 2\n```")
	if _, isErr, msg := call(key, "add_note_bullet", `{"noteId":"`+doc.ID+`","markdown":`+string(md)+`}`); isErr {
		t.Fatalf("markdown fence: %s", msg)
	}

	// An attached file with marks, hidden preview: get_note shows the marked lines under its placeholder
	logID, _ := uploadedID(t, attachmentUpload(t, router, token, doc.ID, "nginx.log", []byte("eins\nzwei\ndrei\nvier\nfünf\n")).Body.Bytes())
	content := blockfmt.MediaContent(blockfmt.KindFile, logID, "nginx.log")
	parent := ""
	d, _ := srv.noteDoc(doc.ID)
	roots := d.Children("")
	k, _ := collab.KeyBetween(roots[len(roots)-1].OrderKey, "")
	if err := srv.applyNoteOpsCtx(context.Background(), claims.UserID, nil, doc.ID, []collab.Op{{OpID: "op_f", Kind: collab.OpInsert, BlockID: "blk_file",
		ParentID: &parent, OrderKey: k, Type: blockfmt.KindFile, Content: &content, Props: &collab.Props{Checked: true}}}); err != nil {
		t.Fatal(err)
	}
	if _, isErr, msg := call(key, "update_note_bullet", `{"noteId":"`+doc.ID+`","bulletId":"blk_file","lines":"2-3,5"}`); isErr {
		t.Fatalf("file lines: %s", msg)
	}
	snap, _ := store.GetDocSnapshot(doc.ID)
	for _, b := range snap.Blocks {
		if b.ID == "blk_file" && (b.Props.Lines != "2-3,5" || b.Props.Checked) {
			t.Fatalf("file props: %+v", b.Props)
		}
	}
	got, _, _ := call(key, "get_note", `{"id":"`+doc.ID+`"}`)
	text, _ := got["content"].(string)
	for _, want := range []string{"```bash {1}", "```yaml {2}", "[Datei: nginx.log, markierte Zeilen 2-3,5]", "2: zwei\n", "3: drei\n", "…\n", "5: fünf"} {
		if !strings.Contains(text, want) {
			t.Errorf("get_note lacks %q:\n%s", want, text)
		}
	}
}
