import { createContext } from 'react'

// Outside a modal the target is undefined. Inside, null means the slot is mounting.
export const ModalSaveBarContext = createContext<HTMLDivElement | null | undefined>(undefined)
