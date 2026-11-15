import { createContext, useContext } from 'react'

// The site has two skins over the same content: the classic pages, and the "lab", one WebGL scene flown through by the scroll.
export type Mode = 'classic' | 'lab'

export const ModeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void; canLab: boolean }>({
  mode: 'classic',
  setMode: () => {},
  canLab: false,
})

export const useMode = () => useContext(ModeContext)
