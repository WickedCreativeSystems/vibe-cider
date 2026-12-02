// Makes candidate pictures for the Christmas CVC bingo with Cloudflare Workers
// AI (FLUX.1 schnell, Apache 2.0), several tries per word, into a folder to
// pick from. The picked ones go to public/bingo/<word>.jpg (scripts/bingo-pick.mjs).
// The pictures are AI-made, and the bingo page says so.
// Usage: CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… node scripts/bingo-pictures.mjs <out dir> [tries] [word …]
import { mkdirSync, writeFileSync } from "node:fs";

const STYLE = "children's picture book clipart, thick clean black outlines, flat bright colors, plain white background, centered, one subject only, full view, no text, no letters, no sparkles, no logo";

// word -> the picture, each with one Christmas touch. No two pictures a child
// could take for the same word (no dog and pup, no mug and cup).
export const SUBJECTS = {
  cat: "a cute cat wearing a red Santa hat, sitting, full body",
  hat: "a red Santa hat with white fur trim and a white pompom",
  bag: "a big red cloth bag tied at the top, full of wrapped presents peeking out",
  ham: "a glazed Christmas ham on a white plate with a sprig of holly",
  jam: "a glass jar of red strawberry jam with a lid and a red ribbon bow",
  tag: "a blank brown paper gift tag tied with red and white string and a small holly sprig",
  van: "a small blue van with a green Christmas tree tied on its roof, side view",
  man: "a gingerbread man cookie with white icing and red buttons",
  bed: "a child's bed with a red and green quilt and a Christmas stocking hanging on the end",
  hen: "a hen wearing a red knitted scarf, standing, full body",
  jet: "a white passenger jet airplane, side view, with a red ribbon bow on its tail",
  pig: "a cute pink pig wearing a red and white striped scarf, standing, full body",
  bib: "a baby bib with a small Christmas tree printed on it",
  box: "an open brown cardboard box full of shiny Christmas ornaments",
  top: "a red and green spinning top toy",
  fox: "a red fox wearing a green knitted scarf, sitting, full body",
  log: "a wooden log with a sprig of holly and a red bow on it",
  dog: "a brown dog wearing reindeer antlers headband, sitting, full body",
  pot: "a cooking pot on a stove with steam rising and a candy cane leaning on it",
  mug: "a red mug of hot cocoa with whipped cream and a candy cane",
  cub: "a white polar bear cub wearing a red Santa hat, sitting, full body",
  bus: "a plain yellow bus with a Christmas wreath on its side, side view, blank windows, no signs, no writing anywhere on the bus",
  nut: "a brown walnut in its shell with a holly leaf",
  bug: "a ladybug wearing a tiny Santa hat, top view",
  sun: "a smiling yellow sun wearing a red Santa hat",
  tub: "an old-fashioned white bathtub full of bubbles with a yellow rubber duck wearing a Santa hat",
  // Not words: the free square, the garland's ends, and beside the title.
  tree: "a green Christmas tree with red and gold ornaments and a gold star on top",
  holly: "a sprig of holly, three green leaves and red berries",
  snowman: "a cute happy snowman waving, with a red knitted scarf and a black top hat with a holly sprig, full body",
  penguin: "a cute baby penguin waving, wearing a red Santa hat and a green scarf, full body",
};

const run = async (prompt) => {
  const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/@cf/black-forest-labs/flux-1-schnell`;
  const res = await fetch(url, { method: "POST", headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify({ prompt, steps: 8 }) });
  const j = await res.json();
  if (!j.success) throw new Error(JSON.stringify(j.errors));
  return Buffer.from(j.result.image, "base64");
};

if (import.meta.url === `file://${process.argv[1]}`) {
  const [out, tries = "3", ...only] = process.argv.slice(2);
  if (!out) throw new Error("usage: node scripts/bingo-pictures.mjs <out dir> [tries] [word …]");
  mkdirSync(out, { recursive: true });
  const jobs = [];
  for (const [word, subject] of Object.entries(SUBJECTS)) {
    if (only.length && !only.includes(word)) continue;
    for (let t = 1; t <= +tries; t++) jobs.push({ word, t, prompt: `${subject}, ${STYLE}` });
  }
  let failed = 0;
  const worker = async () => {
    for (let job; (job = jobs.shift()); ) {
      try { writeFileSync(`${out}/${job.word}-${job.t}.jpg`, await run(job.prompt)); }
      catch (e) { failed++; console.error(job.word, job.t, e.message); }
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(failed ? `done, ${failed} failed` : "done");
  process.exit(failed ? 1 : 0);
}
