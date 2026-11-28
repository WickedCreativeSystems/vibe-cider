// Where the dots of a dotted tracing letter go.
//
// Stroking each segment with a dash pattern (the first proof, 2026-09-29)
// restarts the dot spacing at every segment and draws a retraced line twice:
// the stem of a, b, d and m came out as a doubled, uneven column of dots. So
// the dots are placed here instead. Walk each stroke in writing order, space
// dots evenly along each segment, and skip any dot that would land on top of
// one already placed for this letter, whether by a retrace, a join, or another
// stroke crossing (the bars of E starting on the stem).
import { sample } from "../glyphs/print.js";

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Points `at` fractions of the way along a polyline, by length.
function along(pts, fractions) {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + dist(pts[i - 1], pts[i]));
  const total = lens[lens.length - 1];
  let i = 1;
  return fractions.map((f) => {
    const want = f * total;
    while (i < pts.length - 1 && lens[i] < want) i++;
    const a = pts[i - 1], b = pts[i];
    const span = lens[i] - lens[i - 1] || 1;
    const t = Math.min(1, Math.max(0, (want - lens[i - 1]) / span));
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

// Dots for a glyph, in guide units, one array per stroke. `spacing` is the
// distance between dot centres in guide units. Every segment gets a dot at
// both ends, so corners and turn-backs (the top of d's stem) are marked, and
// its length is split evenly into steps as close to `spacing` as fits. A dot
// closer than `spacing * keepApart` to an earlier one is skipped.
//
// Straight segments are dotted first, curves second, and a curve is dotted
// in pieces so that its dots line up with the straight ones (Walker's wife, a
// kindergarten teacher, 2026-11-28: "the g's and the e's are weird and
// uneven"). Two things made them uneven:
//   - Where a bowl runs alongside a stem (a, d, g, q; b and p on the left; the
//     humps of n, m, h leaving their stems) the circle stays within a dot's
//     width of the stem for a third of its height, and dotting both gave a
//     ragged double column. The part of a curve that runs beside a straight
//     segment, within `hug` spacings of it and less than 30 degrees off its
//     direction, is left to that segment's dots.
//   - Where a straight segment ends on a curve (the bar of e at the left of its
//     bowl), the curve's dots were spaced from its own start and fell either
//     side of the bar's end dot, a crowd on one side and a gap on the other.
//     A curve is cut at every such point and each piece dotted evenly, so a
//     dot falls exactly there.
export function traceDots(glyph, spacing, keepApart = 0.6, hug = 0.45) {
  const placed = [];
  const lines = glyph.strokes.flat().filter((seg) => seg.type === "line");
  const ends = lines.flatMap((l) => [[l.x0, l.y0], [l.x1, l.y1]]);
  const besideLine = (p, dir) =>
    lines.some((l) => {
      if (toSegment(p, l) >= spacing * hug) return false;
      const lx = l.x1 - l.x0, ly = l.y1 - l.y0;
      const sin = Math.abs(lx * dir[1] - ly * dir[0]) / (Math.hypot(lx, ly) * Math.hypot(dir[0], dir[1]) || 1);
      return sin < 0.5;
    });
  const lists = glyph.strokes.map(() => []);
  const put = (si, p) => {
    if (placed.some((q) => dist(p, q) < spacing * keepApart)) return;
    placed.push(p);
    lists[si].push(p);
  };
  const runOf = (pts) => {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    const n = Math.max(1, Math.round(len / spacing));
    return len === 0 ? [pts[0]] : along(pts, Array.from({ length: n + 1 }, (_, k) => k / n));
  };
  for (const pass of ["line", "curve"]) {
    glyph.strokes.forEach((stroke, si) => {
      for (const seg of stroke) {
        const isCurve = seg.type === "arc";
        if ((pass === "curve") !== isCurve) continue;
        const pts = sample(seg, 360);
        if (!isCurve) {
          for (const p of runOf(pts)) put(si, p);
          continue;
        }
        // Snap the sample nearest each line end that lies on this curve to
        // that exact point; those samples are where the curve is cut.
        const cuts = new Set();
        for (const e of ends) {
          let best = -1, bd = Infinity;
          pts.forEach((p, i) => {
            const d = dist(p, e);
            if (d < bd) (bd = d), (best = i);
          });
          if (bd < 0.02 && best > 0 && best < pts.length - 1) {
            pts[best] = e;
            cuts.add(best);
          }
        }
        let run = [];
        const flush = () => {
          if (run.length) for (const p of runOf(run)) put(si, p);
          run = [];
        };
        pts.forEach((p, i) => {
          const dir = [pts[Math.min(i + 1, pts.length - 1)][0] - pts[Math.max(i - 1, 0)][0], pts[Math.min(i + 1, pts.length - 1)][1] - pts[Math.max(i - 1, 0)][1]];
          if (besideLine(p, dir)) return flush();
          run.push(p);
          if (cuts.has(i)) {
            flush();
            run.push(p);
          }
        });
        flush();
      }
    });
  }
  return lists;
}

// Distance from a point to a straight segment.
function toSegment(p, l) {
  const ax = l.x0, ay = l.y0, bx = l.x1 - ax, by = l.y1 - ay;
  const len2 = bx * bx + by * by;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - ax) * bx + (p[1] - ay) * by) / len2)) : 0;
  return Math.hypot(p[0] - ax - t * bx, p[1] - ay - t * by);
}
