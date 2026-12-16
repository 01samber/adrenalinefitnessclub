import type { SidebarItem } from "@/components/layout/Sidebar";

export const ownerSidebarItems: SidebarItem[] = [
  { label: "Control Center", href: "/owner/dashboard", icon: "dashboard" },
  { label: "Squad", href: "/owner/clients", icon: "squad" },
  { label: "Payments", href: "/owner/payments", icon: "revenue" },
  { label: "PT integrated session", href: "/owner/pt-sessions", icon: "membership" },
  { label: "Memberships", href: "/owner/subscriptions", icon: "membership" },
  { label: "Sessions", href: "/owner/bookings", icon: "sessions" },
  { label: "Progress", href: "/owner/measurements", icon: "progress" },
  { label: "Analytics", href: "/owner/reports", icon: "analytics" },
];
