export const SPACE_TYPE_LABELS: Record<string, string> = {
  hot_desk: "Hot Desk",
  workspace: "Workspace Seat",
  meeting_room_4: "4-Seater Meeting Room",
  meeting_room_4_black: "4-Seater Black Meeting Room",
  meeting_room_5: "5-Seater Meeting Room",
  lobby: "Lobby Area",
  creative_studio: "Creative Studio",
  classroom: "Classroom",
};

export const DURATION_LABELS: Record<string, string> = {
  half_day: "Half Day",
  full_day: "Full Day",
  unlimited: "Unlimited",
  "1hr": "1 Hour",
  "2hr": "2 Hours",
  "30min": "30 Minutes",
  "4hr": "4 Hours",
  "8hr": "8 Hours",
  evening: "Evening",
};

// Shortest to longest, for price tables.
export const DURATION_ORDER = ["30min", "1hr", "2hr", "4hr", "8hr", "half_day", "full_day", "evening", "unlimited"];

export const DURATION_HOURS: Record<string, string> = {
  half_day: "8 AM–12 PM or 12–4 PM",
  full_day: "8 AM – 5 PM",
  evening: "5 PM – 9 PM",
  unlimited: "8 AM – 8 PM",
};

export function spaceTypeLabel(type: string) {
  return SPACE_TYPE_LABELS[type] ?? type;
}

// Space names double as their public URL slug (see lib/data/spaces.ts's
// getActiveSpaceBySlug) — keep this in sync with any slug-lookup logic.
export function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function durationLabel(duration: string) {
  return DURATION_LABELS[duration] ?? duration;
}
