import { NAME_CORRECTIONS } from "./constants";

export interface ParsedShift {
  staffName: string;
  startTime: string;
  endTime: string;
}

export interface ParsedDay {
  date: string; // YYYY-MM-DD
  shifts: ParsedShift[];
  notes: string;
}

// ── TSV parser (handles quoted multiline cells from Google Sheets) ────────────
function parseTSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 2; continue; }
      else if (ch === '"') { inQuotes = false; }
      else { field += ch; }
    } else {
      if (ch === '"') { inQuotes = true; }
      else if (ch === '\t') { row.push(field); field = ""; }
      else if (ch === '\n') {
        row.push(field);
        if (row.some((c) => c.trim())) rows.push(row);
        row = []; field = "";
      } else if (ch !== '\r') { field += ch; }
    }
    i++;
  }
  if (field || row.length > 0) { row.push(field); if (row.some((c) => c.trim())) rows.push(row); }
  return rows;
}

// ── Time normalization (handles 24h, H:MM, H AM/PM, bare H) ─────────────────
function normalizeTime(t: string): string {
  const s = t.replace(/;/g, ":").trim();
  // AM/PM format: "8 AM", "4 PM", "8:30 AM", "10:00 PM"
  const ampm = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (ampm) {
    let h = parseInt(ampm[1], 10);
    const m = ampm[2] ? parseInt(ampm[2], 10) : 0;
    const period = ampm[3].toUpperCase();
    if (period === "AM" && h === 12) h = 0;
    if (period === "PM" && h !== 12) h += 12;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  // Bare hour: "8" → "08:00"
  if (s.match(/^\d{1,2}$/)) return `${s.padStart(2, "0")}:00`;
  return s;
}

// ── Name correction ──────────────────────────────────────────────────────────
// Replaces known misspellings with their canonical form.
// Matches whole-word tokens so "Elaure" → "Elaura" without mangling other names.
function correctName(name: string): string {
  // Try an exact (case-insensitive) full-name match first
  const exactKey = name.trim().toLowerCase();
  if (NAME_CORRECTIONS[exactKey]) return NAME_CORRECTIONS[exactKey];

  // Otherwise fix individual tokens (first/last name parts)
  return name
    .split(/\s+/)
    .map((token) => {
      const key = token.toLowerCase();
      return NAME_CORRECTIONS[key] ?? token;
    })
    .join(" ");
}

// ── Staff cell parser ────────────────────────────────────────────────────────
// Handles: "Name: 8 AM - 4 PM", "Name: 8:00 - 6:00", "Name 8-6", "Name: 8:30 - 6 PM"
const TIME_PAT = `\\d{1,2}(?:[;:]\\d{2})?\\s*(?:AM|PM)?`;
const SHIFT_RE = new RegExp(`^(.+?)(?::\\s*|\\s+)(${TIME_PAT})\\s*[-–]\\s*(${TIME_PAT})`, "i");

function parseStaffCell(cell: string): ParsedShift[] {
  const lines = cell.split("\n").map((l) => l.trim()).filter(Boolean);
  const shifts: ParsedShift[] = [];
  for (const line of lines) {
    const m = line.match(SHIFT_RE);
    if (m) {
      let name = m[1].trim().replace(/:$/, "").trim();
      name = correctName(name);
      let startTime = normalizeTime(m[2].trim());
      let endTime = normalizeTime(m[3].trim());
      // If end ≤ start and end has no explicit AM/PM in the raw string, assume PM
      const endRaw = m[3].trim();
      const endHasAmPm = /am|pm/i.test(endRaw);
      if (!endHasAmPm) {
        const [sh] = startTime.split(":").map(Number);
        const [eh] = endTime.split(":").map(Number);
        if (eh <= sh && eh < 12) {
          endTime = `${String(eh + 12).padStart(2, "0")}:${endTime.split(":")[1]}`;
        }
      }
      shifts.push({ staffName: name, startTime, endTime });
    }
  }
  return shifts;
}

// ── Date parser (handles "Mar 3", "3/2" MM/DD, "Mar 3rd" etc.) ───────────────
const MONTH_MAP: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

function parseDate(raw: string, year: number): string | null {
  const s = raw.trim();
  if (!s) return null;

  // "Mar 3" or "March 3" (month name + day)
  const named = s.match(/^([A-Za-z]+)\s+(\d+)/);
  if (named) {
    const month = MONTH_MAP[named[1].toLowerCase().slice(0, 3)];
    const day = parseInt(named[2], 10);
    if (month && day) return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // "3/2" MM/DD
  const mmdd = s.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (mmdd) {
    const month = parseInt(mmdd[1], 10);
    const day = parseInt(mmdd[2], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31)
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  return null;
}

function looksLikeNotes(cell: string): boolean {
  const t = cell.trim();
  return t.length > 4 && !t.match(/^\d+$/) && !SHIFT_RE.test(t) && !parseDate(t, 2000);
}

// ── Main export ──────────────────────────────────────────────────────────────
export function parsePastedSchedule(raw: string, _site: string, year: number): ParsedDay[] {
  const rows = parseTSV(raw);
  const days: ParsedDay[] = [];

  for (const row of rows) {
    const rowText = row.join(" ").toLowerCase();

    // Skip header / closed day rows
    if (
      rowText.includes("scheduled to work") ||
      rowText.includes("president") ||
      rowText.includes("clinic closed") ||
      (rowText.includes("week") && rowText.includes("date") && !rowText.match(/\d{1,2}:\d{2}/))
    ) continue;

    // Find a date in any column
    let foundDate: string | null = null;
    for (const col of row) {
      foundDate = parseDate(col, year);
      if (foundDate) break;
    }
    if (!foundDate) continue;

    // Find the column with the most staff entries
    let bestShifts: ParsedShift[] = [];
    for (const col of row) {
      const shifts = parseStaffCell(col);
      if (shifts.length > bestShifts.length) bestShifts = shifts;
    }
    if (bestShifts.length === 0) continue;

    // Notes: last non-empty, non-number, non-date, non-staff column
    const notes = [...row].reverse().find(looksLikeNotes)?.trim() ?? "";

    days.push({ date: foundDate, shifts: bestShifts, notes });
  }

  return days;
}
