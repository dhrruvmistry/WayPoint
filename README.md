# WayPoint

Pick a city and get a plan for every day of your trip, built from real places, with walking routes, weather and costs.

**[Try it live](https://waypoint-globe.vercel.app)**. You don't need an account.

![Moving the cursor over a street map uncovers the aerial photo beneath it](docs/hero.gif)

The street map on the home page opens onto an aerial photo of the same streets wherever your cursor goes.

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
| ![The home page in light mode](docs/hero-light.png) | ![The home page in dark mode, over Amsterdam](docs/hero-dark.png) |
| ![Setting up a trip](docs/form.png) | ![A planned day](docs/trip.png) |

<p><img src="docs/phone-home.png" width="260" alt="The home page on a phone"> <img src="docs/phone-day.png" width="260" alt="A day's plan on a phone"></p>

## How it works

**The planner.** Wikivoyage's full data dump is loaded into Postgres: 316,857 listed places, 217,256 of them with coordinates. Each is weighted by how many languages Wikidata knows it in, a good stand-in for fame. The planner scores whole candidate days on fame, your interests and walking distance, orders the stops by shortest route, and fits meals around them.

**The AI is optional, and can't invent places.** With a Gemini key, the model picks from a numbered list of real places and writes the reasons. Anything not on the list is dropped, and if the model fails the planner's own version is used. The live site runs on the planner alone unless a key is set.

**The home page.** Two hidden MapLibre maps draw the same few streets, one from OpenStreetMap data and one from government aerial photos. A WebGL2 shader lays one over the other. A second shader keeps the trail your cursor leaves, lets it drift and closes it again. The headline is drawn by the shader too, so its letters turn white where the photo shows.

**Without WebGL**, or for anyone who prefers less motion, the page falls back to plain type and the planner works the same.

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

`npm test` runs the tests. `npm run try -- Lisbon 3` prints a plan in the terminal.

## Data

Places from [Wikivoyage](https://www.wikivoyage.org) (CC BY-SA 4.0), photos from Wikimedia Commons, maps by [OpenFreeMap](https://openfreemap.org) and OpenStreetMap, weather by [Open-Meteo](https://open-meteo.com), rates by [Exchange Rate API](https://www.exchangerate-api.com). Aerial photos by [ICGC](https://www.icgc.cat) (Barcelona), [PDOK, Beeldmateriaal Nederland](https://www.pdok.nl) (Amsterdam), [IGN](https://geoservices.ign.fr) (Paris) and [basemap.at](https://basemap.at) (Vienna).
