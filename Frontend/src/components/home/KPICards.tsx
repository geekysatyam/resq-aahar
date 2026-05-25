import { Utensils, Users, Building2, Leaf } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

type PublicStats = {
  meals_rescued: number;
  active_volunteers: number;
  partner_ngos: number;
  co2_saved_kg: number;
};

function formatNum(n: number) {
  return n.toLocaleString("en-IN");
}

export const KPICards = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["public", "stats"],
    queryFn: () => api<PublicStats>("/api/stats/public"),
    staleTime: 60_000,
  });

  const kpis = [
    {
      icon: Utensils,
      label: "Deliveries completed",
      value: isError ? "—" : isLoading ? "…" : formatNum(data?.meals_rescued ?? 0),
      color: "text-primary",
    },
    {
      icon: Users,
      label: "Volunteers",
      value: isError ? "—" : isLoading ? "…" : formatNum(data?.active_volunteers ?? 0),
      color: "text-secondary",
    },
    {
      icon: Building2,
      label: "Verified NGOs",
      value: isError ? "—" : isLoading ? "…" : formatNum(data?.partner_ngos ?? 0),
      color: "text-primary",
    },
    {
      icon: Leaf,
      label: "CO₂ saved (kg)",
      value: isError ? "—" : isLoading ? "…" : formatNum(data?.co2_saved_kg ?? 0),
      color: "text-secondary",
    },
  ];

  return (
    <section className="py-16 bg-card">
      <div className="container mx-auto px-4">
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-10">Our impact</h2>
        <p className="text-center text-sm text-muted-foreground max-w-xl mx-auto -mt-6 mb-10">
          Live totals from the platform (completed donations, registered volunteers, KYC-approved NGOs, and recorded CO₂ savings).
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
          {kpis.map((k) => (
            <Card key={k.label} className="text-center border-none shadow-md hover:shadow-lg transition-shadow">
              <CardContent className="pt-6 pb-4">
                <k.icon className={`h-8 w-8 mx-auto mb-3 ${k.color}`} />
                <p className="text-2xl md:text-3xl font-extrabold">{k.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{k.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
};
