// Heuristic timetable parser shared by the parse-timetable Edge Function.
// It is intentionally forgiving: results are always reviewed by an admin in
// the draft table before publishing, so the goal is a strong first draft, not
// blind automation.

export type ParsedEntry = {
  subject_code: string;
  subject_name: string;
  exam_date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM (24h)
  end_time: string | null;
  branch: string;
  semester: string;
  venue: string;
};

export type ParseResult = {
  title: string;
  semester: string;
  entries: ParsedEntry[];
  method: "text" | "ocr";
  warnings: string[];
};

const DATE_RE = /\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/g;
const CODE_RE = /\b([A-Z]{2,5})[\s-]?(\d{3,4})\b/g;
// A time range must contain a colon/dot or a meridiem, so date ranges such as
// "28-12-2026 ... 5-1-2027" are never mistaken for times.
const TIME_PART = String.raw`\d{1,2}[:.]\d{2}\s*(?:am|pm)?|\d{1,2}\s*(?:am|pm)`;
const TIME_RANGE_RE = new RegExp(
  String.raw`(${TIME_PART})\s*(?:to|-|–|—)\s*(${TIME_PART})`,
  "gi",
);

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function parseDateToken(day: string, month: string, year: string): string | null {
  const d = Number(day);
  const m = Number(month);
  let y = Number(year);
  if (year.length === 2) y += 2000;
  if (!Number.isFinite(d) || !Number.isFinite(m) || !Number.isFinite(y)) return null;
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

function splitTimePart(part: string): { hour: number; minute: number; mer: string } {
  const m = part.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?$/i);
  return {
    hour: Number(m?.[1] ?? NaN),
    minute: Number(m?.[2] ?? "0"),
    mer: (m?.[3] ?? "").toLowerCase(),
  };
}

export function parseTimeRange(text: string): { start_time: string; end_time: string } | null {
  TIME_RANGE_RE.lastIndex = 0;
  const m = TIME_RANGE_RE.exec(text);
  if (!m) return null;
  const a = splitTimePart(m[1]);
  const b = splitTimePart(m[2]);
  if (!Number.isFinite(a.hour) || !Number.isFinite(b.hour)) return null;
  if (a.hour > 23 || b.hour > 23) return null;

  let startMer = a.mer;
  let endMer = b.mer;
  // "11:00 to 01:00 PM" is 11 AM → 1 PM; "02:00 to 04:00 PM" is 2 PM → 4 PM.
  if (!startMer && endMer === "pm") startMer = a.hour > b.hour ? "am" : "pm";
  if (!endMer && startMer) endMer = startMer;
  if (startMer === "am" && endMer === "pm" && a.hour === 12) startMer = "pm";
  if (startMer === "am" && endMer === "pm" && b.hour === 12) endMer = "am";

  const to24 = (t: { hour: number; minute: number }, mer: string): string => {
    let hour = t.hour;
    if (mer === "pm" && hour < 12) hour += 12;
    if (mer === "am" && hour === 12) hour = 0;
    return `${pad(hour)}:${pad(t.minute)}`;
  };
  if (!startMer && !endMer) return null;
  return { start_time: to24(a, startMer), end_time: to24(b, endMer ?? startMer) };
}

function cleanName(s: string): string {
  return s
    .replace(/\s+/g, " ")
    .replace(/^[-–—:.,\s]+/, "")
    .replace(/[-–—:.,\s]+$/, "")
    .slice(0, 90)
    .trim();
}

function cleanTitle(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .replace(/[-–—:.,\s]+$/, "")
    .trim()
    .slice(0, 110);
}

function extractTitle(lines: string[]): string {
  for (const line of lines) {
    if (/TIME\s*TABLE/i.test(line) && line.length < 40) continue;
    const m = line.match(
      /(ASSIGNMENT\s+TEST.*|MID[\s-]*TERM.*|END[\s-]+SEM(?:ESTER)?.*|UNIT\s+TEST.*|INTERNAL\s+EXAM.*|PRACTICAL\s+EXAM.*|MODEL\s+EXAM.*)/i,
    );
    if (m) {
      const title = cleanTitle(m[1]);
      if (title.length >= 4) return title;
    }
  }
  const examLine = lines.find((l) => /EXAMINATION|EXAM\b/i.test(l) && l.length < 100);
  return examLine ? cleanTitle(examLine) : "Exam timetable";
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };

export function extractSemester(text: string): string {
  const ord = text.match(/\b([1-8])(?:st|nd|rd|th)\s+SEM(?:ESTER)?\b/i);
  if (ord) return ord[1];
  const words: Record<string, string> = { IST: "1", IIND: "2", IIRD: "3", IIIRD: "3", IVTH: "4", VTH: "5", VITH: "6" };
  const word = text.match(/\b(IST|IIND|IIRD|IIIRD|IVTH|VTH|VITH)\s+SEM(?:ESTER)?\b/i);
  if (word) return words[word[1].toUpperCase()] ?? "";
  const roman = text.match(/\bB\.?\s*TECH\s*[:\-–]?\s*(I{1,3}|IV|V|VI{0,3}|VIII|[1-8])\s*SEM\b/i);
  if (roman) {
    const v = roman[1].toUpperCase();
    return ROMAN[v] ? String(ROMAN[v]) : v;
  }
  const generic = text.match(/\bSEM(?:ESTER)?\s*[:\-–]?\s*([1-8]|I{1,3}|IV|V|VI{0,3}|VIII)\b/i);
  if (generic) {
    const v = generic[1].toUpperCase();
    return ROMAN[v] ? String(ROMAN[v]) : v;
  }
  return "";
}

function extractDates(text: string): { iso: string; token: string }[] {
  const out: { iso: string; token: string }[] = [];
  const seen = new Set<string>();
  for (const line of text.split("\n")) {
    // Skip sheet metadata lines such as "Date : 24/12/2026" or "Dated 24-12-2026".
    if (/^\s*(date|dated|issue\s*date|exam\s*date)\s*[:\-]/i.test(line)) continue;
    const re = new RegExp(DATE_RE.source, "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const iso = parseDateToken(m[1], m[2], m[3]);
      if (!iso || seen.has(iso)) continue;
      seen.add(iso);
      out.push({ iso, token: m[0] });
    }
  }
  return out;
}

function extractTimeRanges(text: string): { start_time: string; end_time: string }[] {
  const out: { start_time: string; end_time: string }[] = [];
  const re = new RegExp(TIME_RANGE_RE.source, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const parsed = parseTimeRange(m[0]);
    if (parsed) out.push(parsed);
  }
  return out;
}

function codeLabel(match: RegExpExecArray): string {
  return `${match[1]} ${match[2]}`;
}

/** Parser for row-oriented sheets: DATE | BRANCH | SUBJECT CODE | SUBJECT NAME. */
function parseRows(lines: string[], time: { start_time: string; end_time: string } | null, semester: string): ParsedEntry[] {
  const entries: ParsedEntry[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dateMatches: { iso: string; index: number; length: number }[] = [];
    const dre = new RegExp(DATE_RE.source, "g");
    let dm: RegExpExecArray | null;
    while ((dm = dre.exec(line))) {
      const iso = parseDateToken(dm[1], dm[2], dm[3]);
      if (iso) dateMatches.push({ iso, index: dm.index, length: dm[0].length });
    }
    if (dateMatches.length === 0) continue;
    if (dateMatches.length > 1 && /TIME\s*TABLE/i.test(line)) continue;
    // A multi-date line without a subject code on the same line is a column
    // header, not a row. (Row sheets always carry the subject code beside the date.)
    if (dateMatches.length > 1 && !new RegExp(CODE_RE.source).test(line)) continue;

    for (let d = 0; d < dateMatches.length; d++) {
      const dm = dateMatches[d];
      const segmentEnd = d + 1 < dateMatches.length ? dateMatches[d + 1].index : line.length;
      let segment = line.slice(dm.index + dm.length, segmentEnd);
      // Avoid the header date range (e.g. "30/11/26 TO 04/12/26").
      if (/^\s*(to|–|-)\s*$/i.test(segment) && d + 1 < dateMatches.length) continue;

      let codeMatch: RegExpExecArray | null = null;
      const cre = new RegExp(CODE_RE.source, "g");
      cre.lastIndex = 0;
      codeMatch = cre.exec(segment);

      let nameSource = "";
      const hasDate = new RegExp(DATE_RE.source);
      if (codeMatch) {
        nameSource = segment.slice(codeMatch.index + codeMatch[0].length);
      } else {
        // Look ahead one or two lines for the subject code (wrapped table cells).
        for (let j = i + 1; j <= Math.min(i + 2, lines.length - 1) && !codeMatch; j++) {
          const next = lines[j];
          if (hasDate.test(next)) break;
          const cre2 = new RegExp(CODE_RE.source, "g");
          const cm = cre2.exec(next);
          if (cm) {
            codeMatch = cm;
            nameSource = next.slice(cm.index + cm[0].length);
          }
        }
      }
      if (!codeMatch) continue;
      // Date range title line: "30/11/26 TO 04/12/26" followed by text without code on the same line.
      const code = codeLabel(codeMatch);
      let name = cleanName(nameSource.replace(new RegExp(DATE_RE.source, "g"), " "));
      // If the name is only a branch / header noise, look at the following line.
      if (name.length < 2) {
        const nextLine = lines[i + 1] || "";
        if (!hasDate.test(nextLine) && !new RegExp(CODE_RE.source).test(nextLine)) {
          name = cleanName(nextLine);
        }
      }
      if (!name || name.length < 2) continue;
      if (/^(page|date|time\s*table|branch)/i.test(name)) continue;
      // Strip trailing branch text accidentally glued to a flattened row.
      const stop = name.search(/\b(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY)\b/i);
      if (stop > 1) name = cleanName(name.slice(0, stop));
      if (!name) continue;

      const key = `${code}|${dm.iso}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        subject_code: code,
        subject_name: name,
        exam_date: dm.iso,
        start_time: time?.start_time ?? null,
        end_time: time?.end_time ?? null,
        branch: "",
        semester,
        venue: "",
      });
    }
  }
  return entries;
}

/** Map each date header to its time by reading date/time header rows. */
function extractHeaderTimes(
  lines: string[],
  dates: { iso: string }[],
  fallbackTimes: { start_time: string; end_time: string }[],
): Map<string, { start_time: string; end_time: string }> {
  const map = new Map<string, { start_time: string; end_time: string }>();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const re = new RegExp(DATE_RE.source, "g");
    const lineDates: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = re.exec(line))) {
      const iso = parseDateToken(m[1], m[2], m[3]);
      if (iso) lineDates.push(iso);
    }
    if (lineDates.length < 2) continue;
    const window = [line, lines[i + 1] ?? "", lines[i + 2] ?? ""].join(" ");
    const ranges = extractTimeRanges(window);
    if (ranges.length === 0) continue;
    if (ranges.length >= lineDates.length) {
      lineDates.forEach((iso, idx) => map.set(iso, ranges[idx]));
    } else if (ranges.length === 1) {
      lineDates.forEach((iso) => map.set(iso, ranges[0]));
    }
  }
  // Fallback: pair the first time ranges in order with the unique dates.
  dates.forEach((d, idx) => {
    if (!map.has(d.iso) && fallbackTimes[idx]) map.set(d.iso, fallbackTimes[idx]);
  });
  return map;
}

/** Parser for grid sheets: dates across columns, branches (and batches) down rows. */
function parseGrid(
  text: string,
  lines: string[],
  dates: { iso: string }[],
  times: { start_time: string; end_time: string }[],
  semester: string,
): ParsedEntry[] {
  if (dates.length === 0) return [];
  const entries: ParsedEntry[] = [];
  const seen = new Set<string>();
  const branchRe = /^([A-Z]{2,5})(?:\s*\(([^)]*)\))?\s+(.*)$/;
  const dateTime = extractHeaderTimes(lines, dates, times);

  let currentBranch = "";
  let rowText = "";
  const flush = () => {
    if (!currentBranch || !rowText) {
      rowText = "";
      return;
    }
    const matches: RegExpExecArray[] = [];
    const cre = new RegExp(CODE_RE.source, "g");
    let cm: RegExpExecArray | null;
    while ((cm = cre.exec(rowText))) matches.push(cm);
    for (let idx = 0; idx < matches.length; idx++) {
      const cm = matches[idx];
      const code = codeLabel(cm);
      const end = idx + 1 < matches.length ? matches[idx + 1].index : rowText.length;
      const name = cleanName(rowText.slice(cm.index + cm[0].length, end));
      if (!name || name.length < 2) continue;
      // Guard against header fragments.
      if (/^(and|the|of|for)$/i.test(name)) continue;
      const date = dates[Math.min(idx, dates.length - 1)];
      const time = dateTime.get(date.iso) ?? times[Math.min(idx, times.length - 1)] ?? times[0] ?? null;
      const key = `${code}|${date.iso}|${currentBranch}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push({
        subject_code: code,
        subject_name: name,
        exam_date: date.iso,
        start_time: time?.start_time ?? null,
        end_time: time?.end_time ?? null,
        branch: currentBranch,
        semester,
        venue: "",
      });
    }
    rowText = "";
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flush();
      currentBranch = "";
      continue;
    }
    const m = line.match(branchRe);
    const looksLikeBranch = m && /^[A-Z]{2,5}$/.test(m[1]) && !/^\d/.test(m[3]);
    const hasCode = new RegExp(`\\b[A-Z]{2,5}[\\s-]?\\d{3,4}\\b`).test(line);
    if (/^group\b/i.test(line)) {
      flush();
      currentBranch = "";
      continue;
    }
    if (looksLikeBranch && hasCode) {
      flush();
      currentBranch = `${m[1]}${m[2] ? ` (${m[2]})` : ""}`;
      rowText = m[3];
    } else if (currentBranch && hasCode) {
      rowText += " " + line;
    } else if (currentBranch && !hasCode && /^[A-Za-z&.,()\- ]+$/.test(line) && rowText) {
      // Wrapped subject name line.
      rowText += " " + line;
    } else {
      flush();
      currentBranch = "";
    }
  }
  flush();
  return entries;
}

export function parseTimetable(rawText: string, method: "text" | "ocr" = "text"): ParseResult {
  const text = rawText.replace(/\r/g, "\n").replace(/\u00a0/g, " ");
  const lines = text
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean);
  const title = extractTitle(lines);
  const semester = extractSemester(text);
  const dates = extractDates(text);
  const times = extractTimeRanges(text);
  const warnings: string[] = [];

  // Grid parser first: rows beginning with a branch/batch and holding multiple subjects.
  const grid = parseGrid(text, lines, dates, times, semester);
  const rowTime = times[0] ?? null;
  const rowEntries = parseRows(lines, rowTime, semester);

  let entries = grid;
  if (grid.length === 0) entries = rowEntries;
  // Some documents mix a branch grid with a separate simple table.
  if (grid.length > 0 && rowEntries.length > 0) {
    const existing = new Set(grid.map((e) => `${e.subject_code}|${e.exam_date}|${e.subject_name}`));
    for (const e of rowEntries) {
      const key = `${e.subject_code}|${e.exam_date}|${e.subject_name}`;
      if (!existing.has(key)) grid.push(e);
    }
    entries = grid;
  }

  // Sort by date then time for a readable draft.
  entries.sort((a, b) => (a.exam_date + (a.start_time || "")).localeCompare(b.exam_date + (b.start_time || "")));

  if (entries.length === 0) {
    warnings.push(
      "No timetable rows could be read automatically. The sheet may be a scan or an unusual layout — add the rows manually below.",
    );
  } else {
    warnings.push("Check every date, time and subject against the PDF before publishing.");
  }
  if (!semester) warnings.push("Semester was not detected — fill it in while reviewing.");

  return { title, semester, entries, method, warnings };
}
