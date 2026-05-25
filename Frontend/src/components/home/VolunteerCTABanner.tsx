import { Bike, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthModal } from "@/contexts/AuthModalContext";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

export const VolunteerCTABanner = () => {
  const { user } = useAuth();
  const { openRegister } = useAuthModal();

  return (
  <section className="py-20 bg-gradient-to-r from-orange-500 to-amber-500 text-white relative overflow-hidden">
    <div className="absolute inset-0 opacity-10"
      style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "24px 24px" }}
    />
    <div className="container mx-auto px-4 text-center relative">
      <div className="inline-flex items-center justify-center h-16 w-16 rounded-full bg-white/20 mb-6">
        <Bike className="h-8 w-8 text-white" />
      </div>
      <h2 className="text-3xl md:text-4xl font-extrabold mb-4">
        Have a bike and 2 hours a week?
      </h2>
      <p className="text-lg text-white/90 max-w-xl mx-auto mb-8">
        Join our volunteer fleet. Pick up surplus food from nearby restaurants and bakeries, and
        deliver it to verified NGOs. Every trip you make feeds real families.
      </p>
      {user ? (
        <Button asChild size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold gap-2 shadow-lg">
          <Link to="/dashboard">Go to Dashboard <ArrowRight className="h-4 w-4" /></Link>
        </Button>
      ) : (
        <Button size="lg" className="bg-white text-orange-600 hover:bg-white/90 font-bold gap-2 shadow-lg" onClick={() => openRegister("volunteer")}>
          Sign Up as a Volunteer <ArrowRight className="h-4 w-4" />
        </Button>
      )}
    </div>
  </section>
  );
};
