package collab

import "testing"

func intp(i int) *int { return &i }

// Marked lines and the dragged height are props like lang: set and checked through set_props and insert,
// and a code block's marks never point past its last line.
func TestLinesAndHeightProps(t *testing.T) {
	d := NewDoc()
	k, _ := KeyBetween("", "")
	code := "eins\nzwei\ndrei\nvier\nfünf"
	_, res := Apply(d, Op{OpID: "i", Kind: OpInsert, BlockID: "c", ParentID: str(""), OrderKey: k, Type: "code", Content: &code,
		Props: &Props{Lines: "4-9, 2", Height: 5}}, anna, Env{})
	if res.Status != StatusApplied {
		t.Fatalf("insert: %+v", res)
	}
	if p := d.Blocks["c"].Props; p.Lines != "2,4-5" || p.Height != 60 {
		t.Fatalf("insert normalizes and clamps: %+v", p)
	}
	if _, res := Apply(d, Op{OpID: "bad", Kind: OpSetProps, BlockID: "c", Patch: &PropsPatch{Lines: str("5-3")}}, anna, Env{}); res.Status != StatusRejected || res.Reason != "invalid_lines" {
		t.Fatalf("invalid lines: %+v", res)
	}
	effects, _ := Apply(d, Op{OpID: "p", Kind: OpSetProps, BlockID: "c", Patch: &PropsPatch{Lines: str("1,3"), Height: intp(320)}}, anna, Env{})
	if p := d.Blocks["c"].Props; p.Lines != "1,3" || p.Height != 320 || len(effects) != 1 {
		t.Fatalf("set_props: %+v %d", p, len(effects))
	}
	// The text gets shorter: marks beyond its last line go, in the same operation
	short := "eins\nzwei"
	effects, res = Apply(d, Op{OpID: "s", Kind: OpSetContent, BlockID: "c", BaseVersion: 1, Content: &short}, anna, Env{})
	if res.Status != StatusApplied || d.Blocks["c"].Props.Lines != "1" || len(effects) != 2 || effects[1].Kind != OpSetProps {
		t.Fatalf("set_content clamps: %+v %+v", d.Blocks["c"].Props, effects)
	}
	// Replaying the effects reproduces the state
	replay := NewDoc()
	_, _ = Apply(replay, Op{OpID: "i", Kind: OpInsert, BlockID: "c", ParentID: str(""), OrderKey: k, Type: "code", Content: &code,
		Props: &Props{Lines: "4-9, 2", Height: 5}}, anna, Env{})
	_, _ = Apply(replay, Op{OpID: "p", Kind: OpSetProps, BlockID: "c", Patch: &PropsPatch{Lines: str("1,3"), Height: intp(320)}}, anna, Env{})
	for _, e := range effects {
		replay.ApplyEffect(e)
	}
	if replay.Blocks["c"].Props != d.Blocks["c"].Props {
		t.Fatalf("replay: %+v vs %+v", replay.Blocks["c"].Props, d.Blocks["c"].Props)
	}
	// A file bullet's marks are not tied to a text it holds
	file := "[log.txt](media:med_1)"
	k2, _ := KeyBetween(k, "")
	if _, res := Apply(d, Op{OpID: "f", Kind: OpInsert, BlockID: "f", ParentID: str(""), OrderKey: k2, Type: "file", Content: &file,
		Props: &Props{Lines: "120-130"}}, anna, Env{}); res.Status != StatusApplied || d.Blocks["f"].Props.Lines != "120-130" {
		t.Fatalf("file marks: %+v %+v", res, d.Blocks["f"].Props)
	}
	if _, res := Apply(d, Op{OpID: "f2", Kind: OpInsert, BlockID: "g", ParentID: str(""), OrderKey: k2 + "V", Props: &Props{Lines: "x"}}, anna, Env{}); res.Status != StatusRejected {
		t.Fatalf("invalid lines on insert: %+v", res)
	}
}
