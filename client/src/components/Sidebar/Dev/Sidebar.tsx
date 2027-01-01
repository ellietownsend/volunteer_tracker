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
      { label: "Statistics & Reports", href: "/education", icon: ChartSpline },
      { label: "Summary", href: "/education", icon: FileTextSparkles },
      { label: "Daily Calendar", href: "/education", icon: CalendarDays },
    ],
  },
  {
    title: "Tools",
    items: [{ label: "Settings", href: "/settings", icon: Settings }],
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

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0f766e]";

const rowBase =
  "relative flex h-11 w-full cursor-pointer items-center rounded-xl text-[.9rem] font-semibold " +
  `transition-colors focus-visible:-outline-offset-2 ${focusRing}`;

const rowIdle = "text-[var(--dark)] hover:bg-[#ecfdfb] hover:text-[#0f766e]";
const rowActive = "bg-[#ecfdfb] text-[#0f766e]";

export default function Sidebar({
  sections = defaultSections,
  activeHref = "/",
  onNavigate,
  defaultCollapsed = false,
  className = "",
}: SidebarProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const { session } = useAuth();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>, href: string) => {
    // Let the browser handle open-in-new-tab and similar clicks.
    if (!onNavigate || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(href);
  };

  const rowLayout = collapsed ? "justify-center" : "gap-3 px-3";
  const labelClass = collapsed ? "sr-only" : "whitespace-nowrap";

  return (
    <aside
      className={`relative h-full shrink-0 rounded-2xl border border-solid border-[#e5e7eb] bg-white text-[var(--dark)] transition-[width] duration-300 [font-family:Inter,'Segoe_UI',sans-serif] ${
        collapsed ? "w-21" : "w-65.5"
      } ${className}`}
    >
      {/* Bump on the right edge that holds the collapse button */}
      <svg
        aria-hidden="true"
        viewBox="0 0 17 45.25"
        className="pointer-events-none absolute left-full top-[37px] h-[45.25px] w-[17px] overflow-visible"
      >
        <path
          fill="white"
          d="M0 0H.5A8 8 0 0 0 5.83 7.54A16 16 0 0 1 5.83 37.71A8 8 0 0 0 .5 45.25H0Z"
        />
        <path
          fill="none"
          stroke="#e5e7eb"
          d="M.5 0A8 8 0 0 0 5.83 7.54A16 16 0 0 1 5.83 37.71A8 8 0 0 0 .5 45.25"
        />
      </svg>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        aria-expanded={!collapsed}
        className={`absolute -right-[11.5px] top-[48.5px] z-10 flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-full bg-[#61ccc3] text-white transition-colors hover:bg-[#0f766e] focus-visible:outline-offset-2 ${focusRing}`}
      >
        <ChevronLeft
          size={14}
          strokeWidth={2.5}
          className={`transition-transform duration-300 ${collapsed ? "rotate-180" : ""}`}
        />
      </button>

      <div className="flex h-full flex-col overflow-y-auto overflow-x-hidden rounded-2xl px-4 py-8">
        {/* min-h keeps the nav clear of the button when collapsed */}
        <div className="mb-8 min-h-[60px] shrink-0 px-3">
          {!collapsed && (
            <>
              <div className="text-2xl font-bold leading-tight text-[var(--dark)]">
                {organizationName}
              </div>
              <div className="logged-in-user mt-2 text-[.82rem] text-[var(--gray)]">
                Logged in with:{" "}
                <strong
                  className="block truncate font-semibold text-[var(--dark)]"
                  title={session?.user?.email ?? undefined}
                >
                  {session?.user?.email || "User"}
                </strong>
              </div>
            </>
          )}
        </div>

        <nav aria-label="Main" className="flex flex-col gap-6">
          {sections.map((section) => (
            <div key={section.title}>
              <h2
                className={
                  collapsed
                    ? "sr-only"
                    : "mb-2 px-3 text-[.82rem] font-semibold text-[var(--gray)]"
                }
              >
                {section.title}
              </h2>
              <ul className="flex flex-col gap-1">
                {section.items.map(({ label, href, icon: Icon }) => {
                  const active = href === activeHref;
                  return (
                    <li key={label}>
                      <a
                        href={href}
                        onClick={(event) => handleClick(event, href)}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? label : undefined}
                        className={`${rowBase} ${rowLayout} ${active ? rowActive : rowIdle}`}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-full bg-[#61ccc3]"
                          />
                        )}
                        <Icon size={22} strokeWidth={1.75} className="shrink-0" />
                        <span className={labelClass}>{label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-6 shrink-0 border-t border-solid border-[#e5e7eb] pt-4">
          <button
            type="button"
            onClick={logout}
            title={collapsed ? "Log out" : undefined}
            className={`${rowBase} ${rowLayout} ${rowIdle}`}
          >
            <LogOut size={22} strokeWidth={1.75} className="shrink-0" />
            <span className={labelClass}>Log out</span>
          </button>
        </div>
      </div>
    </aside>
  );
}