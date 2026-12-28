# WayPoint

Plan a trip by flying there. Pick a city, watch a jet cross a 3D globe, and your days are planned by the time you land.

**[Try it live](https://waypoint-globe.vercel.app)**. You don't need an account.

![A flight from Dublin to Kyoto, ending on the finished plan](docs/flight.gif)

## What it does

- **Plans real days.** Every stop is a real place from Wikivoyage, with times, prices where the guide has them, and photos. Each day stays in one part of town.
- **Up to four cities in one trip**, with your dates, pace, budget and interests.
- **Lets you change anything.** Drag, swap, add or remove stops, leave notes, undo.
- **Flies you through the day** on a tilted 3D street map.
- **Hands you the controls.** Fly the plane yourself and land at the nearest city.
- **Covers the rest of the trip:** weather, costs and currency, a packing list built from the forecast, phrases you can hear, calendar export, a boarding pass, printing and share links.
- **Keeps your trips.** Start as a guest and your trips move over when you sign up. There's a departures board and a passport that collects stamps.
- **Has five airline liveries** that repaint the plane, the globe, the maps and the whole site.

| | |
|---|---|
| ![The globe](docs/home.png) | ![In flight](docs/flight.png) |
| ![A planned day](docs/trip.png) | ![Trip costs](docs/money.png) |
| ![Flying it yourself](docs/pilot.png) | ![The Canary livery](docs/canary.png) |

<p><img src="docs/phone-flight.png" width="260" alt="The flight on a phone"> <img src="docs/phone-day.png" width="260" alt="A day's plan on a phone"></p>

## How it works

**The planner.** Wikivoyage's full data dump is loaded into Postgres: 316,857 listed places, 217,256 of them with coordinates. Each is weighted by how many languages Wikidata knows it in, a good stand-in for fame. The planner scores whole candidate days on fame, your interests and walking distance, orders the stops by shortest route, and fits meals around them.

**The AI is optional, and can't invent places.** With a Gemini key, the model picks from a numbered list of real places and writes the reasons. Anything not on the list is dropped, and if the model fails the planner's own version is used. The live site runs on the planner alone unless a key is set.

**The globe.** Three.js, with the plane, clouds and countries built in code instead of downloaded models. Country shapes ship as one compact binary file. The shaded side of the globe is where it's night right now.

**When 3D isn't available** or someone prefers less motion, the flight is skipped and the plan still works.

Built with Next.js, React, TypeScript, Three.js, MapLibre, Tailwind, Drizzle, Postgres and Better Auth.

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

`npm test` runs the tests. `npm run try -- Lisbon 3` prints a plan in the terminal.

## Data

Places from [Wikivoyage](https://www.wikivoyage.org) (CC BY-SA 4.0), photos from Wikimedia Commons, maps by [OpenFreeMap](https://openfreemap.org) and OpenStreetMap, weather by [Open-Meteo](https://open-meteo.com), rates by [Exchange Rate API](https://www.exchangerate-api.com).
