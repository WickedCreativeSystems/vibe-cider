// A variety book: several puzzle types in one book, one section per type, in
// a fixed order, numbered 1..N straight through, with every answer at the back.
// The renderer already draws each page and each answer by the puzzle's own
// kind, so a variety book is only a matter of building the sections and
// joining them. Added 2026-12-09 as part of what the $19 buys.
import { generateBook } from "./book.js";
import { generateSudokuBook, generateSudokuBookAsync } from "./sudoku.js";
import { generateMazeBook } from "./maze.js";
import { generateCrissCrossBook } from "./crisscross.js";
import { generateCrosswordBook } from "./crossword.js";
import { gridBound } from "./gridbound.js";

export const VARIETY_ORDER = ["wordsearch", "sudoku", "maze", "crisscross", "crossword"];
// What each section is called on its pages, in front of the puzzle's own
// title: "Sudoku · Easy", "Word Search · Animals".
export const VARIETY_LABEL = {
  wordsearch: "Word Search",
  sudoku: "Sudoku",
  maze: "Maze",
  crisscross: "Fill-In",
  crossword: "Crossword",
};
export const WORD_KINDS = new Set(["wordsearch", "crisscross", "crossword"]);
export const VARIETY_MIN_KINDS = 2;

// The ticked types, in book order, whatever order they were ticked in.
export function varietyKinds(kinds = []) {
  const want = new Set(kinds);
  return VARIETY_ORDER.filter((k) => want.has(k));
}

// `count` puzzles shared as evenly as they go: the earlier sections take the
// remainder. A type that gets none is left out.
export function splitCount(count, kinds) {
  const list = varietyKinds(kinds);
  const base = Math.floor(count / list.length);
  const extra = count % list.length;
  return list.map((kind, i) => ({ kind, count: base + (i < extra ? 1 : 0) })).filter((x) => x.count > 0);
}

// One section's settings. Each section is graded over its own length, so a
// graded variety book runs easy to hard inside every section. Sudoku is 9×9
// and the word search grid sizes itself: the type-only knobs are not shown
// for a variety book.
function sectionSettings(s, kind, count) {
  return { ...s, kind, count, gradeCount: count, size: kind === "sudoku" ? 9 : null, largePrint: false, seed: `${s.seed}|${kind}` };
}

function makeSection(s, kind, count, builtinClues) {
  const o = sectionSettings(s, kind, count);
  if (kind === "sudoku") return generateSudokuBook(o);
  if (kind === "maze") return generateMazeBook(o);
  if (kind === "crisscross") return generateCrissCrossBook(o);
  if (kind === "crossword") return generateCrosswordBook({ ...o, builtinClues });
  return generateBook(o);
}

function join(sections) {
  const puzzles = [];
  const warnings = [];
  for (const { kind, book } of sections) {
    for (const w of book.warnings) warnings.push(`${VARIETY_LABEL[kind]}: ${w}`);
    for (const p of book.puzzles) {
      puzzles.push({ ...p, kind: p.kind ?? kind, section: kind, index: puzzles.length + 1, title: `${VARIETY_LABEL[kind]} · ${p.title}` });
    }
  }
  return { kind: "variety", puzzles, warnings };
}

// s: settings() with s.kinds (the ticked types) and s.count the whole book.
export function generateVarietyBook(s, { builtinClues = {} } = {}) {
  return join(splitCount(s.count, s.kinds).map(({ kind, count }) => ({ kind, book: makeSection(s, kind, count, builtinClues) })));
}

// The same book, with sudoku built in the background so a long expert
// section can report progress. onProgress(done, total) counts every puzzle.
export async function generateVarietyBookAsync(s, { builtinClues = {}, onProgress = null } = {}) {
  const plan = splitCount(s.count, s.kinds);
  const total = plan.reduce((a, x) => a + x.count, 0);
  const sections = [];
  let done = 0;
  for (const { kind, count } of plan) {
    let book;
    if (kind === "sudoku") {
      book = await generateSudokuBookAsync(sectionSettings(s, kind, count), (d) => onProgress?.(done + d, total));
    } else {
      book = makeSection(s, kind, count, builtinClues);
      await new Promise((r) => setTimeout(r, 0));
    }
    done += count;
    onProgress?.(done, total);
    sections.push({ kind, book });
  }
  return join(sections);
}

// The first puzzle of every section, numbered as it will be in the book: what
// the preview shows and what the cover draws from.
export function varietySample(s, { builtinClues = {} } = {}) {
  const puzzles = [];
  const warnings = [];
  let start = 1;
  for (const { kind, count } of splitCount(s.count, s.kinds)) {
    // One puzzle, graded over the section's real length (gradeCount), so it
    // is the section's real first puzzle and not a one-puzzle book's.
    const o = { ...sectionSettings(s, kind, count), count: 1 };
    const first = kind === "sudoku" ? generateSudokuBook(o)
      : kind === "maze" ? generateMazeBook(o)
      : kind === "crisscross" ? generateCrissCrossBook(o)
      : kind === "crossword" ? generateCrosswordBook({ ...o, builtinClues })
      : generateBook(o);
    for (const w of first.warnings) warnings.push(`${VARIETY_LABEL[kind]}: ${w}`);
    const p = first.puzzles[0];
    if (p) puzzles.push({ ...p, kind: p.kind ?? kind, section: kind, index: start, title: `${VARIETY_LABEL[kind]} · ${p.title}` });
    start += count;
  }
  return { kind: "variety", puzzles, warnings };
}

// The biggest letter grid any section can hold (see gridbound.js).
export function varietyGridBound(s) {
  let most = 0;
  for (const kind of varietyKinds(s.kinds)) most = Math.max(most, gridBound({ ...s, kind, size: null }));
  return most;
}
