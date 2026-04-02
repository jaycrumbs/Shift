"use client";

import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import { SITES, SITE_LABELS, ROLE_LABELS, inferRoleGroup, CORAL, CORAL_DARK } from "@/lib/constants";
import { formatTime, formatDateLong } from "@/lib/format";
import AppHeader from "@/components/AppHeader";

const ScheduleCalendar = dynamic(() => import("@/components/ScheduleCalendar"), { ssr: false });

interface ScheduledShift {
  id: string;
  staffName: string;
  site: string;
  date: string;
  startTime: string;
  endTime: string;
  notes: string | null;
  calledOut: boolean;
  coverageRequest: CoverageRequest | null;
}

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
  scheduledShift?: ScheduledShift | null;
  createdBy?: { name: string };
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

const ROLE_BADGE: Record<string, { label: string; cls: string }> = {
  MD:        { label: "MD",    cls: "bg-blue-50 text-blue-700" },
  APP:       { label: "APP",   cls: "bg-purple-50 text-purple-700" },
  NURSE:     { label: "RN",    cls: "bg-green-50 text-green-700" },
  NON_NURSE: { label: "Clinical Staff", cls: "bg-gray-100 text-gray-600" },
};

export default function Dashboard() {
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [shifts, setShifts] = useState<ScheduledShift[]>([]);
  const [coverage, setCoverage] = useState<CoverageRequest[]>([]);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [newRequest, setNewRequest] = useState({ site: "NEWTON", roleGroup: "MD", date: todayStr(), startTime: "", endTime: "", notes: "" });
  const [nameQuery, setNameQuery] = useState("");
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [claimLink, setClaimLink] = useState<string | null>(null);
  const [callOutModal, setCallOutModal] = useState<{ shift: ScheduledShift; endDate: string } | null>(null);

  const fetchData = useCallback(async () => {
    const [shiftsRes, coverageRes] = await Promise.all([
      fetch(`/api/schedule?date=${selectedDate}`),
      fetch(`/api/coverage?date=${selectedDate}`),
    ]);
    setShifts(await shiftsRes.json());
    setCoverage(await coverageRes.json());
  }, [selectedDate]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const handleCallOut = async () => {
    if (!callOutModal) return;
    const { shift, endDate } = callOutModal;
    setCallOutModal(null);
    setSubmitting(true);

    // Fetch all shifts for this person in the date range
    const params = new URLSearchParams({ staffName: shift.staffName, startDate: shift.date, endDate });
    const res = await fetch(`/api/schedule?${params}`);
    const shiftsInRange: ScheduledShift[] = await res.json();

    const links: string[] = [];
    for (const s of shiftsInRange) {
      const roleGroup = inferRoleGroup(s.staffName, s.site) ?? "NURSE";
      const r = await fetch("/api/coverage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          site: s.site,
          roleGroup,
          date: s.date,
          startTime: s.startTime,
          endTime: s.endTime,
          notes: `Call-out: ${s.staffName}`,
          scheduledShiftId: s.id,
        }),
      });
      const data = await r.json();
      if (data.claimUrl) links.push(data.claimUrl);
    }

    setSubmitting(false);
    if (links.length === 1) setClaimLink(links[0]);
    else if (links.length > 1) setClaimLink(links.join("\n"));
    fetchData();
  };

  const handleUndoCallOut = async (shift: ScheduledShift) => {
    await fetch("/api/schedule", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: shift.id }),
    });
    fetchData();
  };

  const handleCreateRequest = async () => {
    setSubmitting(true);
    const res = await fetch("/api/coverage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newRequest, ...(selectedShiftId ? { scheduledShiftId: selectedShiftId } : {}) }),
    });
    const data = await res.json();
    setClaimLink(data.claimUrl);
    setShowRequestForm(false);
    setNameQuery("");
    setSelectedShiftId(null);
    setSubmitting(false);
    fetchData();
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/claim/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const cancelRequest = async (id: string) => {
    await fetch("/api/coverage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "CANCELLED" }),
    });
    fetchData();
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  };

  const shiftsBySite = SITES.reduce((acc, site) => {
    acc[site] = shifts
      .filter((s) => s.site === site)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return acc;
  }, {} as Record<string, ScheduledShift[]>);

  const openCoverage = coverage.filter((c) => c.status === "OPEN");
  const filledCoverage = coverage.filter((c) => c.status === "FILLED");
  const noScheduleImported = shifts.length === 0;
  const isToday = selectedDate === todayStr();

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader
        activePage="dashboard"
        openCount={openCoverage.length}
        actions={
          <>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="border border-gray-300 rounded-lg px-2 sm:px-3 py-1.5 text-sm"
            />
            <button
              onClick={() => setShowRequestForm(true)}
              className="text-white px-3 sm:px-4 py-1.5 rounded-lg text-sm font-medium"
              style={{ backgroundColor: CORAL }}
              onMouseOver={(e) => (e.currentTarget.style.backgroundColor = CORAL_DARK)}
              onMouseOut={(e) => (e.currentTarget.style.backgroundColor = CORAL)}
            >
              <span className="hidden sm:inline">+ Request Coverage</span>
              <span className="sm:hidden">+ Request</span>
            </button>
            <button onClick={logout} className="text-sm text-gray-500 hover:text-gray-900 hidden sm:block">Sign out</button>
          </>
        }
      />

      <main className="flex-1 px-4 sm:px-6 py-6 max-w-7xl mx-auto w-full space-y-6">

        {/* Claim link banner */}
        {claimLink && (() => {
          const links = claimLink.split("\n");
          const isMulti = links.length > 1;
          return (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-green-800 text-sm">
                    {isMulti ? `${links.length} coverage requests created!` : "Coverage request created!"}
                  </p>
                  {isMulti ? (
                    <div className="mt-1.5 space-y-1">
                      {links.map((l, i) => (
                        <p key={i} className="text-green-700 text-xs font-mono break-all">{l}</p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-green-700 text-xs mt-0.5 font-mono break-all">{claimLink}</p>
                  )}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => navigator.clipboard.writeText(claimLink)} className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-sm whitespace-nowrap">
                    Copy {isMulti ? "All" : "Link"}
                  </button>
                  <button onClick={() => setClaimLink(null)} className="text-green-700 text-sm px-2">✕</button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Date header */}
        <section>
          <div className="flex items-center gap-3 mb-4">
            <button
              onClick={() => {
                const d = new Date(selectedDate + "T00:00:00");
                d.setDate(d.getDate() - 1);
                setSelectedDate(d.toISOString().split("T")[0]);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-600 text-lg"
            >‹</button>
            <h2 className="text-xl font-bold text-gray-900">{formatDateLong(selectedDate)}</h2>
            {isToday && (
              <span className="text-xs font-semibold text-white px-2 py-0.5 rounded-full" style={{ backgroundColor: CORAL }}>Today</span>
            )}
            <button
              onClick={() => {
                const d = new Date(selectedDate + "T00:00:00");
                d.setDate(d.getDate() + 1);
                setSelectedDate(d.toISOString().split("T")[0]);
              }}
              className="w-8 h-8 flex items-center justify-center rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-600 text-lg"
            >›</button>
            {!isToday && (
              <button
                onClick={() => setSelectedDate(todayStr())}
                className="text-xs px-2.5 py-1 rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-500"
              >
                Today
              </button>
            )}
          </div>

          {noScheduleImported ? (
            <div className="bg-white border border-dashed border-gray-300 rounded-xl p-8 text-center">
              <p className="text-gray-500 text-sm font-medium">No schedule imported for this date</p>
              <a href="/schedule" className="text-sm mt-1 inline-block" style={{ color: CORAL }}>Import schedule →</a>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {SITES.map((site) => (
                <div key={site} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200">
                    <h3 className="font-semibold text-sm text-gray-900">{SITE_LABELS[site]}</h3>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {shiftsBySite[site].length === 0 ? (
                      <p className="px-4 py-4 text-sm text-gray-400 italic">No one scheduled</p>
                    ) : (
                      shiftsBySite[site].map((shift) => {
                        const role = inferRoleGroup(shift.staffName, shift.site);
                        const badge = role ? ROLE_BADGE[role] : null;
                        return (
                          <div key={shift.id} className={`px-4 py-3 ${shift.calledOut ? "bg-red-50" : ""}`}>
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className={`text-sm font-medium truncate ${shift.calledOut ? "line-through text-gray-400" : "text-gray-900"}`}>
                                    {shift.staffName}
                                  </p>
                                  {badge && (
                                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium shrink-0 ${badge.cls}`}>
                                      {badge.label}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-gray-500 mt-0.5">
                                  {formatTime(shift.startTime)} – {formatTime(shift.endTime)}
                                </p>
                                {shift.coverageRequest?.status === "FILLED" && shift.coverageRequest.claimedByName && (
                                  <p className="text-xs text-green-700 font-medium mt-1 flex items-center gap-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block shrink-0" />
                                    Covered by {shift.coverageRequest.claimedByName}
                                  </p>
                                )}
                              </div>

                              <div className="shrink-0">
                                {!shift.calledOut && (!shift.coverageRequest || shift.coverageRequest.status === "CANCELLED") && (
                                  <button
                                    onClick={() => setCallOutModal({ shift, endDate: shift.date })}
                                    className="text-xs bg-red-100 hover:bg-red-200 text-red-700 px-2 py-1 rounded-md"
                                  >
                                    Call Out
                                  </button>
                                )}
                                {shift.calledOut && (
                                  <button
                                    onClick={() => handleUndoCallOut(shift)}
                                    className="text-xs bg-red-100 hover:bg-gray-100 text-red-600 hover:text-gray-600 px-2 py-1 rounded-md"
                                    title="Undo call-out"
                                  >
                                    Out ↩
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Open coverage requests */}
        {openCoverage.length > 0 && (
          <section>
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">
              Open Coverage Requests ({openCoverage.length})
            </h2>
            <div className="space-y-3">
              {openCoverage.map((req) => (
                <div key={req.id} className="bg-white border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-4">
                    <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                    <div>
                      <p className="font-medium text-sm">{SITE_LABELS[req.site]} — {ROLE_LABELS[req.roleGroup]}</p>
                      <p className="text-xs text-gray-500">{formatDateLong(req.date)} · {formatTime(req.startTime)} – {formatTime(req.endTime)}</p>
                      {req.notes && <p className="text-xs text-gray-500 mt-0.5">{req.notes}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => copyLink(req.claimToken)}
                      className="text-xs px-3 py-1.5 rounded-lg text-white"
                      style={{ backgroundColor: CORAL }}
                    >
                      {copiedToken === req.claimToken ? "Copied!" : "Copy Claim Link"}
                    </button>
                    <button onClick={() => cancelRequest(req.id)} className="text-xs text-gray-400 hover:text-red-600 px-2 py-1.5">
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Filled coverage */}
        {filledCoverage.length > 0 && (
          <section>
            <h2 className="text-sm font-medium text-gray-500 uppercase tracking-wide mb-3">
              Filled ({filledCoverage.length})
            </h2>
            <div className="space-y-2">
              {filledCoverage.map((req) => (
                <div key={req.id} className="bg-white border border-green-200 rounded-xl p-4 flex items-center gap-4">
                  <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                  <div>
                    <p className="font-medium text-sm">{SITE_LABELS[req.site]} — {ROLE_LABELS[req.roleGroup]}</p>
                    <p className="text-xs text-gray-500">{formatDateLong(req.date)} · {formatTime(req.startTime)} – {formatTime(req.endTime)}</p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-sm font-medium text-green-700">{req.claimedByName}</p>
                    <p className="text-xs text-gray-400">
                      {req.claimedAt ? new Date(req.claimedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <ScheduleCalendar />
      </main>

      {/* Multi-day call-out modal */}
      {callOutModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-sm">
            <h2 className="font-semibold text-lg mb-1">Call Out</h2>
            <p className="text-sm text-gray-500 mb-5">
              Select the date range for <strong className="text-gray-900">{callOutModal.shift.staffName}</strong>'s call-out. A coverage request will be created for each day they're scheduled.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">First Day Out</label>
                <input
                  type="date"
                  value={callOutModal.shift.date}
                  disabled
                  className="w-full border border-gray-200 bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Last Day Out</label>
                <input
                  type="date"
                  value={callOutModal.endDate}
                  min={callOutModal.shift.date}
                  onChange={(e) => setCallOutModal({ ...callOutModal, endDate: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setCallOutModal(null)}
                className="flex-1 border border-gray-300 rounded-lg py-2 text-sm"
              >
                Cancel
              </button>
              <button
                onClick={handleCallOut}
                disabled={submitting}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50"
              >
                {submitting ? "Creating…" : "Confirm Call-Out"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request coverage modal */}
      {showRequestForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md">
            <h2 className="font-semibold text-lg mb-4">Request Coverage</h2>
            <div className="space-y-3">
              <div className="relative">
                <label className="block text-xs font-medium text-gray-600 mb-1">Staff Name</label>
                <input
                  type="text"
                  value={nameQuery}
                  onChange={(e) => setNameQuery(e.target.value)}
                  placeholder="Search by name…"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                />
                {nameQuery.length > 0 && (() => {
                  const matches = shifts.filter((s) =>
                    s.staffName.toLowerCase().includes(nameQuery.toLowerCase())
                  );
                  if (!matches.length) return null;
                  return (
                    <ul className="absolute z-10 w-full bg-white border border-gray-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
                      {matches.map((s) => (
                        <li
                          key={s.id}
                          onClick={() => {
                            const role = inferRoleGroup(s.staffName, s.site) ?? "NURSE";
                            setNewRequest({ ...newRequest, site: s.site, roleGroup: role, date: s.date, startTime: s.startTime, endTime: s.endTime });
                            setNameQuery(s.staffName);
                            setSelectedShiftId(s.id);
                          }}
                          className="px-3 py-2 text-sm hover:bg-red-50 cursor-pointer flex justify-between items-center"
                        >
                          <span className="font-medium">{s.staffName}</span>
                          <span className="text-xs text-gray-400">{SITE_LABELS[s.site]} · {formatTime(s.startTime)}–{formatTime(s.endTime)}</span>
                        </li>
                      ))}
                    </ul>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Site</label>
                  <select value={newRequest.site} onChange={(e) => setNewRequest({ ...newRequest, site: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                    {SITES.map((s) => <option key={s} value={s}>{SITE_LABELS[s]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Role Group</label>
                  <select value={newRequest.roleGroup} onChange={(e) => setNewRequest({ ...newRequest, roleGroup: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                    <option value="MD">MD</option>
                    <option value="APP">APP</option>
                    <option value="NURSE">Nurse</option>
                    <option value="NON_NURSE">Non-Nurse</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Date</label>
                <input type="date" value={newRequest.date} onChange={(e) => setNewRequest({ ...newRequest, date: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Start Time</label>
                  <input type="time" value={newRequest.startTime} onChange={(e) => setNewRequest({ ...newRequest, startTime: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">End Time</label>
                  <input type="time" value={newRequest.endTime} onChange={(e) => setNewRequest({ ...newRequest, endTime: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Notes (optional)</label>
                <input type="text" value={newRequest.notes} onChange={(e) => setNewRequest({ ...newRequest, notes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" placeholder="e.g. Extra coverage needed" />
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => { setShowRequestForm(false); setNameQuery(""); setSelectedShiftId(null); }} className="flex-1 border border-gray-300 rounded-lg py-2 text-sm">Cancel</button>
              <button onClick={handleCreateRequest} disabled={submitting || !newRequest.startTime || !newRequest.endTime}
                className="flex-1 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50"
                style={{ backgroundColor: CORAL }}>
                {submitting ? "Creating…" : "Create & Get Link"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
