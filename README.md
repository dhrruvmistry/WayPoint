# WayPoint

Pick a city and get a plan for every day of your trip, built from real places, with walking routes, weather and costs.

**[Try it live](https://waypoint-globe.vercel.app)**. You don't need an account.

![Scrolling through a day in Venice, one stop opening into the next](docs/day.png)

Scroll the home page and you walk through a day in the city you picked: each photo opens into the next stop while the clock and the route move along.

## What it does

- **Plans real days.** Every stop is a real place from Wikivoyage, with times, prices where the guide has them, and photos. Each day stays in one part of town.
- **Up to four cities in one trip**, with your dates, pace, budget and interests.
- **Lets you change anything.** Drag, swap, add or remove stops, leave notes, undo.
- **Previews the day** by moving through it on a tilted 3D street map.
- **Covers the rest of the trip:** weather, costs and currency, a packing list built from the forecast, phrases you can hear, calendar export, printing and share links.
- **Keeps your trips.** Start as a guest and your trips move over when you sign up. Every city you've planned is listed by country.
- **Has light and dark themes**, maps included.

| | |
|---|---|
| ![The home page, with Kyoto showing through a photo of Venice](docs/home.png) | ![A trip's cover](docs/trip.png) |
| ![Setting up a trip in dark mode](docs/form.png) | ![A planned day beside its map](docs/plan.png) |

<p><img src="docs/phone-home.png" width="240" alt="The home page on a phone"> <img src="docs/phone-day.png" width="240" alt="A day in Venice on a phone"> <img src="docs/phone-trip.png" width="240" alt="A trip on a phone"></p>

## How it works

**The planner.** Wikivoyage's full data dump is loaded into Postgres: 316,857 listed places, 217,256 of them with coordinates. Each is weighted by how many languages Wikidata knows it in, a good stand-in for fame. The planner scores whole candidate days on fame, your interests and walking distance, orders the stops by shortest route, and fits meals around them.

**The AI is optional, and can't invent places.** With a Gemini key, the model picks from a numbered list of real places and writes the reasons. Anything not on the list is dropped, and if the model fails the planner's own version is used. The live site runs on the planner alone unless a key is set.

**The home page.** A WebGL2 shader lays one city's photo over another. A second shader keeps the trail your cursor leaves, and the next city shows through it, always framed on its best part. Click, and that photo spreads over the screen.

**The walk through a day.** One number, how far you have scrolled, sets every photo, caption, the clock and the route drawn to scale, so scrolling back plays it all in reverse. It works for any city with enough good photos, using the same planner as a real trip.

**Moving between pages** uses React's view transitions: a trip's photo grows from the list into its page. Anyone who prefers less motion gets simple changes instead, and the planner works without WebGL.

Built with Next.js, React, TypeScript, WebGL2, MapLibre, Tailwind, Drizzle, Postgres and Better Auth.

## Run it

You need Node 22 and a Postgres database.

```bash
npm install
cp .env.example .env.local   # fill in the database and the secret
npm run db:migrate
curl -O https://dumps.wikimedia.org/enwikivoyage/latest/enwikivoyage-latest-pages-articles.xml.bz2
npm run guide -- enwikivoyage-latest-pages-articles.xml.bz2
npm run dev
```

`npm test` runs the tests. `npm run try -- Lisbon 3` prints a plan in the terminal. `npm run days` replans the sample days on the home page.

## Data

Places from [Wikivoyage](https://www.wikivoyage.org) (CC BY-SA 4.0), photos from Wikimedia Commons, maps by [OpenFreeMap](https://openfreemap.org) and OpenStreetMap, weather by [Open-Meteo](https://open-meteo.com), rates by [Exchange Rate API](https://www.exchangerate-api.com). Each photo's author is credited beside it or at the foot of the page.
