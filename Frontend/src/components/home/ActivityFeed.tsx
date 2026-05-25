import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Activity, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

type ActivityItem = {
  id: string;
  donor_name: string;
  ngo_name: string;
  weight_kg: number;
  delivered_at: string;
};

export const ActivityFeed = () => {
  const { data = [] } = useQuery<ActivityItem[]>({
    queryKey: ["activity", "recent"],
    queryFn: () => api("/api/activity/recent"),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  return (
    <section className="py-16 bg-background">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 justify-center mb-2">
          <Activity className="h-5 w-5 text-primary animate-pulse" />
          <h2 className="text-2xl md:text-3xl font-bold text-center">Live Activity</h2>
        </div>
        <p className="text-center text-muted-foreground text-sm mb-10">
          Real-time deliveries happening across Amritsar
        </p>
        <div className="max-w-2xl mx-auto space-y-3">
          {data.length === 0 && (
            <p className="text-center text-muted-foreground py-8">No recent activity yet — be the first to donate!</p>
          )}
          {data.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3 rounded-xl border bg-card px-4 py-3 shadow-sm hover:shadow-md transition-shadow"
            >
              <span className="mt-1 h-2.5 w-2.5 rounded-full bg-green-500 shrink-0 animate-pulse" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">
                  <span className="text-primary">{item.donor_name}</span>
                  {" → "}
                  <span className="font-semibold">{item.weight_kg} kg</span>
                  {" → "}
                  <span className="text-secondary">{item.ngo_name}</span>
                </p>
              </div>
              <div className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                <Clock className="h-3 w-3" />
                {item.delivered_at
                  ? formatDistanceToNow(new Date(item.delivered_at), { addSuffix: true })
                  : "recently"}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
