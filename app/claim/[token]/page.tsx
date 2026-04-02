"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { SITE_LABELS, ROLE_LABELS, CORAL } from "@/lib/constants";
import { formatTime } from "@/lib/format";

interface CoverageRequest {
  id: string;
  site: string;
  roleGroup: string;
  date: string;
  startTime: string;
  endTime: string;
  notes: string | null;
  status: string;
  claimedByName: string | null;
  claimedAt: string | null;
}

export default function ClaimPage() {
  const { token } = useParams<{ token: string }>();
  const [request, setRequest] = useState<CoverageRequest | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [result, setResult] = useState<"claimed" | "already_filled" | "cancelled" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/claim/${token}`)
      .then((r) => r.json())
      .then((data) => { setRequest(data); setLoading(false); });
  }, [token]);

  const handleClaim = async () => {
    if (!name.trim()) return;
    setClaiming(true);
    const res = await fetch(`/api/claim/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) {
      setResult("claimed");
      setRequest(data);
    } else if (data.error === "ALREADY_FILLED") {
      setResult("already_filled");
      setRequest((prev) => prev ? { ...prev, claimedByName: data.claimedByName } : prev);
    } else if (data.error === "CANCELLED") {
      setResult("cancelled");
    } else {
      setError(data.error ?? "Something went wrong");
    }
    setClaiming(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#fdf6ee" }}>
        <div className="text-gray-400 text-sm">Loading…</div>
      </div>
    );
  }

  if (!request || (request as { error?: string }).error) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: "#fdf6ee" }}>
        <div className="text-center">
          <img src="/lumin-health-logo.png" alt="Lumin Health" className="h-10 w-auto mx-auto mb-4" />
          <p className="text-lg font-medium text-gray-700">Link not found</p>
          <p className="text-sm text-gray-400 mt-1">This coverage request doesn&apos;t exist or has expired.</p>
        </div>
      </div>
    );
  }

  const dateFormatted = new Date(request.date + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric",
  });

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-8" style={{ backgroundColor: "#fdf6ee" }}>
      <img src="/lumin-health-logo.png" alt="Lumin Health" className="h-12 w-auto mb-6" />

      <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-6 sm:p-8 w-full max-w-md">
        <h1 className="text-xl font-bold mb-1" style={{ color: CORAL }}>Shift Coverage Available</h1>
        <p className="text-sm text-gray-500 mb-6">First to claim gets the shift.</p>

        <div className="bg-gray-50 rounded-xl p-4 space-y-2 mb-6">
          <Row label="Site" value={SITE_LABELS[request.site]} />
          <Row label="Role" value={ROLE_LABELS[request.roleGroup]} />
          <Row label="Date" value={dateFormatted} />
          <Row label="Time" value={`${formatTime(request.startTime)} – ${formatTime(request.endTime)}`} />
          {request.notes && <Row label="Notes" value={request.notes} />}
        </div>

        {result === "claimed" && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
            <p className="text-green-800 font-semibold text-lg">You got it! ✓</p>
            <p className="text-green-700 text-sm mt-1">Shift claimed by <strong>{request.claimedByName}</strong>.</p>
          </div>
        )}
        {result === "already_filled" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
            <p className="text-amber-800 font-semibold">Already filled</p>
            <p className="text-amber-700 text-sm mt-1">This shift was claimed by <strong>{request.claimedByName}</strong>.</p>
          </div>
        )}
        {result === "cancelled" && (
          <div className="bg-gray-100 border border-gray-200 rounded-xl p-4 text-center">
            <p className="text-gray-600 font-medium">This request was cancelled.</p>
          </div>
        )}

        {!result && request.status === "OPEN" && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Your Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleClaim()}
                placeholder="Enter your full name"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
              />
            </div>
            {error && <p className="text-red-600 text-sm">{error}</p>}
            <button
              onClick={handleClaim}
              disabled={claiming || !name.trim()}
              className="w-full text-white rounded-lg py-2.5 text-sm font-medium disabled:opacity-50"
              style={{ backgroundColor: CORAL }}
            >
              {claiming ? "Claiming…" : "Claim This Shift"}
            </button>
          </div>
        )}
        {!result && request.status === "FILLED" && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-center">
            <p className="text-amber-800 font-semibold">Already filled</p>
            <p className="text-amber-700 text-sm mt-1">Claimed by <strong>{request.claimedByName}</strong>.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-sm gap-4">
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className="font-medium text-gray-900 text-right">{value}</span>
    </div>
  );
}
