import { Flame, Award, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { DashboardSection } from "@/components/shared/DashboardSection";

type QuestItem = { label: string; done: boolean };

interface GamificationPanelProps {
  streakDays?: number;
  level?: number;
  badges?: string[];
  weeklyProgress?: number;
  weeklyGoal?: number;
  quests?: QuestItem[];
}

export const GamificationPanel = ({
  streakDays = 0,
  level = 1,
  badges = [],
  weeklyProgress = 0,
  weeklyGoal = 100,
  quests = [],
}: GamificationPanelProps) => {
  const progress = weeklyGoal > 0 ? Math.min(100, Math.round((weeklyProgress / weeklyGoal) * 100)) : 0;

  return (
    <DashboardSection
      title="Impact Journey"
      description="Track streaks, weekly mission progress, and recently unlocked badges."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-lg border p-3 bg-background">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Flame className="h-3.5 w-3.5 text-orange-500" /> Streak
          </p>
          <p className="text-xl font-semibold mt-1">{streakDays} day{streakDays === 1 ? "" : "s"}</p>
          <p className="text-xs text-muted-foreground mt-1">Level {level}</p>
        </div>
        <div className="rounded-lg border p-3 bg-background">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Target className="h-3.5 w-3.5 text-primary" /> Weekly mission
          </p>
          <p className="text-sm mt-1">{weeklyProgress} / {weeklyGoal} pts</p>
          <Progress value={progress} className="h-2 mt-2" />
        </div>
        <div className="rounded-lg border p-3 bg-background">
          <p className="text-xs text-muted-foreground flex items-center gap-1">
            <Award className="h-3.5 w-3.5 text-secondary" /> Recent badges
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(badges.length ? badges.slice(0, 3) : ["Getting Started"]).map((b) => (
              <Badge key={b} variant="outline" className="text-[10px]">
                {b}
              </Badge>
            ))}
          </div>
        </div>
      </div>
      {quests.length > 0 && (
        <div className="rounded-lg border p-3 bg-background">
          <p className="text-xs font-medium mb-2">This week checklist</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs">
            {quests.map((q) => (
              <p key={q.label} className={q.done ? "text-secondary" : "text-muted-foreground"}>
                {q.done ? "✓" : "○"} {q.label}
              </p>
            ))}
          </div>
        </div>
      )}
    </DashboardSection>
  );
};
