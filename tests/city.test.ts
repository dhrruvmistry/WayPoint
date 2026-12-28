import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { searchCities, type KnownCity } from "@/lib/city";

const cities: KnownCity[] = JSON.parse(readFileSync("public/world/cities.json", "utf8")).map(([name, country, iso, lat, lon, people, tz, code]: [string, string, string, number, number, number, string, string]) => ({ name, country, iso, lat, lon, people, tz, code }));

it.each([["porto", "PT"], ["Lisbon", "PT"], ["paris", "FR"], ["London", "GB"], ["san jose", "US"], ["zurich", "CH"]])("finds %s first", (text, iso) => {
  const [first] = searchCities(cities, text);
  expect([first.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), first.iso]).toEqual([text.toLowerCase(), iso]);
});
