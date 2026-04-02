"use client";

import { useState } from "react";
import { SITES, SITE_LABELS } from "@/lib/constants";
import AppHeader from "@/components/AppHeader";

interface DebugResult {
  firstLines: { index: number; raw: string; cols: string[] }[];
  parsed: { date: string; shifts: { staffName: string; startTime: string; endTime: string }[]; notes: string }[];
  total: number;
}

export default function SchedulePage() {
  const [site, setSite] = useState("NEWTON");
  const [year, setYear] = useState(new Date().getFullYear());
  const [raw, setRaw] = useState("");
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [debug, setDebug] = useState<DebugResult | null>(null);

  const handlePreview = async () => {
    setDebug(null);
    const res = await fetch("/api/parse-debug", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw, year }),
    });
    setDebug(await res.json());
  };

  const handleImport = async () => {
    setLoading(true);
    setStatus(null);
    setDebug(null);
    const res = await fetch("/api/schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ raw, site, year }),
    });
    const data = await res.json();
    if (res.ok) {
      setStatus({ type: "success", message: `Imported ${data.imported} shifts for ${SITE_LABELS[site]}.` });
      setRaw("");
    } else {
      setStatus({ type: "error", message: data.error ?? "Import failed" });
    }
    setLoading(false);
  };

  const handleClear = async () => {
    if (!confirm(`Clear all schedule data for ${SITE_LABELS[site]}? This cannot be undone.`)) return;
    await fetch("/api/schedule", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ site }),
    });
    setStatus({ type: "success", message: `Cleared all shifts for ${SITE_LABELS[site]}.` });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader activePage="schedule" />

      <main className="flex-1 p-6 max-w-3xl mx-auto w-full">
        <h2 className="text-lg font-semibold mb-1">Import Schedule</h2>
        <p className="text-sm text-gray-500 mb-6">
          Select all cells in your Google Sheet (Ctrl+A), copy, and paste below.
        </p>

        <div className="bg-white border border-gray-200 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Site</label>
              <select value={site} onChange={(e) => setSite(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm">
                {SITES.map((s) => <option key={s} value={s}>{SITE_LABELS[s]}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Year</label>
              <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Paste Schedule Data</label>
            <textarea
              value={raw}
              onChange={(e) => { setRaw(e.target.value); setDebug(null); setStatus(null); }}
              rows={12}
              placeholder="Copy all cells from your Google Sheet and paste here..."
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono resize-y focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Debug preview */}
          {debug && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 space-y-3 text-xs">
              <p className="font-medium text-gray-700">Preview — {debug.total} days parsed</p>
              {debug.total === 0 && (
                <>
                  <p className="text-red-600 font-medium">Nothing parsed. First 10 raw lines:</p>
                  <div className="space-y-1 font-mono">
                    {debug.firstLines.map((l) => (
                      <div key={l.index} className="text-gray-500">
                        <span className="text-gray-400">L{l.index}: </span>{l.raw.slice(0, 120)}
                      </div>
                    ))}
                  </div>
                </>
              )}
              {debug.total > 0 && (
                <div className="space-y-1">
                  {debug.parsed.map((d, i) => (
                    <div key={i} className="flex gap-3">
                      <span className="text-blue-600 font-medium w-24">{d.date}</span>
                      <span className="text-gray-700">{d.shifts.map(s => `${s.staffName} ${s.startTime}-${s.endTime}`).join(", ")}</span>
                    </div>
                  ))}
                  {debug.total > 5 && <p className="text-gray-400">…and {debug.total - 5} more days</p>}
                </div>
              )}
            </div>
          )}

          {status && (
            <div className={`rounded-lg px-4 py-3 text-sm ${status.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
              {status.message}
            </div>
          )}

          <div className="flex gap-3">
            <button onClick={handlePreview} disabled={!raw.trim()}
              className="border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg px-4 py-2 text-sm disabled:opacity-50">
              Preview
            </button>
            <button onClick={handleImport} disabled={loading || !raw.trim()}
              className="flex-1 bg-blue-600 hover:bg-blue-700 text-white rounded-lg py-2 text-sm font-medium disabled:opacity-50">
              {loading ? "Importing…" : "Import"}
            </button>
            <button onClick={handleClear}
              className="border border-red-200 text-red-600 hover:bg-red-50 rounded-lg px-4 py-2 text-sm">
              Clear
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
