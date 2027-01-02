import { MOTION_DURATION, MOTION_EASE } from '@sintezza/platform-ui-core'
import { motion, MotionConfig as RuntimeMotionConfig, useAnimationControls } from 'motion/react'
import { createElement, useLayoutEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { useMotionOverride, useReducedMotion } from './motion-preference'
import { useActiveTour } from './onboarding-state'

export { MOTION_DURATION, MOTION_EASE } from '@sintezza/platform-ui-core'
export { AnimatePresence, motion, useIsPresent } from 'motion/react'
export { useReducedMotion } from './motion-preference'

export function MotionConfig(props: ComponentProps<typeof RuntimeMotionConfig>) {
  const override = useMotionOverride()
  return createElement(RuntimeMotionConfig, override
    ? { ...props, reducedMotion: override === 'full' ? 'never' : 'always' }
    : props)
}
export type { HTMLMotionProps, MotionProps } from 'motion/react'

export const MOTION_TRANSITION = {
  overlay: { duration: MOTION_DURATION.state, ease: MOTION_EASE.feedback },
  dialog: { duration: MOTION_DURATION.feedback, ease: MOTION_EASE.entrance },
  page: { duration: MOTION_DURATION.fast, ease: MOTION_EASE.entrance },
  panel: { duration: MOTION_DURATION.panel, ease: MOTION_EASE.entrance },
  drawer: { type: 'spring', duration: MOTION_DURATION.drawer, bounce: 0 },
  feedback: { duration: MOTION_DURATION.feedback, ease: MOTION_EASE.feedback },
  layout: { duration: MOTION_DURATION.layout, ease: MOTION_EASE.feedback },
  operationProgress: {
    duration: 1.25,
    ease: 'easeInOut',
    repeat: Number.POSITIVE_INFINITY,
  },
} as const

/** Reduced motion keeps final state and geometry visible on the first frame. */
export function motionTransition(
  kind: Exclude<keyof typeof MOTION_TRANSITION, 'operationProgress'>,
  reducedMotion: boolean | null,
) {
  const transition = MOTION_TRANSITION[kind]
  return reducedMotion ? { type: 'tween' as const, duration: 0 } : transition
}

const exitTransition = { type: 'tween', duration: 0.1, ease: MOTION_EASE.exit } as const

export const MOTION_VARIANTS = {
  overlay: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0, transition: exitTransition },
  },
  dialog: {
    hidden: { opacity: 0, scale: 0.985 },
    visible: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.985, transition: exitTransition },
  },
  drawer: {
    hidden: { opacity: 0, x: 20 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20, transition: exitTransition },
  },
  drawerLeft: {
    hidden: { opacity: 0, x: -20 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20, transition: exitTransition },
  },
  page: {
    hidden: { opacity: 0, y: 4 },
    visible: { opacity: 1, y: 0 },
    exit: { opacity: 0, transition: exitTransition },
  },
  sidePanel: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  },
  notice: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  },
  statusIcon: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 },
  },
} as const

export interface PageTransitionProps {
  routeKey: string | number
  children: ReactNode
  className?: string
}

export function PageTransition({ routeKey, children, className }: PageTransitionProps) {
  const controls = useAnimationControls()
  const previous = useRef(routeKey)
  const reducedMotion = useReducedMotion()
  const activeTour = useActiveTour()

  useLayoutEffect(() => {
    const changed = previous.current !== routeKey
    previous.current = routeKey
    if (reducedMotion || activeTour) {
      controls.stop()
      controls.set('visible')
    } else if (changed) {
      controls.set('hidden')
      void controls.start('visible')
    }
  }, [activeTour, controls, reducedMotion, routeKey])

  return createElement(motion.div, {
    className,
    ...{ 'data-slot': 'page-transition' },
    initial: false,
    animate: controls,
    variants: MOTION_VARIANTS.page,
    transition: { ...MOTION_TRANSITION.page, duration: MOTION_DURATION.feedback },
  }, children)
}
