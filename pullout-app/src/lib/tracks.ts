import type { Track } from "./types";

export type TrackInfo = {
  id: Track;
  label: string;
  hint: string;
  /** Default subject names added when a new exam is created for this track. */
  subjects: string[];
};

export const TRACKS: TrackInfo[] = [
  {
    id: "school",
    label: "School & Boards",
    hint: "Classes 9–12",
    subjects: ["Mathematics", "Science", "Social Studies", "English"],
  },
  {
    id: "jee",
    label: "JEE",
    hint: "Engineering entrance",
    subjects: ["Physics", "Chemistry", "Mathematics"],
  },
  {
    id: "neet",
    label: "NEET",
    hint: "Medical entrance",
    subjects: ["Physics", "Chemistry", "Biology"],
  },
  {
    id: "college",
    label: "College semester",
    hint: "University",
    subjects: [],
  },
  {
    id: "other",
    label: "Other / UPSC",
    hint: "Anything else",
    subjects: [],
  },
];

export function trackInfo(id: Track): TrackInfo {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[TRACKS.length - 1];
}

export function trackLabel(id: Track): string {
  return trackInfo(id).label;
}
