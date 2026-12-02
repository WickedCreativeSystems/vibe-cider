// Christmas CVC bingo: 5 × 5 boards, one to a page, with a free square in
// the middle, and calling cards (a picture above its word) to cut apart and
// draw from a hat. Each board holds 24 of the 26 words in its own order.
// Board 1 is always the same board, whatever the count printed: 30 boards
// now and 40 later are the same 30 and 10 more. The pictures are color
// pictures made with an image model (scripts/bingo-pictures.mjs), one per word
// plus a tree for the free square, holly at the garland's ends, and a
// snowman and a penguin waving beside the title, in public/bingo/.
// Pure, like cards.js: the page previews it without pdf-lib.
import { PT } from "./kdp.js";
import { BLACK, GREY } from "./ink.js";
import { LABEL_PT } from "./page.js";
import { solidWord, solidUnit } from "./cards.js";

// Consonant-vowel-consonant words, each with a picture that carries one
// Christmas touch, by vowel. No two a child could take for the same word.
export const BINGO_WORDS = [
  "cat", "hat", "bag", "ham", "jam", "tag", "van", "man", // short a
  "bed", "hen", "jet", // short e
  "pig", "bib", // short i
  "box", "top", "fox", "log", "dog", "pot", // short o
  "mug", "cub", "bus", "nut", "bug", "sun", "tub", // short u
];
// Every picture the PDF embeds: the words, then the board's own pictures.
export const BINGO_PICTURES = [...BINGO_WORDS, "tree", "holly", "snowman", "penguin"];
const ALL = [...new Set(BINGO_WORDS.join(""))].join(""); // every letter, for one baseline
export const BOARD_COUNTS = [10, 20, 30, 40];
export const BOARDS_MAX = 40;
export const SHOWS = { pictures: "Pictures", words: "Words", both: "Pictures and words" };
export const PAPERS = { letter: "US Letter", a4: "A4" };
const PAGE = { letter: [8.5 * PT, 11 * PT], a4: [595.28, 841.89] };

// The board's look, in one place. Soft colors, a sweet title font, a
// rounded border of dots, and light grid lines.
export const LOOK = {
  red: [0.86, 0.27, 0.3], green: [0.26, 0.6, 0.4],
  shadow: null, // a title shadow color, or null
  grid: [0.6, 0.6, 0.6], gridWidth: 1,
  // The title in Mountains of Christmas Bold (public/fonts, Apache 2.0), one
  // letter at a time, red and green in turn and bobbing up and down. Each
  // letter's center in ems, measured from the font with fontkit.
  title: [["C", 0.3154], ["h", 0.8691], ["r", 1.3101], ["i", 1.6401], ["s", 1.9429], ["t", 2.2998], ["m", 2.8574], ["a", 3.4263], ["s", 3.7944],
    ["C", 4.5049], ["V", 5.0728], ["C", 5.6406], ["B", 6.4219], ["i", 6.7954], ["n", 7.1704], ["g", 7.6377], ["o", 8.0674]],
  titleWidth: 8.2773, titlePt: 42, bob: 1.8,
  // B I N G O, FREE: Cherry Bomb One (public/fonts, OFL), capitals 0.7 em tall.
  letterRise: 0.35, // an ornament letter's baseline below its center, in its size
};
const WHITE = [1, 1, 1];
const GOLD = [0.86, 0.64, 0.12];
const lighter = (c, k) => c.map((v) => v + (1 - v) * k);
const LETTERS = "BINGO";
export const BINGO_FOOTER = "Free bingo from tracepress.bananafest-destiny.com";
const CARD = 2.5 * PT; // a calling card, square
const CARD_COLS = 3, CARD_ROWS = 4;

// A small seeded generator, so board N is the same board every time.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `count` boards of 25 squares, read across then down; the middle is null,
// the free square. No two boards are the same.
export function makeBoards(count, words = BINGO_WORDS) {
  const next = rng(20261225);
  const seen = new Set(), boards = [];
  while (boards.length < count) {
    const a = [...words];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    const cells = a.slice(0, 24);
    cells.splice(12, 0, null);
    const key = cells.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    boards.push(cells);
  }
  return boards;
}

// A rounded rectangle as an SVG path, in pdf-lib's flipped y (y down from 0).
function roundRect(x, y, w, h, r) {
  const t = -(y + h), b = -y; // SVG y of the top and bottom edges
  return `M ${x + r} ${t} L ${x + w - r} ${t} Q ${x + w} ${t} ${x + w} ${t + r} L ${x + w} ${b - r} Q ${x + w} ${b} ${x + w - r} ${b}`
    + ` L ${x + r} ${b} Q ${x} ${b} ${x} ${b - r} L ${x} ${t + r} Q ${x} ${t} ${x + r} ${t} Z`;
}
// Points every `step` or so along a rounded rectangle's straight edges.
function dotsAround(x, y, w, h, r, step) {
  const pts = [];
  const run = (x1, y1, x2, y2) => { const n = Math.max(1, Math.round(Math.hypot(x2 - x1, y2 - y1) / step)); for (let i = 0; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]); };
  run(x + r, y + h, x + w - r, y + h); run(x + w, y + h - r, x + w, y + r); run(x + w - r, y, x + r, y); run(x, y + r, x, y + h - r);
  return pts;
}
const frame = (x, y, w, h, width, color) => [
  { kind: "line", x1: x, y1: y, x2: x + w, y2: y, width, color }, { kind: "line", x1: x + w, y1: y, x2: x + w, y2: y + h, width, color },
  { kind: "line", x1: x + w, y1: y + h, x2: x, y2: y + h, width, color }, { kind: "line", x1: x, y1: y + h, x2: x, y2: y, width, color },
];
// A picture `size` square, centered on (cx, cy).
const picture = (name, cx, cy, size) => ({ kind: "image", name, x: cx - size / 2, y: cy - size / 2, w: size, h: size });

// `boards`: how many. `show`: what a square holds (SHOWS). Boards come first,
// then the calling cards.
export function planBingo({ boards = 30, show = "pictures", paper = "letter" } = {}) {
  const [W, H] = PAGE[paper] ?? PAGE.letter;
  const n = Math.max(1, Math.min(BOARDS_MAX, Math.round(Number(boards)) || 30));
  const side = Math.min(7.25 * PT, W - PT); // the grid, square, with 0.5" each side at least
  const cell = side / 5;
  const left = (W - side) / 2;
  const titleY = H - 0.5 * PT - 26; // the title's baseline (its capitals are 0.7 em tall)
  // B I N G O on five ornaments, each hanging from its own swoop of a garland
  // strung along the top of the grid.
  const stringY = titleY - 20, dip = 12;
  const ball = Math.min(30, cell * 0.3); // an ornament's radius
  const ballY = stringY - dip - 11 - ball; // an ornament's center
  const gridTop = ballY - ball - 12;
  // Squares a little taller than wide, to fill the page down to 0.5" and the footer.
  const cellH = Math.min(cell * 1.2, (gridTop - 0.5 * PT - 20) / 5);
  const geom = { width: W, height: H, left, side, cell, cellH, titleY, stringY, dip, ball, ballY, gridTop, bottom: gridTop - 5 * cellH };
  const pages = makeBoards(n).map((cells, i) => ({ board: i + 1, of: n, cells }));
  // The calling cards: 2.5" squares, twelve to a sheet, centered.
  const per = CARD_COLS * CARD_ROWS;
  const cards = { x0: (W - CARD_COLS * CARD) / 2, y0: (H - CARD_ROWS * CARD) / 2 };
  for (let i = 0; i < BINGO_WORDS.length; i += per) pages.push({ cards: BINGO_WORDS.slice(i, i + per) });
  const showing = SHOWS[show] ? show : "pictures";
  const wordUnit = solidUnit(BINGO_WORDS, cell * 0.72, showing === "both" ? cellH * 0.22 : cellH * 0.4);
  const cardUnit = solidUnit(BINGO_WORDS, CARD * 0.7, CARD * 0.2);
  return { geom, show: showing, paper, pages, cards, wordUnit, cardUnit };
}

function cardsPage(plan, page, licensed) {
  const { geom, cards: { x0, y0 }, cardUnit } = plan;
  const { width: W, height: H } = geom;
  const out = [];
  const top = y0 + CARD_ROWS * CARD;
  out.push({ kind: "text", text: "Calling cards: cut apart, then draw one at a time and read it out.", x: W / 2, y: top + (H - top) / 2 - 4, size: 10, font: "regular", color: GREY });
  page.cards.forEach((word, k) => {
    const x = x0 + (k % CARD_COLS) * CARD, y = top - (Math.floor(k / CARD_COLS) + 1) * CARD;
    out.push(...frame(x + 9, y + 9, CARD - 18, CARD - 18, 1.5, k % 2 ? LOOK.green : LOOK.red));
    out.push(picture(word, x + CARD / 2, y + CARD * 0.6, CARD * 0.56));
    out.push(...solidWord(word, x + CARD / 2, y + CARD * 0.18, cardUnit, Math.max(2, cardUnit * 0.16), BLACK, ALL));
  });
  // Cut lines, dashed, between and around the cards on the sheet.
  const rows = Math.ceil(page.cards.length / CARD_COLS);
  const cols = Math.min(CARD_COLS, page.cards.length);
  for (let r = 0; r <= rows; r++) {
    const y = top - r * CARD, w = (r === rows && page.cards.length % CARD_COLS ? page.cards.length % CARD_COLS : cols) * CARD;
    out.push({ kind: "line", x1: x0, y1: y, x2: x0 + Math.max(w, r < rows ? cols * CARD : w), y2: y, width: 0.75, color: GREY, dash: [4, 3] });
  }
  for (let c = 0; c <= cols; c++) {
    const full = page.cards.length % CARD_COLS === 0 || c <= page.cards.length % CARD_COLS ? rows : rows - 1;
    out.push({ kind: "line", x1: x0 + c * CARD, y1: top, x2: x0 + c * CARD, y2: top - full * CARD, width: 0.75, color: GREY, dash: [4, 3] });
  }
  if (!licensed) out.push({ kind: "text", text: BINGO_FOOTER, x: W / 2, y: y0 / 2 - LABEL_PT / 2, size: LABEL_PT + 1, font: "regular", color: GREY });
  return out;
}

export function bingoInk(plan, page, { licensed = false } = {}) {
  if (page.cards) return cardsPage(plan, page, licensed);
  const { geom, show, wordUnit } = plan;
  const { width: W, left, side, cell, cellH, titleY, stringY, dip, ball, ballY, gridTop, bottom } = geom;
  const { red: RED, green: GREEN, titlePt: TITLE_PT } = LOOK;
  const out = [];
  // The title, a snowman waving from the left and a penguin from the right.
  const titleW = LOOK.titleWidth * TITLE_PT, x0 = W / 2 - titleW / 2;
  LOOK.title.forEach(([text, em], k) => {
    const color = k % 2 ? GREEN : RED, x = x0 + em * TITLE_PT, y = titleY + (k % 2 ? -LOOK.bob : LOOK.bob);
    if (LOOK.shadow) out.push({ kind: "text", text, x: x + 1.4, y: y - 1.4, size: TITLE_PT, font: "title", color: LOOK.shadow });
    out.push({ kind: "text", text, x, y, size: TITLE_PT, font: "title", color });
  });
  const titleHalf = titleW / 2 + 40; // half the title and a gap
  out.push(picture("snowman", W / 2 - titleHalf, titleY + 9, 66));
  out.push(picture("penguin", W / 2 + titleHalf, titleY + 9, 66));
  // The garland: one swoop a column, pinned with gold between columns and
  // holly at the ends, with a light halfway down each side of a swoop.
  const swoops = Array.from({ length: 5 }, (_, c) => { const x = left + c * cell; return `M ${x} 0 Q ${x + cell / 2} ${2 * dip} ${x + cell} 0`; });
  out.push({ kind: "outline", paths: swoops, x: 0, y: stringY, scale: 1, width: 2, color: GREEN });
  for (let c = 0; c < 5; c++) for (const t of [0.22, 0.78]) {
    const x = left + (c + t) * cell, y = stringY - 2 * dip * t * (1 - t) * 2; // on the swoop
    out.push({ kind: "dot", x, y: y - 3, r: 3.6, color: (c + (t > 0.5)) % 2 ? RED : GOLD });
  }
  for (let c = 1; c < 5; c++) out.push({ kind: "dot", x: left + c * cell, y: stringY, r: 3.2, color: GOLD });
  for (const x of [left, left + side]) out.push(picture("holly", x, stringY + 2, 34));
  // The ornaments, red and green in turn, each with a gold cap, a shine and
  // its letter in white.
  for (let c = 0; c < 5; c++) {
    const cx = left + c * cell + cell / 2, color = c % 2 ? GREEN : RED;
    const hook = stringY - dip;
    out.push({ kind: "line", x1: cx, y1: hook, x2: cx, y2: ballY + ball + 6, width: 1.25, color: GOLD });
    out.push({ kind: "dot", x: cx, y: ballY, r: ball, color });
    out.push({ kind: "rect", x: cx - ball * 0.28, y: ballY + ball - 2, w: ball * 0.56, h: 8, color: GOLD });
    out.push({ kind: "dot", x: cx - ball * 0.56, y: ballY + ball * 0.56, r: ball * 0.13, color: lighter(color, 0.45) });
    out.push({ kind: "dot", x: cx - ball * 0.78, y: ballY + ball * 0.28, r: ball * 0.06, color: lighter(color, 0.45) });
    const size = ball * 1.2;
    out.push({ kind: "text", text: LETTERS[c], x: cx, y: ballY - size * LOOK.letterRise, size, font: "letters", color: WHITE });
  }
  // The squares, under the grid lines so a picture never covers a line.
  const sw = Math.max(2, wordUnit * 0.16); // words a little bolder than on a card: read from a desk
  page.cells.forEach((word, i) => {
    const cx = left + (i % 5) * cell + cell / 2;
    const cy = gridTop - Math.floor(i / 5) * cellH - cellH / 2;
    if (word === null) {
      out.push(picture("tree", cx, cy + cellH * 0.1, Math.min(cell, cellH) * 0.66));
      out.push({ kind: "text", text: "FREE", x: cx, y: cy - cellH * 0.4, size: cell * 0.16, font: "letters", color: RED });
      return;
    }
    if (show === "pictures") out.push(picture(word, cx, cy, Math.min(cell, cellH) * 0.86));
    else if (show === "words") out.push(...solidWord(word, cx, cy, wordUnit, sw, BLACK, ALL));
    else {
      out.push(picture(word, cx, cy + cellH * 0.12, Math.min(cell * 0.7, cellH * 0.6)));
      out.push(...solidWord(word, cx, cy - cellH * 0.32, wordUnit, sw, BLACK, ALL));
    }
  });
  // The grid, then the frame, red inside green.
  for (let k = 1; k < 5; k++) {
    out.push({ kind: "line", x1: left + k * cell, y1: bottom, x2: left + k * cell, y2: gridTop, width: LOOK.gridWidth, color: LOOK.grid });
    out.push({ kind: "line", x1: left, y1: bottom + k * cellH, x2: left + side, y2: bottom + k * cellH, width: LOOK.gridWidth, color: LOOK.grid });
  }
  // The border: the grid's edge, a rounded band in green, and red dots along it.
  out.push(...frame(left, bottom, side, gridTop - bottom, LOOK.gridWidth, LOOK.grid));
  const pad = 9, rr = 14, bx = left - pad, by = bottom - pad, bw = side + 2 * pad, bh = gridTop - bottom + 2 * pad;
  out.push({ kind: "outline", paths: [roundRect(bx, by, bw, bh, rr)], x: 0, y: 0, scale: 1, width: 6, color: GREEN });
  out.push(...dotsAround(bx, by, bw, bh, rr, 16).map(([x, y], k) => ({ kind: "dot", x, y, r: 2.2, color: k % 2 ? WHITE : lighter(RED, 0.15) })));
  out.push({ kind: "text", text: `Board ${page.board}`, x: left + 24, y: bottom - 20, size: 9, font: "regular", color: GREY });
  if (!licensed) out.push({ kind: "text", text: BINGO_FOOTER, x: W / 2, y: bottom - 20, size: LABEL_PT + 1, font: "regular", color: GREY });
  return out;
}
