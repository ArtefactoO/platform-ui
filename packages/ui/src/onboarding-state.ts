import { createContext, useContext } from 'react'

export const ActiveTourContext = createContext(false)

export function useActiveTour(): boolean {
  return useContext(ActiveTourContext)
}
