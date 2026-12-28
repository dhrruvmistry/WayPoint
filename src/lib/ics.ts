import { addDays, KIND_NAMES, placeNames, type Leg, type Plan } from "./trip";

const text = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** Calendar files allow 75 bytes a line, so longer ones continue on the next line after a space. */
function fold(line: string) {
  const out: string[] = [];
  let part = "", size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) { out.push(part); part = ""; size = 0; }
    part += ch; size += n;
  }
  return [...out, part].join("\r\n ");
}

/** Times are left without a zone on purpose: 09:30 should stay 09:30 wherever the phone is. */
export function toCalendar(trip: { id: string; startDate: string; cities: Leg[]; plan: Plan }, stamp = new Date()) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//WayPoint//Trip//EN", `X-WR-CALNAME:${text(placeNames(trip.cities))}`];
  const now = stamp.toISOString().replace(/[-:]|\.\d+/g, "");
  trip.plan.days.forEach((day, i) => {
    const date = addDays(trip.startDate, i).replaceAll("-", "");
    for (const s of day.stops) {
      const [h, m] = s.start.split(":").map(Number);
      const end = Math.min(h * 60 + m + s.minutes, 1439);
      const clock = (x: number) => `${String(Math.floor(x / 60)).padStart(2, "0")}${String(x % 60).padStart(2, "0")}00`;
      lines.push(
        "BEGIN:VEVENT", `UID:${i}-${s.id.replace(/[^\w-]/g, "")}@${trip.id}`, `DTSTAMP:${now}`, `DTSTART:${date}T${clock(h * 60 + m)}`, `DTEND:${date}T${clock(end)}`,
        `SUMMARY:${text(s.name)}`, `DESCRIPTION:${text([KIND_NAMES[s.kind], s.why, s.note].filter(Boolean).join("\n"))}`, `LOCATION:${text(s.address || s.name)}`, `GEO:${s.lat};${s.lon}`, "END:VEVENT",
      );
    }
  });
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
