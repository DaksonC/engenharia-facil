import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ModoProvider } from './components/Termo'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ModoProvider>
      <App />
    </ModoProvider>
  </StrictMode>,
)
