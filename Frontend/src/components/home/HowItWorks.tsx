import { Camera, Truck, HandHeart } from "lucide-react";

const steps = [
  { icon: Camera, title: "Donate", desc: "Snap a photo of surplus food — AI logs it instantly." },
  { icon: Truck, title: "Deliver", desc: "Volunteer drivers pick up and transport food safely." },
  { icon: HandHeart, title: "Feed", desc: "NGOs receive fresh meals for families in need." },
];

export const HowItWorks = () => (
  <section className="py-16">
    <div className="container mx-auto px-4 text-center">
      <h2 className="text-2xl md:text-3xl font-bold mb-12">How It Works</h2>
      <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
        {steps.map((s, i) => (
          <div key={s.title} className="relative flex flex-col items-center">
            <div className="h-16 w-16 rounded-full bg-primary/15 flex items-center justify-center mb-4">
              <s.icon className="h-8 w-8 text-primary" />
            </div>
            <span className="absolute -top-2 -right-2 md:right-auto md:-top-3 md:-left-1 h-7 w-7 rounded-full bg-secondary text-secondary-foreground text-xs font-bold flex items-center justify-center">
              {i + 1}
            </span>
            <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
            <p className="text-muted-foreground text-sm">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);
