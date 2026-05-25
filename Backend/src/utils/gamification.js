function volunteerBadgeFromPoints(points) {
  const p = Number(points) || 0;
  if (p >= 500) return { badge: "gold", rank: "Golden Courier", earlyMs: 0 };
  if (p >= 101) return { badge: "silver", rank: "ResQaahar Vanguard", earlyMs: 30_000 };
  return { badge: "bronze", rank: "Community Rider", earlyMs: 30_000 };
}

function donorBadgeFromPoints(points) {
  const p = Number(points) || 0;
  if (p >= 500)
    return { badge: "gold", rank: "Sustenance Partner", nextRank: null, nextRankPoints: null };
  if (p >= 101)
    return {
      badge: "silver",
      rank: "Maha-Annadata",
      nextRank: "Sustenance Partner",
      nextRankPoints: 500,
    };
  return {
    badge: "bronze",
    rank: "Annadata",
    nextRank: "Maha-Annadata",
    nextRankPoints: 101,
  };
}

module.exports = { volunteerBadgeFromPoints, donorBadgeFromPoints };
