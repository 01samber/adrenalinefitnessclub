import type { SidebarItem } from "@/components/layout/Sidebar";

export const clientSidebarItems: SidebarItem[] = [
  { label: "Performance Hub", href: "/client/dashboard", icon: "performance" },
  {
    label: "Payments",
    href: "/client/payments",
    icon: "revenue",
    disabled: true,
    badge: "Soon",
  },
  { label: "Sessions", href: "/client/bookings", icon: "sessions" },
  { label: "Progress", href: "/client/progress", icon: "progress" },
  {
    label: "Alerts",
    href: "/client/notifications",
    icon: "alerts",
    disabled: true,
    badge: "Soon",
  },
];
