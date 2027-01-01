import { useState, type MouseEvent } from "react";
import {
  ChevronLeft,
  ChartSpline,
  CalendarDays,
  LayoutGrid,
  LibraryBig,
  LogOut,
  ClockX,
  FileTextSparkles,
  Settings,
  Hourglass,
  type LucideIcon,
} from "lucide-react";
import { organizationName } from "../../../../../shared/utils/lib";
import { logout } from "../../../services/logout";
import { useAuth } from "../../../context/AuthContext";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

// Replace these with your own sections and links.
const defaultSections: NavSection[] = [
  {
    title: "General",
    items: [
      { label: "Dashboard", href: "/", icon: LayoutGrid },
      { label: "Volunteer Information", href: "/schedule", icon: LibraryBig },
      { label: "Inactive Volunteers", href: "/patients", icon: ClockX },
      { label: "Volunteer Hours", href: "/reports", icon: Hourglass },
      { label: "Statitics & Reports", href: "/education", icon: ChartSpline },
      { label: "Summary", href: "/education", icon: FileTextSparkles },
      { label: "Daily Calender", href: "/education", icon: CalendarDays },
    ],
  },
  {
    title: "Tools",
    items: [
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export interface SidebarProps {
  sections?: NavSection[];
  /** href of the current page; the matching item is highlighted. */
  activeHref?: string;
  /** Pass your router's navigate function. Without it, items are plain links. */
  onNavigate?: (href: string) => void;
  defaultCollapsed?: boolean;
  className?: string;
}

const rowBase =
  "flex h-[50px] w-full items-center rounded-md text-base transition-colors " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ECB9DA]";

export default function Sidebar({
  sections = defaultSections,
  activeHref = "/",
  onNavigate,
  defaultCollapsed = false,
  className = "",
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  const handleClick = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    // Let the browser handle open-in-new-tab and similar clicks.
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(href);
  };

  const labelClass = collapsed ? "sr-only" : "whitespace-nowrap";
  const {session} = useAuth();
  
  return (
    <aside
      className={`relative h-full shrink-0 rounded-[20px] bg-[#111111] text-[#F5F1E6] transition-[width] duration-300 ${
        collapsed ? "w-[84px]" : "w-[262px]"
      } ${className}`}
    >
      {/* Bump on the right edge that holds the collapse button */}
      <svg
        aria-hidden="true"
        viewBox="0 0 16 45.25"
        className="pointer-events-none absolute left-full top-[37px] -ml-px h-[45.25px] w-4 fill-[#111111]"
      >
        <path d="M0 0A8 8 0 0 0 5.33 7.54A16 16 0 0 1 5.33 37.71A8 8 0 0 0 0 45.25Z" />
      </svg>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        className="absolute -right-[11px] top-[48.5px] z-10 flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#ECB9DA] text-[#111111] transition-colors hover:bg-[#F5D0E8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ECB9DA]"
      >
        <ChevronLeft
          size={14}
          strokeWidth={2}
          className={`transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
        />
      </button>

      <div className="flex h-full flex-col overflow-y-auto overflow-x-hidden rounded-[20px] px-[30px] pb-8 pt-8">
        <div className="mb-10 shrink-0 text-center text-[40px] font-medium leading-[54px] tracking-tight">
          {collapsed ? '' : organizationName}
        </div>

         {!collapsed && (
            <div className="logged-in-user mt-2 text-sm text-[#9A978F]">
            Logged in with:{" "}
            <strong
                className="block truncate font-medium text-[#F5F1E6]"
                title={session?.user?.email ?? undefined}
            >
                {session?.user?.email || "User"}
            </strong>
            </div>
        )}

        <nav aria-label="Main" className="flex flex-col gap-10">
          {sections.map((section) => (
            <div key={section.title}>
              <h2
                className={`mb-3 text-base font-normal text-[#9A978F] ${collapsed ? "sr-only" : ""}`}
              >
                {section.title}
              </h2>
              <ul>
                {section.items.map(({ label, href, icon: Icon }) => {
                  const active = href === activeHref;
                  return (
                    <li key={href}>
                      <a
                        href={href}
                        onClick={(event) => handleClick(event, href)}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? label : undefined}
                        className={`${rowBase} ${active ? "text-[#ECB9DA]" : "hover:text-[#ECB9DA]"}`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className={`h-7 w-0.5 shrink-0 bg-[#ECB9DA]/60 ${
                              collapsed ? "-ml-3 mr-2.5" : "mr-3"
                            }`}
                          />
                        )}
                        <Icon size={24} strokeWidth={1.5} className="shrink-0" />
                        <span className={collapsed ? labelClass : `ml-[22px] ${labelClass}`}>
                          {label}
                        </span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <button
          type="button"
          onClick={logout}
          title={collapsed ? "Log out" : undefined}
          className={`${rowBase} mt-[30px] shrink-0 hover:text-[#ECB9DA]`}
        >
          <LogOut size={24} strokeWidth={1.5} className="shrink-0" />
          <span className={collapsed ? labelClass : `ml-[22px] ${labelClass}`}>Log out</span>
        </button>
      </div>
    </aside>
  );
}