import type { Track } from "./types";

export type Preset = {
  name: string;
  /** Empty when the exam date depends on the user's term. */
  date: string;
  track: Track;
  subjects: string[];
};

export const PRESETS: Preset[] = [
  {
    name: "JEE Main 2027",
    date: "2027-01-24",
    track: "jee",
    subjects: ["Physics", "Chemistry", "Mathematics"],
  },
  {
    name: "NEET UG 2027",
    date: "2027-05-02",
    track: "neet",
    subjects: ["Physics", "Chemistry", "Biology"],
  },
  {
    name: "UPSC Prelims 2027",
    date: "2027-05-24",
    track: "other",
    subjects: ["General Studies", "CSAT"],
  },
  {
    name: "Board Exams 2027",
    date: "2027-02-15",
    track: "school",
    subjects: ["Mathematics", "Science", "Social Studies", "English"],
  },
  {
    name: "End Semester Exams",
    date: "",
    track: "college",
    subjects: [],
  },
];

/** Presets for the user's track first, then the rest. */
export function presetsForTrack(track: Track): Preset[] {
  const mine = PRESETS.filter((p) => p.track === track);
  const rest = PRESETS.filter((p) => p.track !== track);
  return [...mine, ...rest];
}
