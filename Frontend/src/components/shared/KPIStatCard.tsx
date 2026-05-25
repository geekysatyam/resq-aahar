import { ReactNode } from "react";
import { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface KPIStatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: "primary" | "secondary" | "neutral";
  hint?: ReactNode;
  className?: string;
}

const toneStyles = {
  primary: "bg-primary/10 text-primary",
  secondary: "bg-secondary/10 text-secondary",
  neutral: "bg-muted text-muted-foreground",
};

export const KPIStatCard = ({ label, value, subtitle, icon: Icon, tone = "primary", hint, className }: KPIStatCardProps) => {
  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
          </div>
          <div className={cn("h-9 w-9 rounded-full flex items-center justify-center", toneStyles[tone])}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        {hint && <div className="mt-3 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
};
