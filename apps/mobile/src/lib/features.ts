/**
 * Product switches for parts of the app that are built but not offered yet.
 * Social (feed, groups, level) stays in the code and the API; it is only
 * hidden from navigation until it launches.
 */
export const features = {
  social: false,
  /** Creator plans (Treinos › Planos): no creators published yet. */
  creatorPlans: false,
  /** Focus mode (block distracting apps): needs Apple's Family Controls. */
  focusMode: false,
  /** Generated workout summary on the summary screen: paused for now. */
  workoutSummary: false,
} as const;
