import { RankBadge } from "./RankBadge";
import { Progress } from "@/components/ui/progress";

interface GamificationHeaderProps {
  name: string;
  badge: string;
  rank: string;
  points?: number;
  nextRankPoints?: number;
  nextRank?: string;
  stat?: { label: string; value: string | number };
}

export const GamificationHeader = ({ name, badge, rank, points, nextRankPoints, nextRank, stat }: GamificationHeaderProps) => {
  const progress = points && nextRankPoints ? (points / nextRankPoints) * 100 : 0;

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-primary/10 to-secondary/10 border">
      <RankBadge badge={badge} />
      <div className="flex-1 min-w-0">
        <h2 className="text-lg font-bold truncate">{name}</h2>
        <p className="text-sm text-muted-foreground">{rank}</p>
        {points !== undefined && nextRankPoints && (
          <div className="mt-2 space-y-1">
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-muted-foreground">{points}/{nextRankPoints} pts to {nextRank}</p>
          </div>
        )}
      </div>
      {stat && (
        <div className="text-right shrink-0">
          <p className="text-2xl font-extrabold text-primary">{stat.value}</p>
          <p className="text-xs text-muted-foreground">{stat.label}</p>
        </div>
      )}
    </div>
  );
};
