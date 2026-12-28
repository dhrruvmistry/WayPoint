"use client";
import { Ticket } from "lucide-react";
import { distanceKm, flightHours, hoursText } from "@/lib/geo";
import type { City } from "@/lib/city";
import type { Livery } from "@/lib/liveries";
import { NAME } from "@/lib/name";
import { dateText } from "@/lib/trip";

type Props = { from: City; to: City; date: string; days: number; people: number; livery: Livery };

function draw({ from, to, date, days, people, livery: l }: Props) {
  const W = 1500, H = 660;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const font = (size: number, wide = true) => { x.font = `${wide ? "italic 850" : "600"} ${size}px "Archivo Variable"`; (x as CanvasRenderingContext2D & { fontStretch: string }).fontStretch = wide ? "ultra-expanded" : "normal"; };
  const fit = (text: string, size: number, max: number, wide = true) => { font(size, wide); while (x.measureText(text).width > max && size > 14) font((size -= 2), wide); };
  x.fillStyle = l.sky; x.fillRect(0, 0, W, H);
  x.fillStyle = l.paper; x.beginPath(); x.roundRect(40, 40, W - 80, H - 80, 34); x.fill();
  x.save(); x.clip();
  l.stripes.forEach((s, i) => { x.fillStyle = s; x.beginPath(); x.moveTo(40, 392 + i * 24); x.lineTo(860 + i * 0, 392 + i * 24); x.lineTo(1500, 152 + i * 24); x.lineTo(1500, 176.5 + i * 24); x.lineTo(860, 416.5 + i * 24); x.lineTo(40, 416.5 + i * 24); x.fill(); });
  x.restore();
  x.fillStyle = l.paperInk; x.textBaseline = "alphabetic";
  font(34); x.fillText(NAME, 90, 112);
  font(170); x.fillText(from.code || from.name.slice(0, 3), 82, 300);
  const w = x.measureText(from.code || from.name.slice(0, 3)).width;
  font(64); x.fillText("to", 82 + w + 34, 300);
  const t = x.measureText("to").width;
  font(170); x.fillText(to.code || to.name.slice(0, 3), 82 + w + 34 + t + 26, 300);
  fit(`${from.name} to ${to.name}`, 34, 760, false); x.fillText(`${from.name} to ${to.name}`, 90, 358);
  const km = distanceKm(from, to);
  [["Leaves", dateText(date, { day: "numeric", month: "long", year: "numeric" })], ["Stay", `${days} ${days === 1 ? "day" : "days"}`], ["People", String(people)], ["In the air", hoursText(flightHours(km))], ["Distance", `${Math.round(km).toLocaleString("en-GB")} km`]]
    .forEach(([k, v], i) => { const at = 90 + [0, 400, 600, 770, 1040][i]; x.globalAlpha = 0.75; font(24, false); x.fillText(k, at, 536); x.globalAlpha = 1; font(34); x.fillText(v, at, 580); });
  return c;
}

export function BoardingPassButton(p: Props) {
  async function save() {
    await Promise.all([document.fonts.load('italic 850 40px "Archivo Variable"'), document.fonts.load('600 40px "Archivo Variable"')]);
    draw(p).toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `boarding-pass-${p.to.name.toLowerCase().replace(/\W+/g, "-")}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
  }
  return <button className="btn btn-line" onClick={save}><Ticket size={18} />Boarding pass</button>;
}
