import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Bot,
  FileSpreadsheet,
  Home,
  Package,
  RefreshCw,
  Scale,
} from "lucide-react";
import type { TranslationDictionary } from "@/lib/i18n/types";

export interface NavItem {
  id: keyof TranslationDictionary["nav"];
  href: string;
  icon: LucideIcon;
  mobilePrimary?: boolean;
}

export const DASHBOARD_NAV_ITEMS: NavItem[] = [
  { id: "home", href: "/", icon: Home, mobilePrimary: true },
  { id: "assistant", href: "/assistant", icon: Bot, mobilePrimary: true },
  { id: "bills", href: "/bills", icon: FileSpreadsheet, mobilePrimary: true },
  { id: "stock", href: "/stock", icon: Package, mobilePrimary: true },
  { id: "reorder", href: "/reorder", icon: RefreshCw, mobilePrimary: false },
  { id: "sales", href: "/sales", icon: BarChart3, mobilePrimary: false },
  { id: "suppliers", href: "/suppliers", icon: Scale, mobilePrimary: false },
];
