// Christmas CVC bingo: the boards a class plays with, the cards a teacher
// calls from, and the files the page fetches to print them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import fontkit from "@pdf-lib/fontkit";
import { planBingo, bingoInk, makeBoards, BINGO_WORDS, BINGO_PICTURES, BINGO_FOOTER, BOARD_COUNTS, PAPERS, LOOK } from "../src/pdf/bingo.js";

const root = new URL("../", import.meta.url);

test("26 words, none repeated", () => {
  assert.equal(BINGO_WORDS.length, 26);
  assert.equal(new Set(BINGO_WORDS).size, 26);
});

test("each board: 24 different words around a free middle, and no two boards alike", () => {
  const boards = makeBoards(40);
  assert.equal(boards.length, 40);
  for (const b of boards) {
    assert.equal(b.length, 25);
    assert.equal(b[12], null);
    const words = b.filter((w) => w !== null);
    assert.equal(words.length, 24);
    assert.equal(new Set(words).size, 24);
    for (const w of words) assert.ok(BINGO_WORDS.includes(w), w);
  }
  assert.equal(new Set(boards.map((b) => b.join())).size, 40);
});

test("board N is the same board every time, whatever the count", () => {
  const ten = makeBoards(10), forty = makeBoards(40);
  assert.deepEqual(forty.slice(0, 10), ten);
  assert.deepEqual(makeBoards(10), ten);
});

test("the boards first, then 26 calling cards on 3 pages", () => {
  for (const n of BOARD_COUNTS) {
    const plan = planBingo({ boards: n });
    const boards = plan.pages.filter((p) => p.board), cards = plan.pages.filter((p) => p.cards);
    assert.equal(boards.length, n);
    assert.equal(cards.length, 3);
    assert.ok(plan.pages.indexOf(cards[0]) === n, "cards come after the boards");
    assert.deepEqual(cards.flatMap((p) => p.cards).sort(), [...BINGO_WORDS].sort());
  }
});

test("all ink is on the page, on both papers and every show", () => {
  for (const paper of Object.keys(PAPERS)) for (const show of ["pictures", "words", "both"]) {
    const plan = planBingo({ boards: 10, show, paper });
    const { width: W, height: H } = plan.geom;
    for (const page of plan.pages) for (const s of bingoInk(plan, page)) {
      const box = s.kind === "image" || s.kind === "rect" ? [s.x, s.y, s.x + s.w, s.y + s.h]
        : s.kind === "line" ? [Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.max(s.x1, s.x2), Math.max(s.y1, s.y2)]
        : s.kind === "dot" ? [s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r]
        : s.kind === "text" ? [s.x, s.y, s.x, s.y + s.size] : null;
      if (!box) continue;
      const where = `${paper} ${show} ${page.board ?? "cards"} ${s.kind} ${s.text ?? s.name ?? ""}`;
      assert.ok(box[0] >= 0 && box[1] >= 0 && box[2] <= W && box[3] <= H, where);
    }
  }
});

test("the footer line is on free pages and gone when licensed", () => {
  const plan = planBingo({ boards: 10 });
  for (const page of plan.pages) {
    assert.equal(bingoInk(plan, page).filter((s) => s.text === BINGO_FOOTER).length, 1);
    assert.equal(bingoInk(plan, page, { licensed: true }).filter((s) => s.text === BINGO_FOOTER).length, 0);
  }
});

test("every picture the page fetches is there", () => {
  const missing = BINGO_PICTURES.filter((n) => !existsSync(new URL(`public/bingo/${n}.jpg`, root)));
  assert.deepEqual(missing, []);
  for (const f of ["MountainsofChristmas-Bold", "CherryBombOne-Regular", "LiberationSans-Bold", "LiberationSans-Regular"])
    assert.ok(existsSync(new URL(`public/fonts/${f}.ttf`, root)), f);
});

test("the title letters sit where the font puts them", () => {
  const font = fontkit.create(readFileSync(new URL("public/fonts/MountainsofChristmas-Bold.ttf", root)));
  const text = "Christmas CVC Bingo";
  const run = font.layout(text);
  const em = font.unitsPerEm;
  let x = 0;
  const centers = [];
  run.glyphs.forEach((g, i) => {
    const adv = run.positions[i].xAdvance;
    if (text[i] !== " ") centers.push([text[i], Math.round(((x + adv / 2) / em) * 1e4) / 1e4]);
    x += adv;
  });
  assert.equal(LOOK.title.length, centers.length);
  LOOK.title.forEach(([ch, c], i) => {
    assert.equal(ch, centers[i][0]);
    assert.ok(Math.abs(c - centers[i][1]) < 0.01, `${ch} at ${c}, font says ${centers[i][1]}`);
  });
  assert.ok(Math.abs(LOOK.titleWidth - x / em) < 0.01, `width ${LOOK.titleWidth}, font says ${x / em}`);
});
