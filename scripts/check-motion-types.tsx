import { motion, useIsPresent, useReducedMotion, type HTMLMotionProps, type MotionProps } from '@sintezza/platform-ui-react/motion'

const animation: MotionProps = { initial: false, exit: { opacity: 0 } }

export function MotionConsumer(props: HTMLMotionProps<'button'>) {
  const present: boolean = useIsPresent()
  const reduced: boolean | null = useReducedMotion()
  return <motion.button {...animation} {...props} animate={{ opacity: !present && reduced ? 0 : 1 }} />
}
