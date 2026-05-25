import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Building2, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

type PublicNGO = {
  id: string;
  name: string;
  food_type_preferences: string[];
  operating_hours: { open: string; close: string };
  capacity_status: boolean;
  shortage_mode: boolean;
  trust_score: number;
  beneficiary_count: number;
  fill_percent: number;
};

const FoodTag = ({ label }: { label: string }) => {
  const colors: Record<string, string> = {
    VEG: "bg-green-100 text-green-700",
    NON_VEG: "bg-red-100 text-red-700",
    BAKED: "bg-amber-100 text-amber-700",
    PACKAGED: "bg-blue-100 text-blue-700",
    COOKED: "bg-orange-100 text-orange-700",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${colors[label] || "bg-muted text-muted-foreground"}`}>
      {label}
    </span>
  );
};

export const NGODirectory = () => {
  const { data: ngos = [], isLoading } = useQuery<PublicNGO[]>({
    queryKey: ["ngos", "public"],
    queryFn: () => api("/api/ngos/public"),
    staleTime: 120_000,
  });

  return (
    <section className="py-16 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="flex items-center gap-2 justify-center mb-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h2 className="text-2xl md:text-3xl font-bold">NGO Partners</h2>
        </div>
        <p className="text-center text-muted-foreground text-sm mb-10">
          Verified organisations ready to receive your surplus food
        </p>

        {isLoading ? (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="min-w-[240px] h-40 rounded-xl bg-muted animate-pulse shrink-0" />
            ))}
          </div>
        ) : ngos.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No verified NGOs yet.</p>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-3 -mx-4 px-4">
            {ngos.map((ngo) => (
              <Card key={ngo.id} className="min-w-[240px] max-w-[260px] shrink-0 hover:shadow-lg transition-shadow">
                <CardContent className="pt-5 pb-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-sm leading-snug">{ngo.name}</p>
                    {ngo.trust_score >= 4.5 && (
                      <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" title="High trust score" />
                    )}
                  </div>

                  {/* Capacity chip */}
                  {ngo.shortage_mode ? (
                    <div className="flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 rounded-full px-2 py-0.5 w-fit">
                      <AlertTriangle className="h-3 w-3" /> Shortage Mode
                    </div>
                  ) : ngo.capacity_status ? (
                    <div className="flex items-center gap-1 text-xs font-medium text-green-600 bg-green-50 rounded-full px-2 py-0.5 w-fit">
                      <CheckCircle2 className="h-3 w-3" /> Accepting
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 rounded-full px-2 py-0.5 w-fit">
                      <XCircle className="h-3 w-3" /> At Capacity
                    </div>
                  )}

                  {/* Fill gauge */}
                  <div>
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>Storage</span>
                      <span>{ngo.fill_percent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          ngo.fill_percent > 85 ? "bg-red-500" : ngo.fill_percent > 60 ? "bg-amber-500" : "bg-green-500"
                        }`}
                        style={{ width: `${Math.min(ngo.fill_percent, 100)}%` }}
                      />
                    </div>
                  </div>

                  {/* Food preferences */}
                  <div className="flex flex-wrap gap-1">
                    {ngo.food_type_preferences.slice(0, 3).map((f) => <FoodTag key={f} label={f} />)}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {ngo.operating_hours.open}–{ngo.operating_hours.close} &nbsp;·&nbsp;
                    {ngo.beneficiary_count} beneficiaries
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
