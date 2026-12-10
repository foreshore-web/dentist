import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { SetupScreen } from './components/SetupScreen'
import { isSupabaseConfigured } from './lib/supabase'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>{import.meta.env.PROD && !isSupabaseConfigured ? <SetupScreen /> : <App />}</React.StrictMode>
)
