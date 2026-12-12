// Reads the studio mailbox (app/mailbox/): mail sent to
// hello@puzzlepress.bananafest-destiny.com and hello@tracepress.bananafest-destiny.com.
// Usage: node app/scripts/mailbox.mjs            list every message kept (90 days)
//        node app/scripts/mailbox.mjs <n>        print message n from that list
//        node app/scripts/mailbox.mjs <n> --raw  the whole raw message, headers and all
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const creds = readFileSync(fileURLToPath(new URL("../../.git-credentials", import.meta.url)), "utf8");
const get = (name) => (creds.match(new RegExp(`^${name}=(.*)$`, "m")) || [])[1]?.trim().replace(/^"|"$/g, "");
const TOKEN = get("CLOUDFLARE_API_TOKEN");
const ACCOUNT = get("CLOUDFLARE_ACCOUNT_ID");
const NS = JSON.parse(
  readFileSync(fileURLToPath(new URL("../mailbox/wrangler.jsonc", import.meta.url)), "utf8").replace(/^\s*\/\/.*$/gm, ""),
).kv_namespaces[0].id;
const base = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/storage/kv/namespaces/${NS}`;
const auth = { Authorization: `Bearer ${TOKEN}` };

async function list() {
  const keys = [];
  let cursor = "";
  do {
    const r = await (await fetch(`${base}/keys?limit=1000${cursor ? `&cursor=${cursor}` : ""}`, { headers: auth })).json();
    if (!r.success) throw new Error(JSON.stringify(r.errors));
    keys.push(...r.result);
    cursor = r.result_info?.cursor || "";
  } while (cursor);
  return keys.sort((a, b) => a.name.localeCompare(b.name));
}

// Plain text body of a simple message: the first text/plain part, decoded
// from quoted-printable or base64 when the part says so. Good enough for
// confirmation mail; use --raw for anything odd.
function textOf(raw) {
  const boundary = (raw.match(/boundary="?([^";\r\n]+)"?/i) || [])[1];
  const parts = boundary ? raw.split(`--${boundary}`) : [raw];
  const pick = parts.find((p) => /content-type:\s*text\/plain/i.test(p)) || parts.find((p) => /content-type:\s*text\/html/i.test(p)) || raw;
  const split = pick.search(/\r?\n\r?\n/);
  const head = pick.slice(0, split);
  let body = pick.slice(split).trim();
  if (/content-transfer-encoding:\s*base64/i.test(head)) body = Buffer.from(body.replace(/\s+/g, ""), "base64").toString("utf8");
  else if (/content-transfer-encoding:\s*quoted-printable/i.test(head))
    body = Buffer.from(body.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), "latin1").toString("utf8");
  if (/text\/html/i.test(head)) body = body.replace(/<a [^>]*href="([^"]+)"[^>]*>/gi, " [$1] ").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ");
  return body.replace(/\n{3,}/g, "\n\n");
}

const keys = await list();
const [arg, flag] = process.argv.slice(2);
if (!arg) {
  if (!keys.length) console.log("mailbox empty");
  keys.forEach((k, i) => {
    const m = k.metadata || {};
    console.log(`${i + 1}. ${k.name.split("|")[0]}  to ${m.to}  from ${m.from}\n   ${m.subject}`);
  });
} else {
  const k = keys[Number(arg) - 1];
  if (!k) throw new Error(`no message ${arg}; ${keys.length} kept`);
  const raw = await (await fetch(`${base}/values/${encodeURIComponent(k.name)}`, { headers: auth })).text();
  const m = k.metadata || {};
  console.log(`to ${m.to}\nfrom ${m.from}\nsubject ${m.subject}\n`);
  console.log(flag === "--raw" ? raw : textOf(raw));
}
