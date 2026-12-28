import type { Kind } from "./trip";

export type Listing = {
  kind: Kind; name: string; about: string; lat?: number; lon?: number;
  url?: string; price?: string; hours?: string; address?: string; image?: string; wikidata?: string;
};

const SIGNS: Record<string, string> = { EUR: "€", USD: "US$", GBP: "£", JPY: "¥", INR: "₹" };

/** Wikitext to plain text. */
export function plain(text: string) {
  let t = text
    .replace(/<!--[\s\S]*?-->/g, "").replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, "");
  for (let i = 0; i < 4 && /\{\{/.test(t); i++)
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const [name, ...args] = inner.split("|").map((s) => s.trim());
      const values = args.filter((a) => !/^\w+=/.test(a));
      if (SIGNS[name.toUpperCase()]) return SIGNS[name.toUpperCase()] + (values[0] ?? "");
      if (/^(km|m|mi|ft|C|F|kmh|metre|kilometer)$/i.test(name)) return `${values[0] ?? ""} ${name.toLowerCase()}`;
      if (/^[A-Z]{3}$/.test(name)) return `${name} ${values[0] ?? ""}`;
      if (/^(station|rint|dead link|cite|unesco|marker|flag|phone)/i.test(name)) return /^station/i.test(name) ? values[0] ?? "" : "";
      if (/^(lang|transl?|nihongo|zh)/i.test(name)) return values.at(-1) ?? "";
      return "";
    });
  return t
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[(?:https?:)?\/\/\S+\s*([^\]]*)\]/g, "$1")
    .replace(/'{2,}/g, "").replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&mdash;|—/g, ", ").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").replace(/, ,/g, ",").replace(/\(\s*\)/g, "").trim();
}

/** Splits a template's inside at the bars that belong to it, not to a link or template within. */
function fields(inner: string) {
  const parts: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < inner.length; i++) {
    const two = inner.slice(i, i + 2);
    if (two === "{{" || two === "[[") { depth++; i++; }
    else if (two === "}}" || two === "]]") { depth--; i++; }
    else if (inner[i] === "|" && depth === 0) { parts.push(inner.slice(from, i)); from = i + 1; }
  }
  parts.push(inner.slice(from));
  const out: Record<string, string> = {};
  for (const p of parts.slice(1)) {
    const eq = p.indexOf("=");
    if (eq > 0) out[p.slice(0, eq).trim().toLowerCase()] = p.slice(eq + 1).trim();
  }
  return { name: parts[0].trim().toLowerCase(), values: out };
}

/** Every place listed on a guide page. */
export function listings(page: string): Listing[] {
  const out: Listing[] = [];
  const start = /\{\{\s*(see|do|eat|drink|buy|listing)\s*(?=\|)/gi;
  for (let m; (m = start.exec(page)); ) {
    let depth = 0, end = -1;
    for (let i = m.index; i < page.length; i++) {
      if (page.startsWith("{{", i)) { depth++; i++; }
      else if (page.startsWith("}}", i)) { depth--; i++; if (!depth) { end = i - 1; break; } }
    }
    if (end < 0) break;
    const { name, values: v } = fields(page.slice(m.index + 2, end));
    start.lastIndex = end;
    const kind = (name === "listing" ? v.type : name) as Kind;
    if (!["see", "do", "eat", "drink", "buy"].includes(kind)) continue;
    const title = plain(v.name ?? "");
    if (!title || title.length > 150) continue;
    const number = (s?: string) => (s && Number.isFinite(+s) && +s !== 0 ? +s : undefined);
    out.push({
      kind, name: title, about: plain(v.content ?? v.description ?? "").slice(0, 900),
      lat: number(v.lat), lon: number(v.long), url: v.url, price: plain(v.price ?? "").slice(0, 200), hours: plain(v.hours ?? "").slice(0, 300),
      address: plain(v.address ?? "").slice(0, 200), image: v.image?.replace(/^(file|image):/i, "").trim().slice(0, 300), wikidata: v.wikidata,
    });
  }
  return out;
}
