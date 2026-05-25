import { Shield } from "lucide-react";
import { rankConfig } from "@/lib/gamification";

interface RankBadgeProps {
  badge: string;
  size?: "sm" | "md";
}

export const RankBadge = ({ badge, size = "md" }: RankBadgeProps) => {
  const config = rankConfig[badge] || rankConfig.bronze;
  const sizeClasses = size === "sm" ? "h-8 w-8" : "h-12 w-12";
  const iconSize = size === "sm" ? "h-4 w-4" : "h-6 w-6";

  return (
    <div className={`${sizeClasses} rounded-lg bg-gradient-to-br ${config.gradient} flex items-center justify-center shadow-lg`}>
      <Shield className={`${iconSize} text-white drop-shadow`} />
    </div>
  );
};
