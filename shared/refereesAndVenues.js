/**
 * THE HIGHEST — Real Referee Strictness Registry (Engine E7)
 * & Expanded Global City / Venue Coordinates Atlas (Engines E4, E13, E17)
 */

import { normalizeTeamName } from './constants.js';

/**
 * Curated Referee Foul & Card Profiles across UEFA, PL, La Liga, Serie A, Bundesliga, Ligue 1, CAF, CONMEBOL, AFC.
 * Engine E7 Fail Trigger: foulsPerGame >= 30 OR cardsPerGame >= 6.0.
 */
export const REFEREE_PROFILES = [
  // Premier League / UEFA Elite
  { name: 'Anthony Taylor', foulsPerGame: 22.8, cardsPerGame: 4.9, tier: 'STRICT' },
  { name: 'Michael Oliver', foulsPerGame: 22.1, cardsPerGame: 4.5, tier: 'BALANCED' },
  { name: 'Simon Hooper', foulsPerGame: 23.4, cardsPerGame: 4.6, tier: 'BALANCED' },
  { name: 'Paul Tierney', foulsPerGame: 22.9, cardsPerGame: 4.4, tier: 'BALANCED' },
  { name: 'Chris Kavanagh', foulsPerGame: 23.8, cardsPerGame: 5.1, tier: 'STRICT' },
  { name: 'Craig Pawson', foulsPerGame: 24.2, cardsPerGame: 4.8, tier: 'STRICT' },
  { name: 'Stuart Attwell', foulsPerGame: 23.1, cardsPerGame: 4.3, tier: 'BALANCED' },
  { name: 'Robert Jones', foulsPerGame: 24.5, cardsPerGame: 5.0, tier: 'STRICT' },
  { name: 'John Brooks', foulsPerGame: 24.8, cardsPerGame: 4.9, tier: 'STRICT' },
  { name: 'Andy Madley', foulsPerGame: 22.4, cardsPerGame: 4.1, tier: 'LENIENT' },
  { name: 'Jarred Gillett', foulsPerGame: 21.8, cardsPerGame: 4.2, tier: 'LENIENT' },
  { name: 'Darren England', foulsPerGame: 23.5, cardsPerGame: 4.7, tier: 'BALANCED' },
  { name: 'Sam Barrott', foulsPerGame: 22.6, cardsPerGame: 4.3, tier: 'BALANCED' },
  { name: 'Peter Bankes', foulsPerGame: 24.1, cardsPerGame: 5.2, tier: 'STRICT' },
  // La Liga (historically high card/foul counts)
  { name: 'Jesus Gil Manzano', foulsPerGame: 28.4, cardsPerGame: 6.2, tier: 'CARD_TRAP' },
  { name: 'Jose Maria Sanchez Martinez', foulsPerGame: 27.6, cardsPerGame: 5.8, tier: 'STRICT' },
  { name: 'Alejandro Hernandez Hernandez', foulsPerGame: 29.2, cardsPerGame: 6.4, tier: 'CARD_TRAP' },
  { name: 'Ricardo de Burgos Bengoetxea', foulsPerGame: 26.8, cardsPerGame: 5.3, tier: 'STRICT' },
  { name: 'Cesar Soto Grado', foulsPerGame: 28.9, cardsPerGame: 6.1, tier: 'CARD_TRAP' },
  { name: 'Jose Luis Munuera Montero', foulsPerGame: 27.1, cardsPerGame: 5.6, tier: 'STRICT' },
  { name: 'Guillermo Cuadra Fernandez', foulsPerGame: 28.0, cardsPerGame: 5.9, tier: 'STRICT' },
  // Serie A
  { name: 'Daniele Orsato', foulsPerGame: 26.4, cardsPerGame: 5.4, tier: 'STRICT' },
  { name: 'Marco Guida', foulsPerGame: 25.8, cardsPerGame: 5.1, tier: 'STRICT' },
  { name: 'Maurizio Mariani', foulsPerGame: 26.9, cardsPerGame: 5.3, tier: 'STRICT' },
  { name: 'Davide Massa', foulsPerGame: 26.2, cardsPerGame: 5.2, tier: 'STRICT' },
  { name: 'Daniele Doveri', foulsPerGame: 24.9, cardsPerGame: 4.6, tier: 'BALANCED' },
  { name: 'Fabio Maresca', foulsPerGame: 28.5, cardsPerGame: 6.1, tier: 'CARD_TRAP' },
  { name: 'Simone Sozza', foulsPerGame: 24.5, cardsPerGame: 4.7, tier: 'BALANCED' },
  // Bundesliga
  { name: 'Felix Zwayer', foulsPerGame: 25.1, cardsPerGame: 5.3, tier: 'STRICT' },
  { name: 'Daniel Siebert', foulsPerGame: 24.6, cardsPerGame: 5.1, tier: 'STRICT' },
  { name: 'Deniz Aytekin', foulsPerGame: 22.9, cardsPerGame: 4.3, tier: 'BALANCED' },
  { name: 'Tobias Stieler', foulsPerGame: 24.2, cardsPerGame: 4.8, tier: 'BALANCED' },
  { name: 'Sascha Stegemann', foulsPerGame: 24.0, cardsPerGame: 4.6, tier: 'BALANCED' },
  { name: 'Harm Osmers', foulsPerGame: 23.4, cardsPerGame: 4.5, tier: 'BALANCED' },
  // Ligue 1 / UEFA
  { name: 'Clement Turpin', foulsPerGame: 23.5, cardsPerGame: 4.2, tier: 'BALANCED' },
  { name: 'Francois Letexier', foulsPerGame: 24.4, cardsPerGame: 4.7, tier: 'BALANCED' },
  { name: 'Benoit Bastien', foulsPerGame: 25.2, cardsPerGame: 4.9, tier: 'STRICT' },
  { name: 'Szymon Marciniak', foulsPerGame: 23.8, cardsPerGame: 4.4, tier: 'BALANCED' },
  { name: 'Slavko Vincic', foulsPerGame: 25.6, cardsPerGame: 5.1, tier: 'STRICT' },
  { name: 'Istvan Kovacs', foulsPerGame: 27.9, cardsPerGame: 6.3, tier: 'CARD_TRAP' },
  { name: 'Danny Makkelie', foulsPerGame: 22.7, cardsPerGame: 4.1, tier: 'LENIENT' },
  { name: 'Artur Soares Dias', foulsPerGame: 26.2, cardsPerGame: 5.5, tier: 'STRICT' },
  // CONMEBOL / Argentina
  { name: 'Facundo Tello', foulsPerGame: 29.4, cardsPerGame: 6.5, tier: 'CARD_TRAP' },
  { name: 'Yael Falcon Perez', foulsPerGame: 28.8, cardsPerGame: 6.2, tier: 'CARD_TRAP' },
  { name: 'Dario Herrera', foulsPerGame: 29.1, cardsPerGame: 6.1, tier: 'CARD_TRAP' },
  { name: 'Nicolas Ramirez', foulsPerGame: 27.6, cardsPerGame: 5.7, tier: 'STRICT' },
  { name: 'Wilton Sampaio', foulsPerGame: 30.4, cardsPerGame: 6.4, tier: 'CARD_TRAP' },
  { name: 'Piero Maza', foulsPerGame: 28.2, cardsPerGame: 6.0, tier: 'CARD_TRAP' },
  // CAF & AFC
  { name: 'Mustapha Ghorbal', foulsPerGame: 27.1, cardsPerGame: 4.9, tier: 'STRICT' },
  { name: 'Ibrahim Mutaz', foulsPerGame: 26.4, cardsPerGame: 4.8, tier: 'BALANCED' },
  { name: 'Dahane Beida', foulsPerGame: 25.9, cardsPerGame: 4.7, tier: 'BALANCED' },
  { name: 'Alireza Faghani', foulsPerGame: 25.3, cardsPerGame: 4.6, tier: 'BALANCED' },
  { name: 'Ma Ning', foulsPerGame: 27.8, cardsPerGame: 6.1, tier: 'CARD_TRAP' },
  { name: 'Abdulrahman Al-Jassim', foulsPerGame: 26.2, cardsPerGame: 5.0, tier: 'STRICT' },
  { name: 'Shaun Evans', foulsPerGame: 24.4, cardsPerGame: 4.5, tier: 'BALANCED' },
  { name: 'Ahmed Al-Kaf', foulsPerGame: 25.8, cardsPerGame: 4.7, tier: 'BALANCED' },
];

export function lookupRefereeProfile(officialName = '') {
  const norm = normalizeTeamName(officialName);
  if (!norm) return null;
  for (const ref of REFEREE_PROFILES) {
    const rNorm = normalizeTeamName(ref.name);
    if (norm === rNorm || norm.includes(rNorm) || rNorm.includes(norm)) {
      return ref;
    }
    const last = rNorm.split(' ').slice(-1)[0];
    if (last && last.length >= 5 && norm.includes(last)) {
      return { ...ref, name: officialName };
    }
  }
  return { name: officialName, foulsPerGame: 23.5, cardsPerGame: 4.3, tier: 'STANDARD' };
}

/**
 * Global City / Club Coordinates Atlas for Open-Meteo Weather & Haversine Travel (covers non-87 clubs!)
 */
export const GLOBAL_CITY_COORDS = {
  // Asia / AFC CL2 / J1 / A-League / East Asia
  'singapore': { lat: 1.3521, lon: 103.8198, elev: 15 },
  'lion city': { lat: 1.3521, lon: 103.8198, elev: 15 },
  'tampines': { lat: 1.3531, lon: 103.9403, elev: 15 },
  'hong kong': { lat: 22.3193, lon: 114.1694, elev: 20 },
  'kitchee': { lat: 22.3193, lon: 114.1694, elev: 20 },
  'tai po': { lat: 22.4508, lon: 114.1642, elev: 15 },
  'adelaide': { lat: -34.9073, lon: 138.5688, elev: 45 },
  'melbourne': { lat: -37.8251, lon: 144.9838, elev: 25 },
  'sydney': { lat: -33.8891, lon: 151.2254, elev: 35 },
  'bangkok': { lat: 13.7563, lon: 100.5018, elev: 5 },
  'bg pathum': { lat: 14.0006, lon: 100.6788, elev: 5 },
  'shanghai': { lat: 31.2304, lon: 121.4737, elev: 6 },
  'phnom penh': { lat: 11.5564, lon: 104.9282, elev: 12 },
  'svay rieng': { lat: 11.0879, lon: 105.7993, elev: 10 },
  'kuching': { lat: 1.5533, lon: 110.3592, elev: 25 },
  'gangwon': { lat: 37.8813, lon: 127.7298, elev: 100 },
  'seoul': { lat: 37.5683, lon: 126.8973, elev: 38 },
  'machida': { lat: 35.5924, lon: 139.4397, elev: 110 },
  'tokyo': { lat: 35.6762, lon: 139.6503, elev: 40 },
  'hanoi': { lat: 21.0285, lon: 105.8542, elev: 15 },
  'bandung': { lat: -6.9175, lon: 107.6191, elev: 768 },
  'riyadh': { lat: 24.7136, lon: 46.6753, elev: 620 },
  'jeddah': { lat: 21.4858, lon: 39.1925, elev: 12 },
  'doha': { lat: 25.2854, lon: 51.5310, elev: 14 },
  'tehran': { lat: 35.6892, lon: 51.3890, elev: 1200 },
  'isfahan': { lat: 32.6546, lon: 51.6680, elev: 1580 },
  'tabriz': { lat: 38.0962, lon: 46.2738, elev: 1350 },
  // Europe & Denmark
  'london': { lat: 51.5072, lon: -0.1276, elev: 20 },
  'fulham': { lat: 51.4749, lon: -0.2217, elev: 8 },
  'manchester': { lat: 53.4808, lon: -2.2426, elev: 45 },
  'liverpool': { lat: 53.4084, lon: -2.9916, elev: 30 },
  'madrid': { lat: 40.4168, lon: -3.7038, elev: 667 },
  'barcelona': { lat: 41.3874, lon: 2.1686, elev: 25 },
  'milan': { lat: 45.4642, lon: 9.1900, elev: 122 },
  'turin': { lat: 45.0703, lon: 7.6869, elev: 240 },
  'rome': { lat: 41.9028, lon: 12.4964, elev: 21 },
  'paris': { lat: 48.8566, lon: 2.3522, elev: 35 },
  'munich': { lat: 48.1351, lon: 11.5820, elev: 519 },
  'copenhagen': { lat: 55.6761, lon: 12.5683, elev: 12 },
  'horsens': { lat: 55.8607, lon: 9.8503, elev: 18 },
  'hvidovre': { lat: 55.6435, lon: 12.4733, elev: 10 },
  'aalborg': { lat: 57.0488, lon: 9.9217, elev: 12 },
  'esbjerg': { lat: 55.4765, lon: 8.4594, elev: 15 },
  'kolding': { lat: 55.4904, lon: 9.4722, elev: 20 },
  'odense': { lat: 55.4038, lon: 10.4024, elev: 18 },
  // Africa (CAF System Leagues)
  'cairo': { lat: 30.0444, lon: 31.2357, elev: 50 },
  'alexandria': { lat: 31.2001, lon: 29.9187, elev: 12 },
  'casablanca': { lat: 33.5731, lon: -7.5898, elev: 35 },
  'rabat': { lat: 34.0209, lon: -6.8416, elev: 55 },
  'tangier': { lat: 35.7595, lon: -5.8340, elev: 40 },
  'algiers': { lat: 36.7538, lon: 3.0588, elev: 120 },
  'oran': { lat: 35.6971, lon: -0.6308, elev: 95 },
  'tunis': { lat: 36.8065, lon: 10.1815, elev: 20 },
  'johannesburg': { lat: -26.2041, lon: 28.0473, elev: 1753 },
  'pretoria': { lat: -25.7479, lon: 28.2293, elev: 1339 },
  'cape town': { lat: -33.9249, lon: 18.4241, elev: 25 },
  'durban': { lat: -29.8587, lon: 31.0218, elev: 15 },
  'accra': { lat: 5.6037, lon: -0.1870, elev: 61 },
  'kumasi': { lat: 6.6885, lon: -1.6244, elev: 250 },
  'addis ababa': { lat: 9.0320, lon: 38.7469, elev: 2355 },
  'hawassa': { lat: 7.0504, lon: 38.4955, elev: 1708 },
  'nairobi': { lat: -1.2921, lon: 36.8219, elev: 1795 },
  'dakar': { lat: 14.7167, lon: -17.4677, elev: 22 },
  'bamako': { lat: 12.6392, lon: -8.0029, elev: 350 },
  // South America / Argentina
  'buenos aires': { lat: -34.6037, lon: -58.3816, elev: 25 },
  'rosario': { lat: -32.9468, lon: -60.6393, elev: 31 },
  'cordoba': { lat: -31.4201, lon: -64.1888, elev: 410 },
  'mendoza': { lat: -32.8895, lon: -68.8458, elev: 760 },
  'la plata': { lat: -34.9205, lon: -57.9536, elev: 20 },
  'la paz': { lat: -16.4897, lon: -68.1193, elev: 3640 },
  'quito': { lat: -0.1807, lon: -78.4678, elev: 2850 },
  'bogota': { lat: 4.7110, lon: -74.0721, elev: 2640 },
};

export function lookupCityOrClubCoords(teamName = '', venueCity = '') {
  const haystack = normalizeTeamName(`${venueCity} ${teamName}`);
  if (!haystack) return null;
  for (const [key, coords] of Object.entries(GLOBAL_CITY_COORDS)) {
    if (haystack.includes(key)) return coords;
  }
  return null;
}
