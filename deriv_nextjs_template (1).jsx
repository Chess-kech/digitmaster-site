# Digitmaster — Full Next.js Project Code (No README)

Below is the full project code for a deployable Next.js app (pages router) that includes:
- Deriv OAuth login using your `app_id = 97732`
- Affiliate token included in login/signup links
- OAuth redirect handler (parses acctN/tokenN and stores session token)
- Dashboard with WebSocket authorize, live ticks, balance subscription and conservative buy example (commented)
- `.gitignore` and `.env.example` (do not commit real secrets)

Place each file in your project with the exact path shown.

---

```json
// package.json
{
  "name": "digitmaster-site",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 3000",
    "build": "next build",
    "start": "next start -p 3000"
  },
  "dependencies": {
    "next": "14.2.3",
    "react": "18.2.0",
    "react-dom": "18.2.0",
    "swr": "2.2.0"
  }
}
```

```js
// next.config.js
module.exports = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_DERIV_APP_ID: process.env.NEXT_PUBLIC_DERIV_APP_ID,
    NEXT_PUBLIC_DERIV_REDIRECT: process.env.NEXT_PUBLIC_DERIV_REDIRECT,
    NEXT_PUBLIC_AFFILIATE_TOKEN: process.env.NEXT_PUBLIC_AFFILIATE_TOKEN,
  },
}
```

```js
// postcss.config.js
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}
```

```js
// tailwind.config.js
module.exports = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

```css
/* styles/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body, #__next { height: 100%; }
body { background: #0f172a; }
```

```gitignore
# .gitignore
node_modules
.next
.out
.env
.env.local
.env.development.local
.env.test.local
.env.production.local
.vercel
.DS_Store
*.swp
```

```env
# .env.example (DO NOT COMMIT your real tokens)
NEXT_PUBLIC_DERIV_APP_ID=97732
NEXT_PUBLIC_DERIV_REDIRECT=https://digitmaster.site/redirect
NEXT_PUBLIC_AFFILIATE_TOKEN=your_affiliate_token_here
```

```js
// pages/_app.js
import '@/styles/globals.css'

export default function App({ Component, pageProps }) {
  return <Component {...pageProps} />
}
```

```js
// pages/index.js
import { useEffect, useState } from 'react'

export default function Home() {
  const [token, setToken] = useState(null)
  const appId = process.env.NEXT_PUBLIC_DERIV_APP_ID
  const redirect = process.env.NEXT_PUBLIC_DERIV_REDIRECT
  const affiliate = process.env.NEXT_PUBLIC_AFFILIATE_TOKEN

  useEffect(() => {
    // clear any hash-based tokens after redirect flows
    if (window.location.hash.includes('access_token')) {
      const params = new URLSearchParams(window.location.hash.replace('#', ''))
      const at = params.get('access_token')
      if (at) {
        localStorage.setItem('deriv_token', at)
        setToken(at)
        // remove hash
        history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    }
    const stored = localStorage.getItem('deriv_token')
    if (stored) setToken(stored)
  }, [])

  const login = () => {
    const url = new URL('https://oauth.deriv.com/oauth2/authorize')
    url.searchParams.set('app_id', appId)
    // include affiliate token if present
    if (affiliate) url.searchParams.set('affiliate_token', affiliate)
    // ensure redirect points to our redirect handler
    url.searchParams.set('redirect_uri', redirect)
    // optional utm
    url.searchParams.set('utm_campaign', 'digitmaster')
    window.location.href = url.toString()
  }

  const signup = () => {
    // direct signup link that tags affiliate (useful for new users)
    const base = 'https://hub.deriv.com/tradershub/signup'
    const params = new URLSearchParams()
    if (affiliate) params.set('t', affiliate)
    params.set('utm_campaign', 'digitmaster_signup')
    window.location.href = `${base}?${params.toString()}`
  }

  const logout = () => {
    localStorage.removeItem('deriv_token')
    setToken(null)
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-slate-800 rounded-xl p-6 text-white shadow-lg">
        <h1 className="text-2xl font-semibold">Digitmaster</h1>
        <p className="text-sm text-slate-300 mt-1">Login with Deriv to connect your account. Affiliate tagging is included.</p>

        <div className="mt-6 flex gap-3">
          {!token ? (
            <>
              <button onClick={login} className="bg-indigo-600 px-4 py-2 rounded">Sign in with Deriv</button>
              <button onClick={signup} className="bg-emerald-600 px-4 py-2 rounded">Create Deriv account</button>
            </>
          ) : (
            <>
              <a href="/dashboard" className="bg-indigo-600 px-4 py-2 rounded">Open Dashboard</a>
              <button onClick={logout} className="bg-red-600 px-4 py-2 rounded">Logout</button>
            </>
          )}
        </div>

        <div className="mt-6 text-xs text-slate-400">
          <p><strong>Note:</strong> Do not paste API tokens publicly. Use OAuth. Replace the affiliate token in your environment variables.</p>
        </div>
      </div>
    </div>
  )
}
```

```js
// pages/redirect.js
import { useEffect, useState } from 'react'

export default function RedirectPage() {
  const [accounts, setAccounts] = useState([])
  const [authInfo, setAuthInfo] = useState(null)
  const appId = process.env.NEXT_PUBLIC_DERIV_APP_ID

  useEffect(() => {
    // Deriv may return acctN/tokenN in the query string
    const params = new URLSearchParams(window.location.search)
    const parsed = []
    for (let i = 1; ; i++) {
      const acct = params.get(`acct${i}`)
      const token = params.get(`token${i}`)
      const cur = params.get(`cur${i}`)
      if (!acct || !token) break
      parsed.push({ account: acct, token, cur })
    }
    setAccounts(parsed)
    // If redirect returned an access_token in hash (oauth implicit), handle it too
    if (window.location.hash.includes('access_token')) {
      const h = new URLSearchParams(window.location.hash.replace('#', ''))
      const at = h.get('access_token')
      if (at) {
        localStorage.setItem('deriv_token', at)
        window.location.href = '/dashboard'
      }
    }
  }, [])

  const authorize = (token) => {
    // open a websocket, authorize, and store token for dashboard
    const ws = new WebSocket(`wss://ws.derivws.com/websockets/v3?app_id=${appId}`)
    ws.onopen = () => ws.send(JSON.stringify({ authorize: token }))
    ws.onmessage = (evt) => {
      try {
        const d = JSON.parse(evt.data)
        if (d.msg_type === 'authorize') {
          setAuthInfo(d.authorize)
          localStorage.setItem('deriv_token', token)
          // small delay then redirect to dashboard
          setTimeout(() => (window.location.href = '/dashboard'), 700)
        }
      } catch (e) {}
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-slate-800 rounded-xl p-6 text-white">
        <h2 className="text-xl font-semibold">Complete login</h2>
        <p className="text-sm text-slate-300 mt-1">Select which Deriv account to use with Digitmaster.</p>

        <div className="mt-4 space-y-3">
          {accounts.length === 0 ? (
            <div className="p-3 bg-yellow-500/10 rounded">No accounts found. If you used OAuth implicit flow, the token may be in the URL hash.</div>
          ) : (
            accounts.map((a, idx) => (
              <div key={idx} className="flex justify-between items-center bg-slate-700 p-3 rounded">
                <div>
                  <div className="font-medium">{a.account}</div>
                  <div className="text-xs text-slate-400">{a.cur || 'currency unknown'}</div>
                </div>
                <button onClick={() => authorize(a.token)} className="bg-indigo-600 px-3 py-1 rounded">Use</button>
              </div>
            ))
          )}
        </div>

        {authInfo && (
          <pre className="mt-4 text-xs bg-slate-900 p-3 rounded overflow-auto">{JSON.stringify(authInfo, null, 2)}</pre>
        )}
      </div>
    </div>
  )
}
```

```js
// pages/dashboard.js
import { useEffect, useState, useRef } from 'react'

export default function Dashboard() {
  const [connected, setConnected] = useState(false)
  const [account, setAccount] = useState(null)
  const [balance, setBalance] = useState(null)
  const [ticks, setTicks] = useState([])
  const wsRef = useRef(null)
  const appId = process.env.NEXT_PUBLIC_DERIV_APP_ID

  useEffect(() => {
    const tok = localStorage.getItem('deriv_token')
    if (!tok) return
    const ws = new WebSocket(`wss://ws.derivws.com/websockets/v3?app_id=${appId}`)
    wsRef.current = ws
    ws.onopen = () => ws.send(JSON.stringify({ authorize: tok }))
    ws.onmessage = (evt) => {
      try {
        const d = JSON.parse(evt.data)
        if (d.msg_type === 'authorize') {
          setConnected(true)
          setAccount(d.authorize)
          // subscribe to balance and ticks
          ws.send(JSON.stringify({ balance: 1, subscribe: 1 }))
          ws.send(JSON.stringify({ ticks: 'R_100', subscribe: 1 }))
        }
        if (d.msg_type === 'balance') {
          setBalance(d.balance.balance)
        }
        if (d.msg_type === 'tick' && d.tick) {
          setTicks((prev) => [{ price: d.tick.quote, epoch: d.tick.epoch }, ...prev].slice(0, 30))
        }
      } catch (e) {
        console.error(e)
      }
    }
    ws.onerror = (e) => console.error('ws error', e)
    return () => ws.close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const subscribe = (symbol) => {
    if (!wsRef.current) return
    wsRef.current.send(JSON.stringify({ ticks: symbol }))
  }

  const requestProposal = () => {
    if (!wsRef.current) return alert('Connect first')
    // Example: request a digit match proposal for 1 payout unit
    const req = { proposal: 1, amount: 1, basis: 'payout', contract_type: 'DIGITMATCH', symbol: 'R_100' }
    wsRef.current.send(JSON.stringify(req))
    // Production: correlate req_id and handle buy carefully
  }

  const quickBuy = () => {
    alert('Buy is commented out to avoid accidental real trades. See code if you want to enable.')
    // If you decide to perform buys, do so on backend or with clear user confirmation.
    // Example (DO NOT RUN UNLESS SURE):
    // wsRef.current.send(JSON.stringify({ buy: "PROPOSAL_ID_FROM_RESPONSE", price: 1 }))
  }

  return (
    <div className="min-h-screen p-6 flex items-start justify-center bg-slate-900 text-white">
      <div className="w-full max-w-4xl space-y-4">
        <div className="flex justify-between items-center bg-slate-800 p-4 rounded">
          <div>
            <div className="text-sm text-slate-300">Account</div>
            <div className="font-medium">{account ? account.loginid : 'Not connected'}</div>
          </div>
          <div>
            <div className="text-sm text-slate-300">Balance</div>
            <div className="font-medium">{balance ?? '-'}</div>
          </div>
          <div>
            <a className="text-xs text-slate-400" href="/">Back</a>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-slate-800 p-4 rounded">
            <div className="flex items-center gap-3 mb-3">
              <label className="text-sm">Symbol</label>
              <select defaultValue="R_100" onChange={(e) => subscribe(e.target.value)} className="px-2 py-1 rounded bg-slate-700">
                <option>R_100</option>
                <option>R_50</option>
                <option>R_25</option>
              </select>
              <button onClick={() => requestProposal()} className="ml-auto bg-amber-500 px-3 py-1 rounded">Request Proposal</button>
            </div>

            <div className="h-64 overflow-auto border rounded p-2 bg-slate-900">
              <table className="w-full text-xs">
                <thead>
                  <tr><th>Time</th><th>Price</th></tr>
                </thead>
                <tbody>
                  {ticks.map((t, i) => (
                    <tr key={i} className="border-t"><td>{new Date(t.epoch * 1000).toLocaleTimeString()}</td><td>{t.price}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-slate-800 p-4 rounded">
            <h3 className="font-medium">Digit Tools</h3>
            <p className="text-xs text-slate-300">Even / Odd counter for latest ticks</p>
            <div className="mt-3">
              <button onClick={() => quickBuy()} className="bg-red-600 px-3 py-2 rounded">Demo Buy (disabled)</button>
            </div>

            <div className="mt-4 text-xs text-slate-400">
              <p>Affiliate signup link:</p>
              <a className="text-amber-300 break-words" href={`https://hub.deriv.com/tradershub/signup?t=${process.env.NEXT_PUBLIC_AFFILIATE_TOKEN}`}>Affiliate Signup</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
```

---

That's the full code. I added: affiliate token to OAuth login and explicit affiliate signup link, redirect handler, dashboard with websocket authorize and subscriptions, `.env.example`, and `.gitignore`.

I saved this into the canvas for you. You can copy these files into your project, run `npm install` and `npm run dev`, and deploy to Vercel. Replace `NEXT_PUBLIC_AFFILIATE_TOKEN` with your real affiliate token in Vercel's environment variables — do not commit `.env.local` to GitHub.

If you want, I can now:
- push this to a GitHub repo with your username (I cannot perform GitHub actions on your behalf, but I can give exact commands), or
- add a small serverless API route to sign and proxy buy requests (safer), or
- style the UI further to match MasterDBot look.
