"use client";

import { useEffect, useState, useCallback } from "react";
import { SITE_LABELS, ROLE_LABELS, CORAL } from "@/lib/constants";
import { formatTime, formatDateShort } from "@/lib/format";
import AppHeader from "@/components/AppHeader";

interface CoverageRequest {
  id: string;
  site: string;
  roleGroup: string;
  date: string;
  startTime: string;
  endTime: string;
  notes: string | null;
  status: string;
  claimToken: string;
  claimedByName: string | null;
  claimedAt: string | null;
  scheduledShift?: { staffName: string } | null;
  createdBy?: { name: string } | null;
}

const STATUS_TABS = ["OPEN", "FILLED", "CANCELLED"] as const;
type StatusTab = typeof STATUS_TABS[number];

export default function RequestsPage() {
  const [requests, setRequests] = useState<CoverageRequest[]>([]);
  const [tab, setTab] = useState<StatusTab>("OPEN");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    const res = await fetch("/api/coverage/all");
    if (res.ok) setRequests(await res.json());
  }, []);

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, 5000);
    return () => clearInterval(interval);
  }, [fetchRequests]);

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/claim/${token}`);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const cancelRequest = async (id: string) => {
    await fetch("/api/coverage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "CANCELLED" }),
    });
    fetchRequests();
  };

  const filtered = requests.filter((r) => r.status === tab);

  const tabCount = (s: StatusTab) => requests.filter((r) => r.status === s).length;

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activePage="requests"
        openCount={requests.filter((r) => r.status === "OPEN").length}
      />

      <main className="flex-1 p-6 max-w-5xl mx-auto w-full">
        <h2 className="text-lg font-semibold mb-4">Coverage Requests</h2>

        {/* Tabs */}
        <div className="flex gap-1 mb-5 bg-gray-100 rounded-xl p-1 w-fit">
          {STATUS_TABS.map((s) => (
            <button
              key={s}
              onClick={() => setTab(s)}
              className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                tab === s ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {s === "OPEN" ? "Open" : s === "FILLED" ? "Filled" : "Cancelled"}
              {tabCount(s) > 0 && (
                <span className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${
                  s === "OPEN" ? "bg-amber-100 text-amber-700" :
                  s === "FILLED" ? "bg-green-100 text-green-700" :
                  "bg-gray-200 text-gray-500"
                }`}>
                  {tabCount(s)}
                </span>
              )}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-10 text-center text-gray-400 text-sm">
            No {tab.toLowerCase()} requests
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((req) => (
              <div
                key={req.id}
                className={`bg-white rounded-xl p-4 flex items-center justify-between gap-4 border ${
                  req.status === "OPEN" ? "border-amber-200" :
                  req.status === "FILLED" ? "border-green-200" :
                  "border-gray-200 opacity-60"
                }`}
              >
                <div className="flex items-center gap-4">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    req.status === "OPEN" ? "bg-amber-400" :
                    req.status === "FILLED" ? "bg-green-500" : "bg-gray-300"
                  }`} />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">
                        {SITE_LABELS[req.site]} — {ROLE_LABELS[req.roleGroup]}
                      </span>
                      {req.scheduledShift?.staffName && (
                        <span className="text-xs bg-red-50 text-red-600 border border-red-100 px-2 py-0.5 rounded-full">
                          Call-out: {req.scheduledShift.staffName}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {formatDateShort(req.date)} · {formatTime(req.startTime)} – {formatTime(req.endTime)}
                    </p>
                    {req.notes && <p className="text-xs text-gray-400 mt-0.5">{req.notes}</p>}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {req.status === "FILLED" && (
                    <div className="text-right">
                      <p className="text-sm font-medium text-green-700">{req.claimedByName}</p>
                      <p className="text-xs text-gray-400">
                        {req.claimedAt ? new Date(req.claimedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                      </p>
                    </div>
                  )}
                  {req.status === "OPEN" && (
                    <>
                      <button
                        onClick={() => copyLink(req.claimToken)}
                        className="text-xs text-white px-3 py-1.5 rounded-lg"
                      style={{ backgroundColor: CORAL }}
                      >
                        {copiedToken === req.claimToken ? "Copied!" : "Copy Claim Link"}
                      </button>
                      <button
                        onClick={() => cancelRequest(req.id)}
                        className="text-xs text-gray-400 hover:text-red-600"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
