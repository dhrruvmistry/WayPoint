/** A photo from Wikimedia Commons at the width asked for. */
export const photo = (name: string, width: number) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${width}`;
