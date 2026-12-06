package blockfmt

import (
	"strconv"
	"testing"
)

func TestNormalizeLines(t *testing.T) {
	for in, want := range map[string]string{
		"":                "",
		"3":               "3",
		" 12 , 3-5 ":      "3-5,12",
		"3-5,4-8,9":       "3-9",
		"5-5":             "5",
		"1-2,4":           "1-2,4",
		"200000":          "200000",
		"7,6,5":           "5-7",
		"10-12,1-3,11-20": "1-3,10-20",
	} {
		if got, ok := NormalizeLines(in); !ok || got != want {
			t.Errorf("%q: got %q %v, want %q", in, got, ok, want)
		}
	}
	for _, bad := range []string{"0", "-1", "5-3", "a", "3-", "1,,2", "200001", "1-x"} {
		if _, ok := NormalizeLines(bad); ok {
			t.Errorf("%q accepted", bad)
		}
	}
	many := "1"
	for i := 1; i <= MaxLineRanges; i++ {
		many += "," + strconv.Itoa(1+2*i)
	}
	if _, ok := NormalizeLines(many); ok {
		t.Errorf("more than %d ranges accepted", MaxLineRanges)
	}
}

func TestClampLines(t *testing.T) {
	for _, c := range []struct {
		in   string
		last int
		want string
	}{{"3-5,12", 20, "3-5,12"}, {"3-5,12", 4, "3-4"}, {"3-5,12", 2, ""}, {"1", 1, "1"}} {
		if got := ClampLines(c.in, c.last); got != c.want {
			t.Errorf("ClampLines(%q, %d) = %q, want %q", c.in, c.last, got, c.want)
		}
	}
	if CountLines("") != 1 || CountLines("a\nb\n") != 3 {
		t.Error("CountLines")
	}
}

func TestLinesFragment(t *testing.T) {
	if got := LinesFragment("3-5,12"); got != "L3-L5,L12" {
		t.Fatalf("fragment: %q", got)
	}
	for in, want := range map[string]string{"L3-L5,L12": "3-5,12", "L3-5": "3-5", "L7": "7", "": "", "Lx": "", "top": ""} {
		if got := ParseLinesFragment(in); got != want {
			t.Errorf("ParseLinesFragment(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestClampHeight(t *testing.T) {
	if ClampHeight(-3) != 0 || ClampHeight(0) != 0 || ClampHeight(10) != MinBlockHeight || ClampHeight(300) != 300 || ClampHeight(1e6) != MaxBlockHeight {
		t.Fatal("ClampHeight")
	}
}
