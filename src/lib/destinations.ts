/** A photo with its credit. `small` is the same picture for lists and thumbnails. */
export type Cover = { src: string; small: string; credit: string; href: string };
/** `focus` is the point worth seeing in the photo, measured from its top left corner, 0 to 1. */
export type Destination = Cover & { name: string; country: string; focus: [number, number] };

const file = (title: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(title.replaceAll(" ", "_"))}`;
const at = (name: string, country: string, by: string, licence: string, title: string, focus: [number, number]): Destination => {
  const slug = name.toLowerCase();
  return { name, country, focus, src: `/photos/${slug}.webp`, small: `/photos/${slug}-small.webp`, credit: `${by}, ${licence}`, href: file(title) };
};

/** The cities on the home page. Their photos are kept with the site, in public/photos. */
export const DESTINATIONS: Destination[] = [
  at("Venice", "Italy", "Wolfgang Moroder", "CC BY-SA 3.0", "Canal Grande Chiesa della Salute e Dogana dal ponte dell Accademia.jpg", [0.64, 0.4]),
  at("Kyoto", "Japan", "Basile Morin", "CC BY-SA 4.0", "Yasaka-dori early morning with street lanterns and the Tower of Yasaka (Hokan-ji Temple), Kyoto, Japan.jpg", [0.36, 0.36]),
  at("Santorini", "Greece", "C messier", "CC BY-SA 4.0", "Οία 1121.jpg", [0.3, 0.6]),
  at("Istanbul", "Turkey", "Benh Lieu Song", "CC BY-SA 3.0", "Blue Mosque Courtyard Dusk Wikimedia Commons.jpg", [0.5, 0.66]),
  at("Lisbon", "Portugal", "F Mira", "CC BY-SA 2.0", "Ponte Vasco da Gama 25.jpg", [0.7, 0.62]),
  at("Singapore", "Singapore", "Basile Morin", "CC BY-SA 4.0", "Skylines of the Central Business District, Singapore at dusk.jpg", [0.4, 0.42]),
  at("Jaipur", "India", "Sharvarism", "CC BY-SA 4.0", "Zanana Kund Aur Galta Ji Ka Mandir - edited.jpg", [0.5, 0.36]),
  at("Prague", "Czech Republic", "A.Savin", "Free Art Licence", "Prague 07-2016 View from Petrinska Tower img2.jpg", [0.62, 0.38]),
];
export const destination = (name: string, country?: string) => DESTINATIONS.find((d) => d.name === name && (!country || d.country === country));
