export const rankConfig: Record<string, { label: string; color: string; gradient: string }> = {
  gold: {
    label: "Sustenance Partner",
    color: "hsl(45, 90%, 50%)",
    gradient: "from-yellow-400 via-amber-500 to-yellow-600",
  },
  silver: {
    label: "Maha-Annadata",
    color: "hsl(220, 15%, 65%)",
    gradient: "from-slate-300 via-slate-400 to-slate-500",
  },
  bronze: {
    label: "Annadata",
    color: "hsl(25, 60%, 50%)",
    gradient: "from-orange-300 via-orange-400 to-orange-500",
  },
};

export function volunteerRankFromPoints(points: number) {
  const p = points ?? 0;
  if (p >= 500) return { badge: "gold", rank: "Golden Courier" };
  if (p >= 101) return { badge: "silver", rank: "ResQaahar Vanguard" };
  return { badge: "bronze", rank: "Community Rider" };
}

export function donorRankFromPoints(points: number) {
  const p = points ?? 0;
  if (p >= 500)
    return { badge: "gold", rank: "Sustenance Partner", nextRank: undefined, nextRankPoints: undefined };
  if (p >= 101)
    return { badge: "silver", rank: "Maha-Annadata", nextRank: "Sustenance Partner", nextRankPoints: 500 };
  return { badge: "bronze", rank: "Annadata", nextRank: "Maha-Annadata", nextRankPoints: 101 };
}
