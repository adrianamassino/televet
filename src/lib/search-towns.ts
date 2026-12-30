import TOP_TOWNS from "@/generated/top-towns.json";

/**
 * Towns offered first by the place field of the search bars (PlaceInput): the towns of the directory of the country, then, for
 * countries whose list is not built yet, the big towns of the country written here (Poland, then Switzerland, on Adriana's request, 29/12/2026).
 */
const MAJOR: Record<string, string[]> = {
  CH: ["Zürich", "Genève", "Basel", "Lausanne", "Bern", "Winterthur", "Luzern", "St. Gallen", "Lugano", "Biel/Bienne", "Thun", "Köniz", "La Chaux-de-Fonds", "Fribourg", "Schaffhausen", "Chur", "Neuchâtel", "Vernier", "Uster", "Sion", "Lancy", "Emmen", "Yverdon-les-Bains", "Zug", "Kriens", "Rapperswil-Jona", "Montreux", "Dübendorf", "Frauenfeld", "Dietikon", "Bellinzona", "Locarno", "Nyon", "Vevey", "Aarau", "Baden", "Wil", "Bulle", "Renens", "Carouge", "Martigny", "Monthey", "Sierre", "Morges", "Delémont", "Solothurn", "Olten", "Davos", "Interlaken", "Mendrisio"],
  PL: ["Warszawa", "Kraków", "Łódź", "Wrocław", "Poznań", "Gdańsk", "Szczecin", "Bydgoszcz", "Lublin", "Białystok", "Katowice", "Gdynia", "Częstochowa", "Radom", "Toruń", "Rzeszów", "Sosnowiec", "Kielce", "Gliwice", "Olsztyn", "Zabrze", "Bielsko-Biała", "Bytom", "Zielona Góra", "Rybnik", "Opole", "Gorzów Wielkopolski", "Płock", "Elbląg", "Wałbrzych", "Tarnów", "Koszalin", "Legnica", "Kalisz", "Grudziądz", "Słupsk", "Nowy Sącz", "Sopot", "Zakopane", "Tychy", "Dąbrowa Górnicza", "Chorzów", "Włocławek", "Jelenia Góra", "Siedlce", "Piotrków Trybunalski", "Konin", "Inowrocław", "Lubin", "Ostrów Wielkopolski", "Suwałki", "Gniezno", "Przemyśl", "Zamość", "Piła", "Leszno", "Świnoujście", "Kołobrzeg"],
};

export function searchTowns(country: string): string[] {
  const cc = country.toUpperCase(), seen = new Set<string>();
  const dir = ((TOP_TOWNS as Record<string, { name: string }[]>)[cc] ?? []).map((x) => x.name);
  return [...dir, ...(MAJOR[cc] ?? [])].filter((n) => { const k = n.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 90);
}
