import { useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/AppLayout";
import { DonorDashboard } from "@/components/donor/DonorDashboard";
import { VolunteerHub } from "@/components/volunteer/VolunteerHub";
import { NGODashboard } from "@/components/ngo/NGODashboard";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { Routes, Route } from "react-router-dom";
import { ReactElement } from "react";

const roleComponent: Record<string, ReactElement> = {
  donor: <DonorDashboard view="journey" />,
  volunteer: <VolunteerHub view="journey" />,
  ngo: <NGODashboard view="journey" />,
  admin: <AdminDashboard />,
  super_admin: <AdminDashboard />,
};

const DashboardRouter = () => {
  const { user } = useAuth();
  if (!user) return null;

  const main = roleComponent[user.role];

  return (
    <AppLayout>
      <Routes>
        <Route
          index
          element={
            main ?? (
              <p className="text-sm text-muted-foreground p-4 rounded-lg border border-destructive/30 bg-destructive/5">
                This account has an unrecognized role. Please contact an administrator.
              </p>
            )
          }
        />
        {user.role === "donor" && (
          <>
            <Route path="log-surplus" element={<DonorDashboard view="log" />} />
            <Route path="stats" element={<DonorDashboard view="stats" />} />
            <Route path="tracking" element={<DonorDashboard view="tracking" />} />
          </>
        )}
        {user.role === "volunteer" && (
          <>
            <Route path="pickups" element={<VolunteerHub view="pickups" />} />
            <Route path="active" element={<VolunteerHub view="active" />} />
            <Route path="stats" element={<VolunteerHub view="stats" />} />
          </>
        )}
        {user.role === "ngo" && (
          <>
            <Route path="inbound" element={<NGODashboard view="inbound" />} />
            <Route path="stats" element={<NGODashboard view="stats" />} />
            <Route path="profile" element={<NGODashboard view="profile" />} />
          </>
        )}
        {(user.role === "admin" || user.role === "super_admin") && (
          <>
            <Route path="donor" element={<DonorDashboard />} />
            <Route path="volunteer" element={<VolunteerHub />} />
            <Route path="ngo" element={<NGODashboard />} />
          </>
        )}
      </Routes>
    </AppLayout>
  );
};

export default DashboardRouter;
