import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AuthGate } from './Auth'
import { pasThemaToe } from './pages/Instellingen'
import './styles.css'
import { touchSlepen } from './touchDrag'

// Licht of donker, zoals ingesteld op Instellingen (vóór de eerste weergave, geen flits)
pasThemaToe()

// Blokjes slepen met de vinger op telefoon en tablet
touchSlepen()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>,
)
