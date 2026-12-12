// Email Routing hands each message for hello@puzzlepress.* / hello@tracepress.*
// to this Worker. It keeps the raw message in KV for 90 days and replies to
// nobody. Read it with app/scripts/mailbox.mjs.
const KEEP_SECONDS = 90 * 24 * 3600;
const MAX_BYTES = 5 * 1024 * 1024; // sign-up mail is small; refuse anything huge

export default {
  async email(message, env) {
    if (message.rawSize > MAX_BYTES) {
      message.setReject("Message too large");
      return;
    }
    const raw = await new Response(message.raw).text();
    const when = new Date().toISOString();
    const key = `${when}|${message.to}|${crypto.randomUUID().slice(0, 8)}`;
    await env.MAIL.put(key, raw, {
      expirationTtl: KEEP_SECONDS,
      metadata: {
        from: message.from,
        to: message.to,
        subject: (message.headers.get("subject") || "").slice(0, 200),
        size: message.rawSize,
      },
    });
  },
};
