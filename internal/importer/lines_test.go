package importer

import (
	"archive/zip"
	"testing"
)

// Marked lines come back from Markdown: in a code fence's info ("```yaml {3-5,12}") and as the fragment
// of a file link (media:… or a path in an archive).
func TestMarkdownMarkedLines(t *testing.T) {
	blocks := MarkdownToBlocks("```yaml {3-5, 12}\na: 1\n```\n\n- Liste\n  ```go {2}\n  x\n  y\n  ```\n\n```{1}\nplain\n```")
	if len(blocks) != 4 {
		t.Fatalf("blocks: %+v", blocks)
	}
	if b := blocks[0]; b.Type != "code" || b.Lang != "yaml" || b.Lines != "3-5,12" {
		t.Fatalf("top-level fence: %+v", b)
	}
	if b := blocks[2]; b.Type != "code" || b.Lang != "go" || b.Lines != "2" {
		t.Fatalf("fence in a list: %+v", b)
	}
	if b := blocks[3]; b.Lang != "" || b.Lines != "1" {
		t.Fatalf("fence without language: %+v", b)
	}
	if lang, lines := fenceInfo("bash"); lang != "bash" || lines != "" {
		t.Fatalf("plain fence: %q %q", lang, lines)
	}

	media := map[string]*zip.File{"media:med_ab12": {}, "attachments/nginx.log": {}}
	if key, caption, _, lines := mediaKey("[nginx.log](media:med_ab12#L3-L5,L12)", "", media); key != "media:med_ab12" || caption != "nginx.log" || lines != "3-5,12" {
		t.Fatalf("media link: %q %q %q", key, caption, lines)
	}
	if key, _, _, lines := mediaKey("![nginx.log](../attachments/nginx.log#L7)", "notes", media); key != "attachments/nginx.log" || lines != "7" {
		t.Fatalf("archive path: %q %q", key, lines)
	}
}
