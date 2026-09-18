/**
 * Philadelphia neighbourhoods a host can pick from, campus-adjacent first.
 *
 * A fixed list rather than a text field, for two reasons. It removes typing
 * from the flow, and it stops the same place arriving as "University City",
 * "Univ. City" and "UCity" — three neighbourhoods as far as a filter is
 * concerned, which quietly breaks browsing for everyone.
 *
 * The home screen still derives its filter from the listings that exist, so
 * anything entered before this list, or through "Somewhere else", keeps
 * working.
 */
export const NEIGHBOURHOODS = [
  'University City',
  'Powelton Village',
  'Spruce Hill',
  'Cedar Park',
  'Rittenhouse',
  'Fitler Square',
  'Graduate Hospital',
  'Center City',
  'Old City',
  'Queen Village',
  'Bella Vista',
  'Passyunk Square',
  'Fishtown',
  'Northern Liberties',
  'Fairmount',
  'Brewerytown',
  'West Philly',
  'South Philly',
] as const;

/** Escape hatch, so a real place is never unlistable for want of a pill. */
export const OTHER_NEIGHBOURHOOD = 'Somewhere else';
