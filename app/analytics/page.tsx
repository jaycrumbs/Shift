"use client";

import { useEffect, useState } from "react";
import { SITE_LABELS, ROLE_LABELS, CORAL } from "@/lib/constants";
import { formatDateShort } from "@/lib/format";
import AppHeader from "@/components/AppHeader";

interface Analytics {
  total: number;
  filled: number;
  open: number;
  fillRate: number;
  bySite: Record<string, { total: number; filled: number }>;
  byRole: Record<string, { total: number; filled: number }>;
  byDow: Record<string, number>;
  topStaff: { name: string; count: number }[];
  recent: {
    id: string;
    date: string;
    site: string;
    roleGroup: string;
    status: string;
    staffName: string | null;
    claimedByName: string | null;
    createdAt: string;
  }[];
}

function Bar({ value, max, color = CORAL }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="flex-1 bg-gray-100 rounded-full h-2 overflow-hidden">
      <div className="h-2 rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

const DOW_ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SITE_ORDER = ["NEWTON", "CAMBRIDGE", "BROOKLINE", "WOBURN"];
const ROLE_ORDER = ["MD", "APP", "NURSE", "NON_NURSE"];

export default function AnalyticsPage() {
  const [data, setData] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch("/api/analytics").then((r) => r.json()).then(setData);
  }, []);

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400 text-sm">Loading…</div>
    );
  }

  const maxDow = Math.max(...Object.values(data.byDow), 1);
  const maxSite = Math.max(...Object.values(data.bySite).map((v) => v.total), 1);
  const maxRole = Math.max(...Object.values(data.byRole).map((v) => v.total), 1);
  const maxStaff = data.topStaff[0]?.count ?? 1;

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader activePage="analytics" />

      <main className="flex-1 px-4 sm:px-6 py-6 max-w-6xl mx-auto w-full space-y-6">
        <h2 className="text-xl font-bold text-gray-900">Analytics</h2>

        {/* Summary cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Requests", value: data.total, color: "text-gray-900" },
            { label: "Filled", value: data.filled, color: "text-green-600" },
            { label: "Open", value: data.open, color: "text-amber-600" },
            { label: "Fill Rate", value: `${data.fillRate}%`, color: "text-gray-900" },
          ].map((s) => (
            <div key={s.label} className="bg-white border border-gray-200 rounded-xl p-5 text-center">
              <p className={`text-3xl font-bold ${s.color}`}>{s.value}</p>
              <p className="text-xs text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* By site */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="font-semibold text-sm text-gray-700 mb-4">Call-outs by Site</h3>
            <div className="space-y-3">
              {SITE_ORDER.filter((s) => data.bySite[s]).map((site) => {
                const { total, filled } = data.bySite[site];
                return (
                  <div key={site} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-24 shrink-0">{SITE_LABELS[site]}</span>
                    <Bar value={total} max={maxSite} />
                    <span className="text-sm font-medium text-gray-900 w-6 text-right">{total}</span>
                    <span className="text-xs text-green-600 w-16 text-right">{filled} filled</span>
                  </div>
                );
              })}
              {Object.keys(data.bySite).length === 0 && <p className="text-sm text-gray-400">No data yet</p>}
            </div>
          </div>

          {/* By role */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="font-semibold text-sm text-gray-700 mb-4">Call-outs by Role</h3>
            <div className="space-y-3">
              {ROLE_ORDER.filter((r) => data.byRole[r]).map((role) => {
                const { total, filled } = data.byRole[role];
                return (
                  <div key={role} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-24 shrink-0">{ROLE_LABELS[role]}</span>
                    <Bar value={total} max={maxRole} />
                    <span className="text-sm font-medium text-gray-900 w-6 text-right">{total}</span>
                    <span className="text-xs text-green-600 w-16 text-right">{filled} filled</span>
                  </div>
                );
              })}
              {Object.keys(data.byRole).length === 0 && <p className="text-sm text-gray-400">No data yet</p>}
            </div>
          </div>

          {/* By day of week */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="font-semibold text-sm text-gray-700 mb-4">Call-outs by Day of Week</h3>
            <div className="space-y-3">
              {DOW_ORDER.map((dow) => (
                <div key={dow} className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 w-8 shrink-0">{dow}</span>
                  <Bar value={data.byDow[dow] ?? 0} max={maxDow} />
                  <span className="text-sm font-medium text-gray-900 w-6 text-right">{data.byDow[dow] ?? 0}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top staff */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <h3 className="font-semibold text-sm text-gray-700 mb-4">Most Call-outs by Staff</h3>
            {data.topStaff.length === 0 ? (
              <p className="text-sm text-gray-400">No data yet</p>
            ) : (
              <div className="space-y-3">
                {data.topStaff.map(({ name, count }) => (
                  <div key={name} className="flex items-center gap-3">
                    <span className="text-sm text-gray-600 w-32 truncate shrink-0">{name}</span>
                    <Bar value={count} max={maxStaff} />
                    <span className="text-sm font-medium text-gray-900 w-6 text-right">{count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent activity */}
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="font-semibold text-sm text-gray-700">Recent Call-out Activity</h3>
          </div>
          {data.recent.length === 0 ? (
            <p className="px-5 py-6 text-sm text-gray-400">No activity yet</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {data.recent.map((r) => (
                <div key={r.id} className="px-5 py-3 flex items-center justify-between gap-4 flex-wrap">
                  <div className="flex items-center gap-3">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${
                      r.status === "FILLED" ? "bg-green-500" :
                      r.status === "OPEN" ? "bg-amber-400" : "bg-gray-300"
                    }`} />
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {r.staffName ? `${r.staffName} —` : ""} {SITE_LABELS[r.site]} · {ROLE_LABELS[r.roleGroup]}
                      </p>
                      <p className="text-xs text-gray-400">{formatDateShort(r.date)}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    {r.status === "FILLED" ? (
                      <span className="text-xs text-green-700 font-medium">Covered by {r.claimedByName}</span>
                    ) : r.status === "OPEN" ? (
                      <span className="text-xs text-amber-600 font-medium">Open</span>
                    ) : (
                      <span className="text-xs text-gray-400">Cancelled</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
