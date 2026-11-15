import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { LangProvider } from './i18n/lang'
import { ModeProvider } from './mode/mode'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <ModeProvider>
        <App />
      </ModeProvider>
    </LangProvider>
  </StrictMode>,
)
