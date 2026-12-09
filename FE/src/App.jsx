
import { useState } from 'react'
import './App.css'

function App() {
  const [page, setPage] = useState('login')

  return (
    <div className="app">
      <aside className="auth-brand">
        <h1>Weave<span>.</span></h1>
        <p>Bring your team's work together.</p>
      </aside>

      <main className="auth-container">
        <div className="auth-card">
          <h2>{page === 'login' ? 'Welcome back' : 'Create your account'}</h2>
          <p>
            {page === 'login'
              ? 'Log in to continue to your workspace.'
              : 'Get started with your team today.'}
          </p>

          <form onSubmit={(e) => e.preventDefault()}>
            {page === 'signup' && (
              <label>
                Full name
                <input type="text" placeholder="Enter your name" required />
              </label>
            )}

            <label>
              Email address
              <input type="email" placeholder="you@example.com" required />
            </label>

            <label>
              Password
              <input type="password" placeholder="Enter your password" required />
            </label>

            <button type="submit">
              {page === 'login' ? 'Log in' : 'Create account'}
            </button>
          </form>

          <div className="auth-switch">
            {page === 'login' ? "Don't have an account?" : 'Already have an account?'}
            <button
              type="button"
              onClick={() => setPage(page === 'login' ? 'signup' : 'login')}
            >
              {page === 'login' ? 'Sign up' : 'Log in'}
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
