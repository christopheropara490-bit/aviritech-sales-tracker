import AddLead from './components/AddLead'
import Login from './components/Login'
import { useAuth } from './context/AuthContext'
import './App.css'

function App() {
  const { session, profile, loading, logout } = useAuth()

  if (loading) {
    return <p style={{ padding: '2rem' }}>Loading…</p>
  }

  if (!session) {
    return <Login />
  }

  return (
    <div style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1>Aviritech Sales Tracker</h1>
        <div style={{ textAlign: 'right' }}>
          {profile && <p style={{ margin: 0 }}>{profile.full_name}</p>}
          <button onClick={logout}>Log out</button>
        </div>
      </div>

      {profile ? (
        <AddLead profile={profile} />
      ) : (
        <p style={{ color: 'crimson' }}>
          Logged in, but no matching profiles row was found for this account.
        </p>
      )}
    </div>
  )
}

export default App
