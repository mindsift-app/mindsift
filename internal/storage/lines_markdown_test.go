package storage

import (
	"strings"
	"testing"

	"github.com/mindsift-app/mindsift/internal/domain"
	"github.com/mindsift-app/mindsift/internal/importer"
)

// Marked lines survive the way through Markdown: in the code fence's info and as a file link's fragment.
func TestVaultMarkdownMarkedLinesRoundTrip(t *testing.T) {
	md := BlocksToVaultMarkdown([]domain.DocumentBlock{
		{Type: "code", Content: "a: 1\nb: 2\nc: 3", Lang: "yaml", Lines: "2-3", Level: 0},
		{Type: "bullet", Content: "Logs", Level: 0},
		{Type: "code", Content: "x\ny", Lines: "2", Level: 1},
		{Type: "file", Content: "[nginx.log](media:med_ab12)", Lines: "3-5,12", Level: 1},
	})
	for _, want := range []string{"```yaml {2-3}\n", "\t```{2}\n", "[nginx.log](media:med_ab12#L3-L5,L12)"} {
		if !strings.Contains(md, want) {
			t.Fatalf("missing %q in:\n%s", want, md)
		}
	}
	back := importer.MarkdownToBlocks(md)
	var codes []domain.DocumentBlock
	for _, b := range back {
		if b.Type == "code" {
			codes = append(codes, b)
		}
	}
	if len(codes) != 2 || codes[0].Lang != "yaml" || codes[0].Lines != "2-3" || codes[1].Lang != "" || codes[1].Lines != "2" {
		t.Fatalf("code back: %+v", codes)
	}
}

// A Markdown archive links the file without the marks' fragment, so other editors find it
func TestVaultArchiveLeavesFileMarksOut(t *testing.T) {
	md := blocksToVaultMarkdown([]domain.DocumentBlock{
		{ID: "f", Type: "file", Content: "[nginx.log](media:med_ab12)", Lines: "3-5"},
	}, func(string) string { return "attachments/med_ab12.log" })
	if !strings.Contains(md, "(attachments/med_ab12.log)") || strings.Contains(md, "#L") {
		t.Fatalf("archive link: %q", md)
	}
}
