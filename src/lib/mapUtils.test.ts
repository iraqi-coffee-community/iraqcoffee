import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGoogleDirectionsUrl,
  filterAndSortByProximity,
  formatDistanceArabic,
  isValidIraqCoords,
  MAP_PROVIDER_CONFIG,
  parseCoordinatesInput,
} from '../config/mapConfig';

test('MAP_PROVIDER_CONFIG uses OpenStreetMap tiles and Iraq center', () => {
  assert.equal(MAP_PROVIDER_CONFIG.tileUrl, 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
  assert.equal(MAP_PROVIDER_CONFIG.attribution, '© OpenStreetMap contributors');
  assert.deepEqual(MAP_PROVIDER_CONFIG.defaultCenter, { lat: 33.2, lng: 43.7 });
  assert.equal(MAP_PROVIDER_CONFIG.defaultZoom, 6);
});

test('isValidIraqCoords enforces Iraq bounds (lat 29-37.5, lng 38.7-48.7) as finite numbers', () => {
  assert.equal(isValidIraqCoords(30.5085, 47.7804), true); // Basra
  assert.equal(isValidIraqCoords(33.3152, 44.3661), true); // Baghdad
  assert.equal(isValidIraqCoords(36.8669, 42.9503), true); // Duhok
  assert.equal(isValidIraqCoords(28.5, 47.7), false); // South of Iraq
  assert.equal(isValidIraqCoords(38.0, 44.0), false); // North of Iraq
  assert.equal(isValidIraqCoords(33.3, 38.0), false); // West of Iraq
  assert.equal(isValidIraqCoords(33.3, 49.0), false); // East of Iraq
  assert.equal(isValidIraqCoords(undefined, 44.3), false);
  assert.equal(isValidIraqCoords(Number.NaN, 44.3), false);
});

test('parseCoordinatesInput parses standard, Arabic-digit, and URL coordinates inside Iraq', () => {
  const ok1 = parseCoordinatesInput('30.5085, 47.7804');
  assert.equal(ok1.valid, true);
  if (ok1.valid) {
    assert.equal(ok1.coords.lat, 30.5085);
    assert.equal(ok1.coords.lng, 47.7804);
  }

  const ok2 = parseCoordinatesInput('٣٣.٣١٥٢، ٤٤.٣٦٦١');
  assert.equal(ok2.valid, true);
  if (ok2.valid) {
    assert.equal(ok2.coords.lat, 33.3152);
    assert.equal(ok2.coords.lng, 44.3661);
  }

  const okUrl = parseCoordinatesInput('https://maps.google.com/?q=36.1911,44.0092');
  assert.equal(okUrl.valid, true);

  const outside = parseCoordinatesInput('48.8566, 2.3522'); // Paris
  assert.equal(outside.valid, false);

  const malformed = parseCoordinatesInput('Baghdad Iraq');
  assert.equal(malformed.valid, false);
});

test('formatDistanceArabic formats meters under 1 km and kilometers at or above 1 km', () => {
  assert.equal(formatDistanceArabic(0.85), '850 م');
  assert.equal(formatDistanceArabic(0.244), '240 م');
  assert.equal(formatDistanceArabic(2.41), '2.4 كم');
  assert.equal(formatDistanceArabic(12.0), '12.0 كم');
});

test('buildGoogleDirectionsUrl formats exact Google Maps directions URL', () => {
  assert.equal(
    buildGoogleDirectionsUrl({ lat: 30.5085, lng: 47.7804 }),
    'https://www.google.com/maps/dir/?api=1&destination=30.5085,47.7804'
  );
});

test('filterAndSortByProximity sorts nearest first, enforces radius, and supplies nearestFallback', () => {
  const user = { lat: 33.3152, lng: 44.3661 }; // Central Baghdad
  const places = [
    { id: 'basra', name: 'Basra Cafe', lat: 30.5085, lng: 47.7804 },
    { id: 'no-loc', name: 'Legacy Cafe' },
    { id: 'karrada', name: 'Karrada Cafe', lat: 33.305, lng: 44.425 }, // ~5.6 km
    { id: 'mansour', name: 'Mansour Cafe', lat: 33.3152, lng: 44.356 }, // ~0.94 km
  ];

  const allRes = filterAndSortByProximity(places, user, 'all');
  assert.deepEqual(
    allRes.items.map((x) => x.item.id),
    ['mansour', 'karrada', 'basra', 'no-loc']
  );
  assert.equal(allRes.items[0].distanceLabel?.endsWith(' م'), true);
  assert.equal(allRes.items[3].hasValidLocation, false);

  const within5 = filterAndSortByProximity(places, user, 5);
  assert.deepEqual(
    within5.items.map((x) => x.item.id),
    ['mansour']
  );
  assert.equal(within5.nearestFallback, null);

  // When no place is within 5 km from Erbil, nearestFallback returns closest place across Iraq
  const erbilUser = { lat: 36.1911, lng: 44.0092 };
  const emptyRadius = filterAndSortByProximity(places, erbilUser, 5);
  assert.equal(emptyRadius.items.length, 0);
  assert.equal(emptyRadius.nearestFallback?.item.id, 'mansour');
  assert.ok((emptyRadius.nearestFallback?.distanceKm ?? 0) > 300);
});
