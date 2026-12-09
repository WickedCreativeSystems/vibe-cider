// Variety books (src/generator/variety.js, 2026-12-09): the sections come in
// book order, share the count evenly, are numbered straight through, and the
// preview's first puzzles are the book's real first puzzles.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  VARIETY_ORDER, VARIETY_LABEL, varietyKinds, splitCount, generateVarietyBook, varietySample,
} from "../src/generator/variety.js";
import { THEMES } from "../src/generator/wordlists.js";
import { CLUES } from "../src/generator/clues.js";
import { listingText, LISTING_MAX } from "../src/ui/listing.js";
import { keywordsFor, KEYWORDS } from "../src/ui/keywords.js";

const pool = THEMES.animals ?? Object.values(THEMES)[0];
const base = (over = {}) => ({
  kind: "variety", title: "Variety", subtitle: "", seed: "v1", difficulty: "easy",
  wordsPerPuzzle: 12, pools: [pool], trim: "8.5x11", largePrint: false, ...over,
});

test("ticked types come back in book order", () => {
  assert.deepEqual(varietyKinds(["crossword", "sudoku", "wordsearch"]), ["wordsearch", "sudoku", "crossword"]);
  assert.deepEqual(varietyKinds(["nonsense", "maze"]), ["maze"]);
});

test("the count is shared evenly, earlier sections take the remainder", () => {
  assert.deepEqual(splitCount(10, ["maze", "sudoku", "wordsearch"]), [
    { kind: "wordsearch", count: 4 }, { kind: "sudoku", count: 3 }, { kind: "maze", count: 3 },
  ]);
  assert.deepEqual(splitCount(2, VARIETY_ORDER).map((x) => x.kind), ["wordsearch", "sudoku"]);
  for (const n of [2, 7, 50, 101]) for (const k of [2, 3, 4, 5]) {
    const parts = splitCount(n, VARIETY_ORDER.slice(0, k));
    assert.equal(parts.reduce((a, x) => a + x.count, 0), n, `${n}/${k}`);
    const counts = parts.map((x) => x.count);
    assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${n}/${k}`);
  }
});

test("a variety book has every section, in order, numbered 1..N", () => {
  const s = base({ kinds: ["crossword", "maze", "sudoku", "wordsearch", "crisscross"], count: 12 });
  const book = generateVarietyBook(s, { builtinClues: CLUES });
  assert.deepEqual(book.warnings, []);
  assert.equal(book.kind, "variety");
  assert.equal(book.puzzles.length, 12);
  book.puzzles.forEach((p, i) => assert.equal(p.index, i + 1));
  const order = [...new Set(book.puzzles.map((p) => p.section))];
  assert.deepEqual(order, VARIETY_ORDER);
  for (const p of book.puzzles) {
    assert.ok(p.title.startsWith(`${VARIETY_LABEL[p.section]} · `), p.title);
    assert.ok(p.kind, "each puzzle keeps a kind for the renderer");
  }
  const sudoku = book.puzzles.filter((p) => p.section === "sudoku");
  assert.equal(sudoku.length, splitCount(12, s.kinds).find((x) => x.kind === "sudoku").count);
});

test("the same settings make the same book", () => {
  const s = base({ kinds: ["sudoku", "maze"], count: 6 });
  assert.deepEqual(generateVarietyBook(s), generateVarietyBook(s));
});

test("the preview shows each section's real first puzzle and its real number", () => {
  const s = base({ kinds: ["wordsearch", "sudoku", "maze"], count: 9, difficulty: "graded" });
  const book = generateVarietyBook(s);
  const sample = varietySample(s);
  assert.deepEqual(sample.puzzles.map((p) => p.index), [1, 4, 7]);
  for (const p of sample.puzzles) {
    const real = book.puzzles.find((q) => q.index === p.index);
    assert.equal(p.section, real.section);
    assert.equal(p.title, real.title);
  }
});

test("the listing and keywords name only the sections the book has", () => {
  const b = { puzzles: 40, pages: 60, perPage: 4, notes: 2, trimLabel: "8.5 × 11 in" };
  for (const kinds of [["sudoku", "maze"], ["wordsearch", "crossword"], VARIETY_ORDER]) for (const difficulty of ["easy", "graded"]) {
    const s = base({ kinds, difficulty });
    const t = listingText(s, b), at = `${kinds} ${difficulty}`;
    assert.ok(t.length <= LISTING_MAX, at);
    assert.match(t, new RegExp(`40 puzzles of ${kinds.length} kinds`), at);
    assert.equal(/Sudoku:/.test(t), kinds.includes("sudoku"), at);
    assert.equal(/Mazes:/.test(t), kinds.includes("maze"), at);
    assert.equal(/Theme/.test(t), kinds.some((k) => k !== "sudoku" && k !== "maze"), at);
    assert.equal(/starts easy/.test(t), difficulty === "graded", at);
    const k = keywordsFor(s);
    assert.equal(k.length, KEYWORDS, at);
    assert.equal(new Set(k).size, k.length, at);
    assert.equal(k.includes("sudoku puzzles"), kinds.includes("sudoku") && k.indexOf("sudoku puzzles") < KEYWORDS, at);
    if (!kinds.includes("maze")) assert.ok(!k.includes("maze puzzles"), at);
  }
});
