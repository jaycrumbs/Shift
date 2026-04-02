"use client";

import { useEffect, useState, useCallback } from "react";
import { SITES, SITE_LABELS } from "@/lib/constants";
import { formatTime } from "@/lib/format";

interface ScheduledShift {
  id: string;
  staffName: string;
  site: string;
  date: string;
  startTime: string;
  endTime: string;
  calledOut: boolean;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function getCalendarDays(year: number, month: number) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Find the Monday of the week containing the 1st
  const firstDow = new Date(year, month, 1).getDay(); // 0=Sun..6=Sat
  const daysBackToMonday = firstDow === 0 ? 6 : firstDow - 1;
  const gridStart = 1 - daysBackToMonday; // may be ≤0 (prev month)

  const cells: (number | null)[] = [];
  for (let gd = gridStart; ; gd++) {
    const dow = new Date(year, month, gd).getDay();
    if (dow >= 1 && dow <= 5) { // Mon–Fri only
      cells.push(gd >= 1 && gd <= daysInMonth ? gd : null);
    }
    // Stop after we've passed the end of the month and completed the week
    if (gd > daysInMonth && dow === 5) break;
    if (gd > daysInMonth + 7) break; // safety
  }
  return cells;
}

function monthKey(year: number, month: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}`;
}

function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

export default function ScheduleCalendar() {
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calSite, setCalSite] = useState("ALL");
  const [calShifts, setCalShifts] = useState<ScheduledShift[]>([]);
  const [calDay, setCalDay] = useState<string | null>(null);
  const [expandedCells, setExpandedCells] = useState<Set<string>>(new Set());

  const fetchCalendar = useCallback(async () => {
    const params = new URLSearchParams({ month: monthKey(calYear, calMonth) });
    if (calSite !== "ALL") params.set("site", calSite);
    const res = await fetch(`/api/schedule?${params}`);
    setCalShifts(await res.json());
  }, [calYear, calMonth, calSite]);

  useEffect(() => { fetchCalendar(); }, [fetchCalendar]);

  const today = todayStr();
  const cells = getCalendarDays(calYear, calMonth);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide">Monthly Schedule</h2>
        <div className="flex items-center gap-2">
          <select
            value={calSite}
            onChange={(e) => { setCalSite(e.target.value); setCalDay(null); }}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm text-gray-900"
          >
            <option value="ALL">All Sites</option>
            {SITES.map((s) => <option key={s} value={s}>{SITE_LABELS[s]}</option>)}
          </select>
          <button
            onClick={() => { const d = new Date(calYear, calMonth - 1); setCalYear(d.getFullYear()); setCalMonth(d.getMonth()); setCalDay(null); }}
            className="px-2 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 text-gray-900"
          >‹</button>
          <span className="text-sm font-medium w-28 text-center text-gray-900">
            {new Date(calYear, calMonth).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </span>
          <button
            onClick={() => { const d = new Date(calYear, calMonth + 1); setCalYear(d.getFullYear()); setCalMonth(d.getMonth()); setCalDay(null); }}
            className="px-2 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50 text-gray-900"
          >›</button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="grid grid-cols-5 border-b border-gray-200">
          {WEEKDAYS.map((d) => (
            <div key={d} className="px-2 py-2 text-xs font-medium text-gray-900 text-center">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-5 divide-x divide-y divide-gray-100">
          {cells.map((day, i) => {
            if (!day) return <div key={`empty-${i}`} className="bg-gray-50 min-h-[80px]" />;
            const dk = dateKey(calYear, calMonth, day);
            const dayShifts = calShifts.filter((s) => s.date === dk);
            const isToday = dk === today;
            const isSelected = dk === calDay;
            const hasCallout = dayShifts.some((s) => s.calledOut);

            return (
              <div
                key={dk}
                onClick={() => setCalDay(calDay === dk ? null : dk)}
                className={`min-h-[80px] p-2 cursor-pointer transition-colors
                  ${isSelected ? "bg-blue-50 ring-1 ring-inset ring-blue-400" : "hover:bg-gray-50"}
                  ${hasCallout ? "border-l-2 border-l-red-400" : ""}`}
              >
                <div className={`text-xs font-semibold mb-1 w-6 h-6 flex items-center justify-center rounded-full
                  ${isToday ? "bg-blue-600 text-white" : "text-gray-700"}`}>
                  {day}
                </div>
                {dayShifts.length > 0 ? (
                  <div className="space-y-0.5">
                    {(expandedCells.has(dk) ? dayShifts : dayShifts.slice(0, 3)).map((s) => (
                      <div key={s.id} className={`text-xs truncate px-1 rounded ${s.calledOut ? "line-through text-gray-400" : "text-gray-700"}`}>
                        {calSite === "ALL" ? `${SITE_LABELS[s.site][0]} · ` : ""}{s.staffName}
                      </div>
                    ))}
                    {dayShifts.length > 3 && !expandedCells.has(dk) && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setExpandedCells((prev) => new Set(prev).add(dk)); }}
                        className="text-xs text-blue-500 hover:text-blue-700 px-1"
                      >
                        +{dayShifts.length - 3} more
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-gray-300">—</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {calDay && (() => {
        const dayShifts = calShifts.filter((s) => s.date === calDay);
        const bySite = SITES.reduce((acc, s) => {
          const ss = dayShifts.filter((x) => x.site === s);
          if (ss.length) acc[s] = ss;
          return acc;
        }, {} as Record<string, ScheduledShift[]>);
        return (
          <div className="mt-3 bg-white border border-gray-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-sm">
                {new Date(calDay + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              </h3>
              <button onClick={() => setCalDay(null)} className="text-gray-400 hover:text-gray-600 text-sm">✕</button>
            </div>
            {Object.keys(bySite).length === 0 ? (
              <p className="text-sm text-gray-400">No schedule for this day.</p>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {SITES.filter((s) => bySite[s]).map((site) => (
                  <div key={site}>
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{SITE_LABELS[site]}</p>
                    <div className="space-y-1">
                      {bySite[site].map((s) => (
                        <div key={s.id} className={`text-sm ${s.calledOut ? "line-through text-gray-400" : ""}`}>
                          <span className="font-medium">{s.staffName}</span>
                          <span className="text-gray-400 ml-1">{formatTime(s.startTime)}–{formatTime(s.endTime)}</span>
                          {s.calledOut && <span className="ml-1 text-xs text-red-500">out</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </section>
  );
}
