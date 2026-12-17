// Whether a free-form place is in the US or Canada, and words that name somewhere else. Shared by the scraper's
// early filter (extract/normalize.ts) and the remote classifier (remote.ts).

const US_STATES =
  "AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC";
const PROVINCES = "ON|BC|QC|AB|MB|NS|SK|NB|NL|PE";
const NORTH_AMERICA = new RegExp(
  [
    "\\b(united states|usa|u\\.s\\.a?|us|canada|canadian|americas|north america)\\b",
    "\\b(ontario|quebec|qu[ée]bec|british columbia|alberta|manitoba|nova scotia|saskatchewan|new brunswick)\\b",
    "\\b(toronto|waterloo|kitchener|vancouver|montr[ée]al|ottawa|calgary|edmonton|mississauga|markham|burnaby|victoria|halifax|winnipeg)\\b",
    "\\b(new york|nyc|san francisco|sf|bay area|seattle|boston|austin|chicago|los angeles|palo alto|mountain view|menlo park|sunnyvale|san jose|santa clara|redmond|bellevue|denver|boulder|atlanta|miami|pittsburgh|philadelphia|san diego|portland|dallas|houston|raleigh|salt lake|washington|arlington|cambridge|princeton|nashville|detroit|minneapolis|phoenix|irvine|berkeley|oakland|brooklyn|jersey city|columbus|madison)\\b",
    `(,|\\s|^)(${US_STATES}|${PROVINCES})(?=$|[\\s,;)])`,
  ].join("|"),
  "i"
);

// Places and regions outside the US and Canada that job boards name.
export const ELSEWHERE =
  /\b(uk|united kingdom|london|england|scotland|wales|europe|european|emea|eu|dach|nordics?|benelux|germany|berlin|munich|france|paris|ireland|dublin|poland|warsaw|krakow|netherlands|amsterdam|spain|madrid|barcelona|portugal|lisbon|italy|sweden|stockholm|denmark|norway|finland|switzerland|zurich|austria|belgium|czech|romania|bulgaria|serbia|croatia|ukraine|greece|turkey|india|bangalore|bengaluru|hyderabad|pune|mumbai|delhi|chennai|pakistan|philippines|manila|vietnam|indonesia|malaysia|thailand|apac|asia|singapore|japan|tokyo|korea|seoul|china|hong kong|taiwan|australia|sydney|melbourne|new zealand|brazil|são paulo|sao paulo|mexico|latam|latin america|south america|argentina|buenos aires|colombia|bogota|chile|peru|costa rica|israel|tel aviv|uae|dubai|saudi|egypt|nigeria|kenya|south africa|africa|middle east)\b/i;

export function inUsOrCanada(location: string) {
  if (!location.trim()) return false;
  if (NORTH_AMERICA.test(location)) return true;
  // A bare "Remote" counts; "Belgrade (Remote)" names somewhere else.
  const rest = location.replace(/\b(remote|hybrid|anywhere|work from home|wfh)\b|[()\-–,;|•/]/gi, "").trim();
  return /\bremote\b/i.test(location) && !rest && !ELSEWHERE.test(location);
}
