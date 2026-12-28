import { motion as originalMotion, useIsPresent as originalIsPresent, useReducedMotion as originalReducedMotion } from 'motion/react'
import { describe, expect, it } from 'vitest'
import {
  motion,
  useIsPresent,
  useReducedMotion,
  motionTransition,
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_TRANSITION,
  MOTION_VARIANTS,
} from './motion'

describe('shared motion system', () => {
  it('re-exports Motion components and hooks from the same runtime', () => {
    expect(motion).toBe(originalMotion)
    expect(useIsPresent).toBe(originalIsPresent)
    expect(useReducedMotion).toBe(originalReducedMotion)
  })

  it('keeps interface feedback immediate and compact', () => {
    const { drawer, ...feedback } = MOTION_DURATION
    for (const duration of Object.values(feedback)) {
      expect(duration).toBeGreaterThanOrEqual(0.09)
      expect(duration).toBeLessThanOrEqual(0.15)
    }
    expect(drawer).toBeGreaterThanOrEqual(0.12)
    expect(drawer).toBeLessThanOrEqual(0.22)
    expect(MOTION_TRANSITION.drawer.type).toBe('spring')
    expect(MOTION_TRANSITION.panel.duration).toBe(MOTION_DURATION.panel)
    expect(MOTION_TRANSITION.feedback.duration).toBe(MOTION_DURATION.feedback)
  })

  it('keeps the layout in place and limits positional motion to modal reveals', () => {
    expect(MOTION_VARIANTS.drawer).toMatchObject({ hidden: { x: 20 }, visible: { x: 0 }, exit: { x: 20 } })
    expect(MOTION_VARIANTS.drawerLeft).toMatchObject({ hidden: { x: -20 }, visible: { x: 0 }, exit: { x: -20 } })
    expect(MOTION_VARIANTS.dialog).toMatchObject({ hidden: { scale: .985 }, visible: { scale: 1 } })
    for (const kind of ['sidePanel', 'notice', 'statusIcon'] as const) {
      expect(MOTION_VARIANTS[kind]).toEqual({
        hidden: { opacity: 0 }, visible: { opacity: 1 }, exit: { opacity: 0 },
      })
    }
  })

  it('uses the faster exit tween for every modal layer', () => {
    for (const kind of ['overlay', 'dialog', 'drawer', 'drawerLeft'] as const) {
      expect(MOTION_VARIANTS[kind].exit.transition).toEqual({ type: 'tween', duration: 0.1, ease: MOTION_EASE.exit })
    }
  })

  it('makes reduced-motion reveals instant without changing normal feedback', () => {
    for (const [kind, transition] of Object.entries(MOTION_TRANSITION)) {
      if (kind === 'operationProgress') continue
      const name = kind as Parameters<typeof motionTransition>[0]
      expect(motionTransition(name, true).duration).toBe(0)
      expect(motionTransition(name, false)).toBe(transition)
      expect(motionTransition(name, null)).toBe(transition)
    }
  })
})
