import { useEffect, useState } from 'react'
import { supabase } from './lib/supabaseClient'
import './App.css'

function App() {
  const [status, setStatus] = useState('checking...')

  useEffect(() => {
    // Simple connectivity check — remove once you're wiring up real data fetching.
    supabase.auth.getSession().then(({ error }) => {
      setStatus(error ? `Connection error: ${error.message}` : 'Connected to Supabase ✅')
    })
  }, [])

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <h1>Aviritech Sales Tracker</h1>
      <p>Supabase status: {status}</p>
    </div>
  )
}

export default App
