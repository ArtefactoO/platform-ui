/**
 * Feedback acknowledges state without moving controls or delaying an action.
 * Geometry is applied immediately; only an active process may repeat motion.
 */
export const MOTION_DURATION = {
  fast: 0.09,
  state: 0.13,
  feedback: 0.13,
  panel: 0.15,
  layout: 0.15,
  drawer: 0.18,
  popover: 0.15,
} as const

export const MOTION_EASE = {
  feedback: [0.2, 0.8, 0.2, 1],
  entrance: [0.16, 1, 0.3, 1],
  exit: [0.4, 0, 1, 1],
} as const

export const motionTokens = {
  fast: Math.round(MOTION_DURATION.fast * 1_000),
  state: Math.round(MOTION_DURATION.state * 1_000),
  panel: Math.round(MOTION_DURATION.panel * 1_000),
  popover: Math.round(MOTION_DURATION.popover * 1_000),
  popoverEase: 'linear(0, 0.36 20%, 0.72 44%, 0.92 68%, 0.985 88%, 1)',
  ease: `cubic-bezier(${MOTION_EASE.feedback.join(', ')})`,
} as const
