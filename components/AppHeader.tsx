"use client";

import { CORAL } from "@/lib/constants";

type NavPage = "dashboard" | "schedule" | "analytics" | "requests";

interface AppHeaderProps {
  activePage: NavPage;
  /** Optional count of OPEN coverage requests — shows a badge on the Open Requests link */
  openCount?: number;
  /** Optional slot rendered after the nav links (e.g. date picker + action buttons on the dashboard) */
  actions?: React.ReactNode;
}

export default function AppHeader({ activePage, openCount, actions }: AppHeaderProps) {
  const link = (page: NavPage, href: string, label: React.ReactNode) => {
    const isActive = activePage === page;
    return (
      <a
        href={href}
        className={isActive ? undefined : "text-gray-500 hover:text-gray-900"}
        style={isActive ? { color: CORAL } : undefined}
      >
        {label}
      </a>
    );
  };

  return (
    <header className="bg-white border-b border-gray-200 px-4 sm:px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-4 sm:gap-6">
        <img src="/lumin-health-logo.png" alt="Lumin Health" className="h-12 w-auto" />
        <nav className="flex gap-3 sm:gap-4 text-sm font-bold">
          {link("dashboard", "/dashboard", "Schedule")}
          {link("schedule", "/schedule", "Import")}
          {link("analytics", "/analytics", "Analytics")}
          {link(
            "requests",
            "/requests",
            <span className="flex items-center gap-1">
              Open Requests
              {openCount != null && openCount > 0 && (
                <span
                  className="text-xs text-white rounded-full w-4 h-4 flex items-center justify-center font-bold"
                  style={{ backgroundColor: CORAL }}
                >
                  {openCount}
                </span>
              )}
            </span>,
          )}
        </nav>
      </div>
      {actions && <div className="flex items-center gap-2 sm:gap-3">{actions}</div>}
    </header>
  );
}
