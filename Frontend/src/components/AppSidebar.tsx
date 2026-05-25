import {
  Store, Truck, Building2, LayoutDashboard, LogOut, Camera,
  LineChart, Activity, Radar, Route, UserCircle2, Bell, CheckCheck,
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel,
  SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton,
  SidebarFooter, useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import { RankBadge } from "@/components/shared/RankBadge";
import { donorRankFromPoints, volunteerRankFromPoints } from "@/lib/gamification";
import { useNotifications } from "@/hooks/useNotifications";

const roleMenus = {
  donor: [
    { title: "Journey", url: "/dashboard", icon: Store, end: true },
    { title: "Log Surplus", url: "/dashboard/log-surplus", icon: Camera },
    { title: "Stats", url: "/dashboard/stats", icon: LineChart },
    { title: "Live Tracking", url: "/dashboard/tracking", icon: Activity },
  ],
  volunteer: [
    { title: "Journey", url: "/dashboard", icon: Truck, end: true },
    { title: "Nearby Pickups", url: "/dashboard/pickups", icon: Radar },
    { title: "Active Delivery", url: "/dashboard/active", icon: Route },
    { title: "Stats", url: "/dashboard/stats", icon: LineChart },
  ],
  ngo: [
    { title: "Journey", url: "/dashboard", icon: Building2, end: true },
    { title: "Inbound", url: "/dashboard/inbound", icon: Activity },
    { title: "Capacity & Stats", url: "/dashboard/stats", icon: LineChart },
    { title: "Profile / KYC", url: "/dashboard/profile", icon: UserCircle2 },
  ],
  admin: [
    { title: "Overview", url: "/dashboard", icon: LayoutDashboard, end: true },
    { title: "Donor View", url: "/dashboard/donor", icon: Store },
    { title: "Volunteer View", url: "/dashboard/volunteer", icon: Truck },
    { title: "NGO View", url: "/dashboard/ngo", icon: Building2 },
  ],
  super_admin: [
    { title: "Overview", url: "/dashboard", icon: LayoutDashboard, end: true },
    { title: "Donor View", url: "/dashboard/donor", icon: Store },
    { title: "Volunteer View", url: "/dashboard/volunteer", icon: Truck },
    { title: "NGO View", url: "/dashboard/ngo", icon: Building2 },
  ],
};

function NotificationBell() {
  const { notifications, unread, markAllRead, markRead } = useNotifications();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-8 w-8">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-red-500 text-[10px] text-white flex items-center justify-center font-bold">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent side="right" align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <p className="font-semibold text-sm">Notifications</p>
          {unread > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 text-xs gap-1"
              onClick={() => { markAllRead(); setOpen(false); }}
            >
              <CheckCheck className="h-3 w-3" /> Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-72 overflow-y-auto divide-y">
          {notifications.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">No notifications yet.</p>
          )}
          {notifications.map((n) => (
            <button
              key={n._id}
              onClick={() => markRead(n._id)}
              className={`w-full text-left px-4 py-3 hover:bg-muted/50 transition-colors ${!n.read ? "bg-primary/5" : ""}`}
            >
              <p className={`text-xs leading-snug ${!n.read ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                {n.message}
              </p>
              <p className="text-[10px] text-muted-foreground mt-1">
                {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
              </p>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function AppSidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  if (!user) return null;

  const badge =
    user.role === "donor"
      ? donorRankFromPoints(user.points ?? 0).badge
      : user.role === "volunteer"
        ? volunteerRankFromPoints(user.points ?? 0).badge
        : "silver";

  const menuRole = (user.role === "admin" || user.role === "super_admin") ? user.role : user.role;
  const items = roleMenus[menuRole as keyof typeof roleMenus] ?? roleMenus.donor;

  const quickStats = [
    { label: "Points", value: user.points ?? 0 },
    ...(user.role === "ngo"
      ? [{ label: "Inventory", value: `${user.current_inventory_kg ?? 0}kg` }]
      : []),
  ];

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>
            {!collapsed && (
              <span className="text-base font-extrabold">
                <span className="text-sidebar-primary">ResQ</span>aahar
              </span>
            )}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.end}
                      className="hover:bg-sidebar-accent/50"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
            {!collapsed && (
              <div className="mt-4 rounded-lg border border-sidebar-border/60 p-3 space-y-3 bg-sidebar-accent/20">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-sidebar-foreground/70">Quick view</p>
                <div className="space-y-1.5">
                  {quickStats.map((s) => (
                    <div key={s.label} className="flex items-center justify-between text-xs">
                      <span className="text-sidebar-foreground/70">{s.label}</span>
                      <Badge variant="outline" className="h-5 text-[10px]">{s.value}</Badge>
                    </div>
                  ))}
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full h-8 text-xs"
                  onClick={() => navigate("/dashboard")}
                >
                  Open dashboard
                </Button>
              </div>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        {!collapsed && (
          <div className="flex items-center gap-2 mb-2">
            <RankBadge badge={badge} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium truncate text-sidebar-foreground">{user.name}</p>
              <p className="text-[10px] text-sidebar-foreground/60 capitalize">{user.role}</p>
            </div>
            <NotificationBell />
          </div>
        )}
        {collapsed && (
          <div className="flex justify-center mb-1">
            <NotificationBell />
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className="w-full justify-start text-sidebar-foreground/70 hover:text-sidebar-foreground"
        >
          <LogOut className="h-4 w-4 mr-2" />
          {!collapsed && "Logout"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
