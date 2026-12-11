// Raw portrait footage for the house channel: the Christmas word list page,
// its button into the tool, and a free Christmas word search book made from
// that list on a phone-sized screen, then pages of the PDF it actually made.
//
//   FFMPEG=/path/to/ffmpeg node scripts/footage-christmas-list.mjs
//     → public/media/christmas-word-search-from-the-word-list.mp4 (the .json beside it is hand-written)
import { execFileSync } from "node:child_process";
import { shoot } from "./footage-lib.mjs";

await shoot("christmas-word-search-from-the-word-list", async ({ page, wait, tap, scrollTo, download, start, png, show, ring }) => {
  await page.goto("https://puzzlepress.bananafest-destiny.com/word-lists/christmas", { waitUntil: "networkidle" });
  await start();
  await wait(1800);

  // The list itself, then the puzzle the page makes from it.
  await scrollTo("ul.words", "start");
  await wait(2600);
  await scrollTo("ul.wl", "center");
  await wait(2200);
  // The button under "Turn it into a book" opens the tool with Christmas picked.
  await page.locator('a.btn:has-text("free")').evaluate((el) => el.scrollIntoView({ behavior: "smooth", block: "center" }));
  await wait(1600);
  await tap('a.btn:has-text("free")');
  await page.waitForURL(/theme=christmas/);
  await page.waitForSelector(".grid div");
  await ring();
  await wait(1800);
  await scrollTo(".themes input[value='christmas']", "center");
  await wait(1800);

  await scrollTo("#download", "center");
  const pdf = await download("#download", "book.pdf");
  const pages = +execFileSync("pdfinfo", [pdf]).toString().match(/Pages:\s+(\d+)/)[1];
  const text = execFileSync("pdftotext", ["-layout", pdf, "-"]).toString().split("\f");
  const firstPuzzle = text.findIndex((t) => /Puzzle 1\b/.test(t)) + 1;
  // The page after the "Solutions" divider holds puzzle 1's answer.
  const firstSolution = text.findIndex((t) => /^\s*Solutions\b/.test(t)) + 2;
  if (firstSolution < 2 || !/Puzzle 1\b/.test(text[firstSolution - 1])) throw new Error(`no solution page for puzzle 1 (got ${firstSolution})`);
  console.log(`pages ${pages}, puzzle 1 on page ${firstPuzzle}, its solution on page ${firstSolution}`);
  await page.locator("#status").scrollIntoViewIfNeeded();
  await wait(1800);
  // The free cover opens the price dialog by itself; let it show, then close it.
  const cover = await download("#downloadCover", "cover.pdf");
  await wait(2200);
  await page.keyboard.press("Escape");
  await wait(800);

  await show(png(pdf, firstPuzzle, 150), 2800);
  await show(png(pdf, firstSolution, 150), 2400);
  await show(png(cover, 1, 110), 3000, 96);
});
