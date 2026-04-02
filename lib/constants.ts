export const CORAL = "#F26B6B";
export const CORAL_DARK = "#e05555";

export const SITES = ["NEWTON", "CAMBRIDGE", "BROOKLINE", "WOBURN"] as const;
export const ROLE_GROUPS = ["MD", "APP", "NURSE", "NON_NURSE"] as const;
export type Site = (typeof SITES)[number];
export type RoleGroup = (typeof ROLE_GROUPS)[number];

export const SITE_LABELS: Record<string, string> = {
  NEWTON: "Newton",
  CAMBRIDGE: "Cambridge",
  BROOKLINE: "Brookline",
  WOBURN: "Woburn",
};

export const ROLE_LABELS: Record<string, string> = {
  MD: "MD",
  APP: "APP",
  NURSE: "Nurse",
  NON_NURSE: "Non-Nurse",
};

// Name corrections: maps any misspelled/variant name (lowercase) to the canonical spelling.
// Applied during schedule parsing so corrected names flow through role mapping.
export const NAME_CORRECTIONS: Record<string, string> = {
  "elaure": "Elaura",
};

// Staff roster: maps keywords from a staff name to their role group.
// Matching is done by checking if any word in the shift's staffName
// matches a key (case-insensitive).
export const STAFF_ROLES: Record<string, RoleGroup> = {
  // MD — last name
  "fletcher":     "MD",
  "itani":        "MD",
  "kerner":       "MD",
  "mosquera":     "MD",
  "pines":        "MD",
  "sathappan":    "MD",
  // MD — first name
  "sun":          "MD",
  "mona":         "MD",
  "jeffrey":      "MD",
  "andrew":       "MD",
  "aakash":       "MD",

  // APP (PA / NP) — last name
  "brett":        "APP",
  "chapman":      "APP",
  "dunne":        "APP",
  "gathers":      "APP",
  "lee":          "APP",
  "neal":         "APP",
  "patton":       "APP",
  "ramkissoon":   "APP",
  "rizzo":        "APP",
  // APP — first name
  "emily":        "APP",
  "hannah":       "APP",
  "julie":        "APP",
  "terrin":       "APP",
  "katherine":    "APP",
  "kat":          "APP",
  "elaura":       "APP",
  "klarissa":     "APP",
  "caroline":     "APP",

  // NURSE (RN) — last name
  "biondo":       "NURSE",
  "brodersen":    "NURSE",
  "choate":       "NURSE",
  "kahler":       "NURSE",
  "koren":        "NURSE",
  "nebiye":       "NURSE",
  "rockwell":     "NURSE",
  "slater":       "NURSE",
  "small":        "NURSE",
  "spintzyk":     "NURSE",
  "stone":        "NURSE",
  // NURSE — first name
  "elizabeth":    "NURSE",
  "liz":          "NURSE",
  "taylor":       "NURSE",
  "alison":       "NURSE",
  "abs":          "NURSE",
  "yael":         "NURSE",
  "sabrina":      "NURSE",
  "tessa":        "NURSE",
  "cheryl":       "NURSE",
  "kandace":      "NURSE",
  "elise":        "NURSE",
  "lena":         "NURSE",

  // NON_NURSE (Tech / Social Worker) — last name
  "chau":         "NON_NURSE",
  "cohen":        "NON_NURSE",
  "malz":         "NON_NURSE",
  "madonna":      "NON_NURSE",
  "warming":      "NON_NURSE",
  // NON_NURSE — first name
  "madison":      "NON_NURSE",
  "rosie":        "NON_NURSE",
  "kacey":        "NON_NURSE",
  "grace":        "NON_NURSE",
  "kevin":        "NON_NURSE",
};

// Site-specific overrides for ambiguous names
const SITE_STAFF_ROLES: Partial<Record<string, Record<string, RoleGroup>>> = {
  NEWTON:    { "matt": "APP" },
  CAMBRIDGE: { "matt": "MD" },
  BROOKLINE: { "matt": "MD" },
  WOBURN:    { "matt": "MD" },
};

/** Best-guess role group for a staff name, optionally scoped to a site. */
export function inferRoleGroup(staffName: string, site?: string): RoleGroup | null {
  const lower = staffName.toLowerCase();
  // Check site-specific overrides first
  if (site) {
    const siteMap = SITE_STAFF_ROLES[site];
    if (siteMap) {
      for (const [key, role] of Object.entries(siteMap)) {
        if (lower.includes(key)) return role;
      }
    }
  }
  for (const [key, role] of Object.entries(STAFF_ROLES)) {
    if (lower.includes(key)) return role;
  }
  return null;
}
