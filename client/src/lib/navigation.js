import {
  LayoutDashboard,
  Users,
  FolderKanban,
  Trophy,
  UserX,
  CalendarClock,
  Wallet,
  ChartPie,
  Settings,
  Bell,
  Receipt,
  Edit2,
  Briefcase,
} from "lucide-react";

export const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, moduleKey: "dashboard" }],
  },
  {
    label: "Pipeline",
    items: [
      { href: "/leads", label: "Leads", icon: Users, moduleKey: "leads" },
      { href: "/projects", label: "Projects", icon: FolderKanban, moduleKey: "projects" },
      { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, moduleKey: "follow_ups" },
      { href: "/clients", label: "Clients", icon: Trophy, moduleKey: "clients" },
      { href: "/lost-leads", label: "Lost Leads", icon: UserX, moduleKey: "leads" },
      { href: "/reminders", label: "Reminders", icon: Bell, moduleKey: "reminders" },
      { href: "/bills", label: "Bill Maker", icon: Receipt, moduleKey: "bills" },
      { href: "/writing-assistant", label: "Writing Assistant", icon: Edit2, moduleKey: "writing_assistant" },
    ],
  },
  {
    label: "Business",
    items: [
      { href: "/finance", label: "Finance", icon: Wallet, moduleKey: "finance" },
      { href: "/analytics", label: "Analytics", icon: ChartPie, moduleKey: "analytics" },
    ],
  },
  {
    label: "Office",
    items: [{ href: "/office", label: "Office", icon: Briefcase, moduleKey: "office" }],
  },
  {
    label: "System",
    items: [{ href: "/settings", label: "Settings", icon: Settings, moduleKey: "settings" }],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((section) => section.items);

export function findNavItem(pathname) {
  return (
    NAV_ITEMS.filter((item) => pathname.startsWith(item.href)).sort(
      (a, b) => b.href.length - a.href.length
    )[0] ?? null
  );
}
