// The Christmas CVC bingo page: pick how many boards, what a square shows
// (pictures, words or both) and the paper, page through the boards and the
// calling cards as they print, download the PDF. Free with a footer line;
// the Trace Press license takes it off.
import { planBingo, bingoInk, BINGO_PICTURES, BOARD_COUNTS, SHOWS, PAPERS } from "../pdf/bingo.js";
import { getLicense, PRICE_LABEL } from "./license.js";
import { pageSvg } from "./preview.js";
import { px } from "./px.js";

const SUPPORT = "support@bananafest-destiny.com";
const $ = (id) => document.getElementById(id);
const el = { boards: $("boards"), show: $("show"), paper: $("paper"), preview: $("preview"), prev: $("prev"), next: $("next"), pageNo: $("pageNo"), download: $("download"), status: $("status"), tier: $("tier") };

for (const n of BOARD_COUNTS) el.boards.add(new Option(`${n} boards`, String(n), false, n === 30));
for (const [key, label] of Object.entries(SHOWS)) el.show.add(new Option(label, key));
for (const [key, label] of Object.entries(PAPERS)) el.paper.add(new Option(label, key));
const opts = () => ({ boards: Number(el.boards.value), show: el.show.value, paper: el.paper.value, licensed: !!getLicense() });

let pageIndex = 0;
function show() {
  const o = opts();
  const plan = planBingo(o);
  pageIndex = Math.min(pageIndex, plan.pages.length - 1);
  const page = plan.pages[pageIndex];
  const svg = pageSvg(plan.geom, null, { shapes: bingoInk(plan, page, { licensed: o.licensed }) });
  svg.setAttribute("aria-label", page.cards ? `Calling cards: ${page.cards.join(", ")}` : `Bingo board ${page.board} of ${page.of}`);
  el.preview.replaceChildren(svg);
  el.pageNo.textContent = page.cards ? `Calling cards (page ${pageIndex + 1} of ${plan.pages.length})` : `Board ${page.board} of ${page.of}`;
  el.prev.disabled = pageIndex === 0;
  el.next.disabled = pageIndex >= plan.pages.length - 1;
  el.tier.textContent = o.licensed
    ? `Unlocked for ${getLicense().email}: no footer line.`
    : `Free, with one footer line on each page. The Trace Press license (${PRICE_LABEL}, unlocked on the home page) takes it off.`;
}

for (const c of [el.boards, el.show, el.paper]) c.addEventListener("change", (e) => { if (e.isTrusted) px("bingotouched"); show(); });
el.prev.addEventListener("click", () => { pageIndex--; show(); });
el.next.addEventListener("click", () => { pageIndex++; show(); });

const bytesOf = (path) => fetch(path).then((r) => { if (!r.ok) throw new Error(`${path}: ${r.status}`); return r.arrayBuffer(); }).then((b) => new Uint8Array(b));
let renderMod = null;
const loadRender = () => (renderMod ??= Promise.all([
  import("../pdf/book.js"),
  Promise.all(["LiberationSans-Bold", "LiberationSans-Regular", "MountainsofChristmas-Bold", "CherryBombOne-Regular"].map((f) => bytesOf(`/fonts/${f}.ttf`))),
  Promise.all(BINGO_PICTURES.map((n) => bytesOf(`/bingo/${n}.jpg`))),
]).catch((err) => { renderMod = null; throw err; }));

el.download.addEventListener("click", async () => {
  px("bingodownload");
  el.download.disabled = true;
  el.status.textContent = "Making your PDF…";
  try {
    const [{ renderBingo }, [bold, regular, title, letters], pics] = await loadRender();
    const o = opts();
    const images = Object.fromEntries(BINGO_PICTURES.map((n, i) => [n, pics[i]]));
    const bytes = await renderBingo(o, { bold, regular, title, letters }, images);
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `christmas-cvc-bingo-${o.boards}-boards${o.show === "pictures" ? "" : `-${o.show === "both" ? "with-words" : "words-only"}`}${o.paper === "a4" ? "-a4" : ""}.pdf`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    px("bingomade");
    el.status.textContent = `Downloaded. Print at 100% on ${PAPERS[o.paper]}.`;
  } catch (err) {
    px("failed");
    el.status.textContent = `Could not make the PDF: ${err.message}. Reload the page and try again, or email ${SUPPORT}.`;
  } finally {
    el.download.disabled = false;
  }
});

px("bingo");
show();
