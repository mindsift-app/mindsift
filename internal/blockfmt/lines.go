package blockfmt

import (
	"sort"
	"strconv"
	"strings"
)

// Marked lines of a code block or of an attached file's preview (the block property Lines): 1-based
// line numbers and ranges, written "3-5,12". Normalized they are sorted, overlapping and touching ranges
// merged, a range of one line written as its number. The same rules run in the app (lib/lineRanges.ts).

const (
	// MaxLineRanges: ranges a bullet may mark
	MaxLineRanges = 20
	// MaxMarkedLine: the last line that can be marked; the file preview reads no further (200,000 lines)
	MaxMarkedLine = 200_000
	// maxLinesText: length of the stored text (20 ranges of two six-digit numbers and their commas)
	maxLinesText = 400
)

// LineRange is one marked range, From <= To, both 1-based.
type LineRange struct{ From, To int }

// ParseLines reads a Lines text ("3-5,12", spaces allowed) into normalized ranges. ok is false for
// anything else: a number below 1 or above MaxMarkedLine, a range backwards, more than MaxLineRanges
// ranges after merging. "" is no marks.
func ParseLines(s string) (ranges []LineRange, ok bool) {
	s = strings.TrimSpace(s)
	if s == "" {
		return nil, true
	}
	if len(s) > maxLinesText {
		return nil, false
	}
	for _, part := range strings.Split(s, ",") {
		part = strings.TrimSpace(part)
		from, to, isRange := strings.Cut(part, "-")
		a, err := strconv.Atoi(strings.TrimSpace(from))
		if err != nil {
			return nil, false
		}
		b := a
		if isRange {
			if b, err = strconv.Atoi(strings.TrimSpace(to)); err != nil {
				return nil, false
			}
		}
		if a < 1 || b < a || b > MaxMarkedLine {
			return nil, false
		}
		ranges = append(ranges, LineRange{a, b})
	}
	ranges = mergeLines(ranges)
	if len(ranges) > MaxLineRanges {
		return nil, false
	}
	return ranges, true
}

// mergeLines sorts ranges and merges overlapping and touching ones.
func mergeLines(ranges []LineRange) []LineRange {
	sort.Slice(ranges, func(i, j int) bool { return ranges[i].From < ranges[j].From })
	out := ranges[:0]
	for _, r := range ranges {
		if n := len(out); n > 0 && r.From <= out[n-1].To+1 {
			out[n-1].To = max(out[n-1].To, r.To)
			continue
		}
		out = append(out, r)
	}
	return out
}

// FormatLines writes ranges as a Lines text.
func FormatLines(ranges []LineRange) string {
	parts := make([]string, len(ranges))
	for i, r := range ranges {
		parts[i] = strconv.Itoa(r.From)
		if r.To != r.From {
			parts[i] += "-" + strconv.Itoa(r.To)
		}
	}
	return strings.Join(parts, ",")
}

// NormalizeLines is ParseLines followed by FormatLines.
func NormalizeLines(s string) (string, bool) {
	r, ok := ParseLines(s)
	if !ok {
		return "", false
	}
	return FormatLines(r), true
}

// ClampLines drops the parts of the ranges in s that lie beyond line last (a code block that got
// shorter). s must be normalized.
func ClampLines(s string, last int) string {
	ranges, ok := ParseLines(s)
	if !ok {
		return ""
	}
	out := ranges[:0]
	for _, r := range ranges {
		if r.From > last {
			break
		}
		r.To = min(r.To, last)
		out = append(out, r)
	}
	return FormatLines(out)
}

// CountLines: the lines of a code block's text (an empty text is one empty line).
func CountLines(text string) int {
	return strings.Count(text, "\n") + 1
}

// Height of a code block or file preview the user dragged (block property Height, CSS pixels): 0 is
// the automatic height, anything else is kept between MinBlockHeight and MaxBlockHeight.
const (
	MinBlockHeight = 60
	MaxBlockHeight = 4000
)

// ClampHeight keeps a Height in its bounds (0 and below: automatic).
func ClampHeight(h int) int {
	if h <= 0 {
		return 0
	}
	return min(max(h, MinBlockHeight), MaxBlockHeight)
}

// LinesFragment writes ranges as the fragment of a file link: "L3-L5,L12" (GitHub's form, one range
// after another).
func LinesFragment(s string) string {
	ranges, ok := ParseLines(s)
	if !ok || len(ranges) == 0 {
		return ""
	}
	parts := make([]string, len(ranges))
	for i, r := range ranges {
		parts[i] = "L" + strconv.Itoa(r.From)
		if r.To != r.From {
			parts[i] += "-L" + strconv.Itoa(r.To)
		}
	}
	return strings.Join(parts, ",")
}

// ParseLinesFragment reads a file link's fragment ("L3-L5,L12", also "L3-5") back into a Lines text;
// "" when it is none.
func ParseLinesFragment(frag string) string {
	if len(frag) < 2 || (frag[0] != 'L' && frag[0] != 'l') {
		return ""
	}
	s := strings.NewReplacer("L", "", "l", "").Replace(frag)
	if norm, ok := NormalizeLines(s); ok {
		return norm
	}
	return ""
}
