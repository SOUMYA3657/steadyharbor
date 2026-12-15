export const storageKey = "sh.logbook.v1";
export const empty = () => ({ days: {}, items: [] });
export function day(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function shift(key, amount) {
  const d = new Date(key + "T12:00:00");
  d.setDate(d.getDate() + amount);
  return day(d);
}
export function totals(book, end) {
  const within = (d) => d >= shift(end, -6) && d <= end;
  return [
    Object.keys(book.days).filter(within).length,
    book.items.filter((r) => r.kind === "Goals" && within(r.done)).length,
    book.items.reduce(
      (sum, r) => sum + (r.checks || []).filter(within).length,
      0,
    ),
    ...["Journal", "Cravings", "Milestones"].map(
      (k) => book.items.filter((r) => r.kind === k && within(r.date)).length,
    ),
  ];
}
const encode = (bytes) =>
  btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join(""));
const decode = (s) => Uint8Array.from(atob(s), (x) => x.charCodeAt(0));
const bytes = (text) => new TextEncoder().encode(text);
export async function keys(
  pass,
  salt = encode(crypto.getRandomValues(new Uint8Array(16))),
) {
  const input = await crypto.subtle.importKey(
    "raw",
    bytes(pass),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: decode(salt), iterations: 600000, hash: "SHA-256" },
    input,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { salt, key };
}
export async function encrypt(book, { salt, key }) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    bytes(JSON.stringify(book)),
  );
  return JSON.stringify({
    v: 1,
    salt,
    iv: encode(iv),
    cipher: encode(new Uint8Array(data)),
  });
}
export async function decrypt(blob, pass) {
  const box = JSON.parse(blob);
  if (box.v !== 1) throw Error("Version");
  const pair = await keys(pass, box.salt);
  const clear = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: decode(box.iv) },
    pair.key,
    decode(box.cipher),
  );
  return { pair, book: JSON.parse(new TextDecoder().decode(clear)) };
}
