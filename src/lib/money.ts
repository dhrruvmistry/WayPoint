/** The currencies offered when planning. Local prices in any other currency are converted. */
export const CURRENCIES: Record<string, string> = {
  INR: "Indian rupee", USD: "US dollar", EUR: "Euro", GBP: "British pound", AED: "UAE dirham", AUD: "Australian dollar",
  CAD: "Canadian dollar", CHF: "Swiss franc", JPY: "Japanese yen", SGD: "Singapore dollar",
};
export type Rates = Record<string, number>; // units of each currency in one US dollar

const EURO = "AT BE HR CY EE FI FR DE GR IE IT LV LT LU MT NL PT SK SI ES ME XK MC SM VA AD BG";
const LOCAL: Record<string, string> = {
  ...Object.fromEntries(EURO.split(" ").map((c) => [c, "EUR"])),
  IN: "INR", US: "USD", GB: "GBP", JP: "JPY", CN: "CNY", KR: "KRW", TH: "THB", VN: "VND", ID: "IDR", MY: "MYR", SG: "SGD", PH: "PHP", KH: "USD", LA: "LAK", NP: "NPR", LK: "LKR",
  MV: "MVR", BD: "BDT", PK: "PKR", AE: "AED", QA: "QAR", OM: "OMR", SA: "SAR", JO: "JOD", IL: "ILS", TR: "TRY", EG: "EGP", MA: "MAD", TN: "TND", ZA: "ZAR", KE: "KES", TZ: "TZS",
  ET: "ETB", GH: "GHS", NG: "NGN", RW: "RWF", AU: "AUD", NZ: "NZD", FJ: "FJD", PF: "XPF", CA: "CAD", MX: "MXN", BR: "BRL", AR: "ARS", CL: "CLP", PE: "PEN", CO: "COP", BO: "BOB",
  UY: "UYU", EC: "USD", PA: "USD", CR: "CRC", GT: "GTQ", CU: "CUP", DO: "DOP", JM: "JMD", CH: "CHF", NO: "NOK", SE: "SEK", DK: "DKK", IS: "ISK", PL: "PLN", CZ: "CZK", HU: "HUF",
  RO: "RON", RS: "RSD", AL: "ALL", MK: "MKD", BA: "BAM", GE: "GEL", AM: "AMD", AZ: "AZN", KZ: "KZT", UZ: "UZS", RU: "RUB", UA: "UAH", HK: "HKD", MO: "MOP", TW: "TWD", MN: "MNT", MM: "MMK", BT: "BTN",
};
export const localCurrency = (iso: string) => LOCAL[iso] ?? "USD";
export const convert = (amount: number, from: string, to: string, rates: Rates) =>
  from === to ? amount : rates[from] && rates[to] ? (amount / rates[from]) * rates[to] : null;

/** The adult price in a guide's free-form price note, such as "Adults ¥600, children ¥300". */
export function readPrice(text: string | undefined, iso: string): { amount: number; currency: string } | null {
  if (!text) return null;
  const local = localCurrency(iso);
  const m = /(US\$|[€£₹]|\b(?:EUR|USD|GBP)\b)?\s*(\d[\d,. ]*\d|\d)(?:\s*(k)\b)?/i.exec(text);
  if (!m || (/\bfree\b/i.test(text) && text.search(/\bfree\b/i) < m.index)) return /\bfree\b/i.test(text) ? { amount: 0, currency: local } : null;
  let digits = m[2].replace(/ /g, "");
  // "1,200" and "1.200" are thousands; "12.50" and "12,50" are decimals.
  digits = /[.,]\d{1,2}$/.test(digits) ? digits.slice(0, -3).replace(/[.,]/g, "") + digits.slice(-3).replace(",", ".") : digits.replace(/[.,]/g, "");
  const amount = parseFloat(digits) * (m[3] ? 1000 : 1);
  const sign = (m[1] ?? "").toUpperCase();
  const currency = /€|EUR/.test(sign) ? "EUR" : /US\$|USD/.test(sign) ? "USD" : /£|GBP/.test(sign) ? (["GB", "EG"].includes(iso) ? local : "GBP") : /₹/.test(sign) ? "INR" : local;
  return Number.isFinite(amount) ? { amount, currency } : null;
}

export const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency, currencyDisplay: "narrowSymbol", maximumFractionDigits: amount > 0 && amount < 10 && currency !== "JPY" ? 2 : 0 }).format(amount);
