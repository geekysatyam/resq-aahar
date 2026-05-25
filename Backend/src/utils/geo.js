/** Earth radius in meters (WGS84 approximate). */
const EARTH_RADIUS_M = 6378100;

/**
 * Great-circle distance in meters (Haversine).
 */
function haversineMeters(lng1, lat1, lng2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function coordsFromGeoPoint(loc) {
  if (!loc || !Array.isArray(loc.coordinates) || loc.coordinates.length < 2) return null;
  const [lng, lat] = loc.coordinates;
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return { lng, lat };
}

/**
 * Driver within radiusM of NGO (replaces ST_DWithin ... 50).
 * migration.md: equivalent to $centerSphere with radius in radians = radiusM / EARTH_RADIUS_M.
 */
function isWithinMeters(lng1, lat1, lng2, lat2, radiusM) {
  return haversineMeters(lng1, lat1, lng2, lat2) <= radiusM;
}

module.exports = { haversineMeters, coordsFromGeoPoint, isWithinMeters, EARTH_RADIUS_M };
