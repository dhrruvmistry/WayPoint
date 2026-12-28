import { sampleDay } from "@/lib/day";
import { cityQuery } from "@/lib/cover";

/** A day in a city, for the home page. */
export async function GET(request: Request) {
  const q = cityQuery.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!q.success) return Response.json({ error: "Which city?" }, { status: 400 });
  try {
    return Response.json({ day: await sampleDay(q.data) }, { headers: { "cache-control": "public, max-age=3600, s-maxage=604800" } });
  } catch (error) {
    console.error(error);
    return Response.json({ day: null }, { status: 503 });
  }
}
