import './style.css'

type Role = 'user' | 'admin'
type IssueStatus = 'Pending' | 'In Progress' | 'Resolved'

type User = {
  id: string
  name: string
  email: string
  role: Role
}

type Housing = {
  id: string
  title: string
  price: number
  location: string
  description: string
}

type Issue = {
  id: string
  title: string
  description: string
  location: string
  status: IssueStatus
  imageUrl: string
  reportedBy: {
    id: string
    name: string
    email: string
  }
  createdAt: string
}

type DashboardData = {
  housing: Housing[]
  myIssues: Issue[]
  allIssues: Issue[]
}

const appRoot = document.querySelector<HTMLDivElement>('#app')

if (!appRoot) {
  throw new Error('App root not found')
}

const app = appRoot

const state: {
  token: string
  user: User | null
  mode: 'login' | 'signup'
  notice: { type: 'success' | 'error'; text: string } | null
  filters: { search: string; location: string; maxPrice: string }
  data: DashboardData
  editingHousingId: string | null
  adminCredentials: { email: string; password: string }
} = {
  token: localStorage.getItem('token') || '',
  user: null,
  mode: 'login',
  notice: null,
  filters: {
    search: '',
    location: '',
    maxPrice: '',
  },
  data: {
    housing: [],
    myIssues: [],
    allIssues: [],
  },
  editingHousingId: null,
  adminCredentials: {
    email: 'admin@smartcity.local',
    password: 'Admin@123',
  },
}

function setNotice(type: 'success' | 'error', text: string) {
  state.notice = { type, text }
  render()
}

function clearNotice() {
  state.notice = null
}

async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {})

  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (state.token) {
    headers.set('Authorization', `Bearer ${state.token}`)
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  if (response.status === 204) {
    return {} as T
  }

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || 'Something went wrong.')
  }

  return data
}

async function fetchSession() {
  try {
    const health = await api<{ adminEmail: string; adminPassword: string }>('/api/health')
    state.adminCredentials = {
      email: health.adminEmail,
      password: health.adminPassword,
    }
  } catch {
    // Keep frontend usable even if health check is unavailable.
  }

  if (!state.token) {
    await loadPublicHousing()
    render()
    return
  }

  try {
    const response = await api<{ user: User }>('/api/auth/me')
    state.user = response.user
    await loadDashboardData()
  } catch {
    localStorage.removeItem('token')
    state.token = ''
    state.user = null
    await loadPublicHousing()
  }

  render()
}

async function loadPublicHousing() {
  const query = new URLSearchParams()
  if (state.filters.search) query.set('search', state.filters.search)
  if (state.filters.location) query.set('location', state.filters.location)
  if (state.filters.maxPrice) query.set('maxPrice', state.filters.maxPrice)

  const response = await api<{ housing: Housing[] }>(`/api/housing?${query.toString()}`)
  state.data.housing = response.housing
}

async function loadDashboardData() {
  await loadPublicHousing()

  if (!state.user) {
    return
  }

  const myIssuesResponse = await api<{ issues: Issue[] }>('/api/issues/mine')
  state.data.myIssues = myIssuesResponse.issues

  if (state.user.role === 'admin') {
    const allIssuesResponse = await api<{ issues: Issue[] }>('/api/issues')
    state.data.allIssues = allIssuesResponse.issues
  } else {
    state.data.allIssues = []
  }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function statusClass(status: IssueStatus) {
  if (status === 'Resolved') return 'resolved'
  if (status === 'In Progress') return 'progress'
  return 'pending'
}

function escapeHtml(value: string) {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  }

  return value.replace(/[&<>"']/g, (char) => map[char])
}

function sectionTitle(kicker: string, title: string, description: string) {
  return `
    <div class="section-head">
      <div>
        <div class="mini-kicker">${kicker}</div>
        <h3>${title}</h3>
        <p class="muted">${description}</p>
      </div>
    </div>
  `
}

function statsStrip(issues: Issue[]) {
  const pendingCount = issues.filter((issue) => issue.status === 'Pending').length
  const resolvedRate = issues.length ? Math.round((issues.filter((issue) => issue.status === 'Resolved').length / issues.length) * 100) : 0

  return `
    <section class="overview-grid">
      <article class="overview-card accent-housing">
        <span class="overview-label">Housing inventory</span>
        <strong>${state.data.housing.length}</strong>
        <p>Admin-managed listings available for search and filtering.</p>
      </article>
      <article class="overview-card accent-issues">
        <span class="overview-label">Open issue flow</span>
        <strong>${issues.length}</strong>
        <p>Total complaints visible in your current dashboard view.</p>
      </article>
      <article class="overview-card accent-status">
        <span class="overview-label">Pending action</span>
        <strong>${pendingCount}</strong>
        <p>Cases still waiting for authority follow-up or resolution.</p>
      </article>
      <article class="overview-card accent-rate">
        <span class="overview-label">Resolution rate</span>
        <strong>${resolvedRate}%</strong>
        <p>Closed issues as a share of the visible complaint list.</p>
      </article>
    </section>
  `
}

function quickLinks() {
  return `
    <section class="quick-grid">
      <button class="quick-link" data-action="scroll-housing">
        <strong>Browse housing</strong>
        <span>Search listings by keyword, area, and monthly budget.</span>
      </button>
      <button class="quick-link" data-action="scroll-issues">
        <strong>Report issue</strong>
        <span>Submit a complaint with location details and optional image evidence.</span>
      </button>
      ${
        state.user?.role === 'admin'
          ? `
            <button class="quick-link" data-action="scroll-admin">
              <strong>Open admin desk</strong>
              <span>Maintain housing stock and update complaint status in one place.</span>
            </button>
          `
          : `
            <button class="quick-link" data-action="focus-auth">
              <strong>Access account</strong>
              <span>Login or create an account to track reports and use protected actions.</span>
            </button>
          `
      }
    </section>
  `
}

function authPanel() {
  return `
    <section class="panel auth-card">
      <div class="mini-kicker">Citizen access</div>
      <div class="auth-toggle">
        <button class="${state.mode === 'login' ? 'active' : ''}" data-action="switch-mode" data-mode="login">Login</button>
        <button class="${state.mode === 'signup' ? 'active' : ''}" data-action="switch-mode" data-mode="signup">Sign up</button>
      </div>
      <h3>${state.mode === 'login' ? 'Welcome back' : 'Create your citizen account'}</h3>
      <p class="muted">
        Citizens can browse housing, report issues, and track their complaints. Admin access is available through the seeded system admin account.
      </p>
      <form id="auth-form" class="stack">
        ${
          state.mode === 'signup'
            ? `
              <div class="field">
                <label for="signup-name">Full name</label>
                <input id="signup-name" name="name" placeholder="Aarav Sharma" required />
              </div>
            `
            : ''
        }
        <div class="field">
          <label for="auth-email">Email</label>
          <input id="auth-email" name="email" type="email" placeholder="name@example.com" required />
        </div>
        <div class="field">
          <label for="auth-password">Password</label>
          <input id="auth-password" name="password" type="password" placeholder="Minimum 6 characters" required />
        </div>
        <button class="btn primary" type="submit">${state.mode === 'login' ? 'Login' : 'Create account'}</button>
      </form>
      <div class="credential-box">
        <strong>Admin demo</strong>
        <span>${escapeHtml(state.adminCredentials.email)} / ${escapeHtml(state.adminCredentials.password)}</span>
      </div>
    </section>
  `
}

function housingCards() {
  if (!state.data.housing.length) {
    return '<div class="empty">No housing listings match the current filters. Admins can add new listings from the dashboard.</div>'
  }

  return state.data.housing
    .map(
      (home) => `
        <article class="card">
          <div class="card-header">
            <div>
              <h4>${escapeHtml(home.title)}</h4>
              <p class="muted">${escapeHtml(home.location)}</p>
            </div>
            <div class="price">${formatCurrency(home.price)}</div>
          </div>
          <div class="feature-line">
            <span class="pill">Admin listed</span>
            <span class="pill">Location ready</span>
            <span class="pill">Affordable search</span>
          </div>
          <p>${escapeHtml(home.description)}</p>
        </article>
      `,
    )
    .join('')
}

function issuesCards(issues: Issue[], adminView = false) {
  if (!issues.length) {
    return '<div class="empty">No issues available yet.</div>'
  }

  return issues
    .map(
      (issue) => `
        <article class="card">
          <div class="card-header">
            <div>
              <h4>${escapeHtml(issue.title)}</h4>
              <p class="muted">${escapeHtml(issue.location)} | ${formatDate(issue.createdAt)}</p>
            </div>
            <span class="tag ${statusClass(issue.status)}">${issue.status}</span>
          </div>
          <p>${escapeHtml(issue.description)}</p>
          <div class="feature-line">
            <span class="pill">Manual location</span>
            <span class="pill">Status tracking</span>
            ${issue.imageUrl ? '<span class="pill">Photo attached</span>' : ''}
          </div>
          ${
            adminView
              ? `<p class="muted">Reported by ${escapeHtml(issue.reportedBy.name)} (${escapeHtml(issue.reportedBy.email)})</p>`
              : ''
          }
          ${issue.imageUrl ? `<img class="issue-image" src="${issue.imageUrl}" alt="Issue evidence for ${escapeHtml(issue.title)}" />` : ''}
          ${
            adminView
              ? `
                <div class="row">
                  <div class="quick-actions">
                    <button class="btn ghost" data-action="update-status" data-id="${issue.id}" data-status="Pending">Pending</button>
                    <button class="btn secondary" data-action="update-status" data-id="${issue.id}" data-status="In Progress">In Progress</button>
                    <button class="btn primary" data-action="update-status" data-id="${issue.id}" data-status="Resolved">Resolved</button>
                  </div>
                  <button class="btn danger" data-action="delete-issue" data-id="${issue.id}">Delete</button>
                </div>
              `
              : ''
          }
        </article>
      `,
    )
    .join('')
}

function adminHousingCards() {
  if (!state.data.housing.length) {
    return '<div class="empty">Housing inventory is empty. Use the form above to add the first listing.</div>'
  }

  return state.data.housing
    .map(
      (home) => `
        <article class="card">
          <div class="card-header">
            <div>
              <h4>${escapeHtml(home.title)}</h4>
              <p class="muted">${escapeHtml(home.location)}</p>
            </div>
            <div class="price">${formatCurrency(home.price)}</div>
          </div>
          <p>${escapeHtml(home.description)}</p>
          <div class="quick-actions">
            <button class="btn ghost" data-action="edit-housing" data-id="${home.id}">Edit</button>
            <button class="btn danger" data-action="delete-housing" data-id="${home.id}">Delete</button>
          </div>
        </article>
      `,
    )
    .join('')
}

function adminFormValues() {
  const entry = state.data.housing.find((home) => home.id === state.editingHousingId)

  return {
    title: entry?.title || '',
    price: entry?.price ? String(entry.price) : '',
    location: entry?.location || '',
    description: entry?.description || '',
  }
}

function dashboard() {
  const adminValues = adminFormValues()

  return `
    <section class="dashboard-shell">
      <div class="content-main">
        <section class="panel section-panel" id="housing-section">
          ${sectionTitle('Housing', 'Affordable Housing Explorer', 'Browse admin-managed listings and narrow them by price, location, or keywords.')}
          <form id="filter-form" class="grid three">
            <div class="field">
              <label for="search">Search</label>
              <input id="search" name="search" value="${escapeHtml(state.filters.search)}" placeholder="2BHK, near metro, family" />
            </div>
            <div class="field">
              <label for="location">Location</label>
              <input id="location" name="location" value="${escapeHtml(state.filters.location)}" placeholder="Indiranagar, Jaipur, Sector 18" />
            </div>
            <div class="field">
              <label for="maxPrice">Max monthly rent</label>
              <input id="maxPrice" name="maxPrice" type="number" min="0" value="${escapeHtml(state.filters.maxPrice)}" placeholder="15000" />
            </div>
            <button class="btn primary" type="submit">Apply filters</button>
          </form>
          <div class="cards section-gap">${housingCards()}</div>
        </section>

        <section class="panel section-panel issue-panel" id="issue-section">
          ${sectionTitle('City care', 'Report a City Issue', 'Capture a complaint with text location and optional photo evidence.')}
          ${
            state.user
              ? `
                <form id="issue-form" class="grid two">
                  <div class="field">
                    <label for="issue-title">Title</label>
                    <input id="issue-title" name="title" placeholder="Overflowing garbage bin" required />
                  </div>
                  <div class="field">
                    <label for="issue-location">Location</label>
                    <input id="issue-location" name="location" placeholder="Ward 12, Main Street" required />
                  </div>
                  <div class="field" style="grid-column: 1 / -1;">
                    <label for="issue-description">Description</label>
                    <textarea id="issue-description" name="description" placeholder="Explain the issue clearly for faster action." required></textarea>
                  </div>
                  <div class="field">
                    <label for="issue-image">Optional image</label>
                    <input id="issue-image" name="image" type="file" accept="image/*" />
                  </div>
                  <button class="btn primary" type="submit">Submit issue</button>
                </form>
              `
              : '<div class="empty">Login or create an account to submit a complaint and track its progress.</div>'
          }
        </section>
      </div>

      <aside class="content-side">
        <section class="panel section-panel tracking-panel">
          ${sectionTitle('Tracking', 'Your Tracking Board', 'Monitor the latest status for complaints you have reported.')}
          <div class="cards">${state.user ? issuesCards(state.data.myIssues) : '<div class="empty">Sign in to view your submitted issues.</div>'}</div>
        </section>

        ${
          state.user?.role === 'admin'
            ? `
              <section class="panel section-panel" id="admin-section">
                ${sectionTitle('Operations', 'Admin Housing Manager', 'Manually create, edit, and remove housing inventory.')}
                <form id="housing-form" class="stack">
                  <div class="field">
                    <label for="housing-title">Listing title</label>
                    <input id="housing-title" name="title" value="${escapeHtml(adminValues.title)}" placeholder="2BHK near community hospital" required />
                  </div>
                  <div class="grid two">
                    <div class="field">
                      <label for="housing-price">Monthly rent</label>
                      <input id="housing-price" name="price" type="number" min="0" value="${escapeHtml(adminValues.price)}" placeholder="12000" required />
                    </div>
                    <div class="field">
                      <label for="housing-location">Location</label>
                      <input id="housing-location" name="location" value="${escapeHtml(adminValues.location)}" placeholder="Anna Nagar, Chennai" required />
                    </div>
                  </div>
                  <div class="field">
                    <label for="housing-description">Description</label>
                    <textarea id="housing-description" name="description" placeholder="Mention transit access, unit size, amenities, and other essentials." required>${escapeHtml(adminValues.description)}</textarea>
                  </div>
                  <div class="quick-actions">
                    <button class="btn primary" type="submit">${state.editingHousingId ? 'Update listing' : 'Add listing'}</button>
                    ${
                      state.editingHousingId
                        ? '<button class="btn ghost" type="button" data-action="cancel-edit">Cancel edit</button>'
                        : ''
                    }
                  </div>
                </form>
                <div class="cards section-gap">${adminHousingCards()}</div>
              </section>

              <section class="panel section-panel">
                ${sectionTitle('Response center', 'Admin Issue Queue', 'Review every citizen complaint, update its status, or delete invalid reports.')}
                <div class="cards">${issuesCards(state.data.allIssues, true)}</div>
              </section>
            `
            : ''
        }
      </aside>
    </section>
  `
}

function userWelcomeCard() {
  return `
    <section class="panel welcome-card">
      <div class="mini-kicker">${state.user?.role === 'admin' ? 'Authority mode' : 'Citizen mode'}</div>
      <h3>${state.user?.role === 'admin' ? 'Authority dashboard is live' : 'Citizen dashboard is ready'}</h3>
      <p class="muted">
        ${
          state.user?.role === 'admin'
            ? 'Use the housing manager to maintain listings and the issue queue to update complaint progress.'
            : 'Filter housing, submit complaints, and track status updates from city authorities.'
        }
      </p>
      <div class="quick-actions">
        <button class="btn primary" data-action="scroll-housing">View housing</button>
        <button class="btn secondary" data-action="scroll-issues">Report issue</button>
      </div>
      <div class="feature-line">
        <span class="pill">Secure login</span>
        <span class="pill">Manual updates</span>
        <span class="pill">Live tracking</span>
      </div>
      ${
        state.user?.role === 'admin'
          ? '<p class="meta">Initial admin credentials are configurable through server environment variables if you want to change them later.</p>'
          : ''
      }
    </section>
  `
}

function render() {
  const isAdmin = state.user?.role === 'admin'
  const issues = isAdmin ? state.data.allIssues : state.data.myIssues

  app.innerHTML = `
    <main class="shell">
      <header class="topbar">
        <div class="brand">
          <span class="brand-chip">Smart governance</span>
          <h1>Smart City Housing & Issue Management</h1>
          <p>Affordable housing discovery and faster civic issue resolution in one place.</p>
        </div>
        <div class="topbar-actions">
          ${
            state.user
              ? `
                <div class="panel" style="padding: 0.9rem 1rem;">
                  <p class="meta">Signed in as ${escapeHtml(state.user.name)} (${escapeHtml(state.user.role)})</p>
                </div>
                <button class="btn ghost" data-action="logout">Logout</button>
              `
              : '<button class="btn ghost" data-action="focus-auth">Citizen access</button>'
          }
        </div>
      </header>

      <section class="hero">
        <section class="panel hero-copy">
          <div>
            <span class="eyebrow">Centralized civic support</span>
            <h2>Help residents find homes and help authorities close city issues faster.</h2>
            <p>
              The platform keeps housing data intentionally admin-managed, supports complaint reporting with optional image proof,
              and gives authorities a single dashboard for action.
            </p>
          </div>
          <div class="hero-actions">
            <button class="btn primary" data-action="scroll-housing">Explore housing</button>
            <button class="btn secondary" data-action="scroll-issues">Raise complaint</button>
          </div>
        </section>
        ${state.user ? userWelcomeCard() : authPanel()}
      </section>

      ${statsStrip(issues)}
      ${quickLinks()}

      ${state.notice ? `<div class="notice ${state.notice.type}">${escapeHtml(state.notice.text)}</div>` : ''}
      ${dashboard()}
      <p class="footer-note">Manual data entry is enabled for housing inventory and issue management, with secure JWT authentication and role-based access.</p>
    </main>
  `
}

document.addEventListener('submit', async (event) => {
  const form = event.target as HTMLFormElement
  if (!form) return

  if (form.id === 'auth-form') {
    event.preventDefault()
    clearNotice()
    const formData = new FormData(form)
    const payload = Object.fromEntries(formData.entries())

    try {
      const endpoint = state.mode === 'login' ? '/api/auth/login' : '/api/auth/signup'
      const response = await api<{ token: string; user: User }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      })

      state.token = response.token
      state.user = response.user
      localStorage.setItem('token', response.token)
      form.reset()
      await loadDashboardData()
      setNotice('success', `Welcome, ${response.user.name}.`)
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to continue.')
    }

    return
  }

  if (form.id === 'filter-form') {
    event.preventDefault()
    clearNotice()
    const formData = new FormData(form)
    state.filters = {
      search: String(formData.get('search') || ''),
      location: String(formData.get('location') || ''),
      maxPrice: String(formData.get('maxPrice') || ''),
    }

    try {
      await loadPublicHousing()
      render()
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Could not apply filters.')
    }

    return
  }

  if (form.id === 'issue-form') {
    event.preventDefault()
    if (!state.user) return
    clearNotice()
    const formData = new FormData(form)

    try {
      await api<{ issue: Issue }>('/api/issues', {
        method: 'POST',
        body: formData,
      })

      form.reset()
      await loadDashboardData()
      setNotice('success', 'Issue submitted successfully.')
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to submit issue.')
    }

    return
  }

  if (form.id === 'housing-form') {
    event.preventDefault()
    clearNotice()
    const formData = new FormData(form)
    const payload = Object.fromEntries(formData.entries())
    const editingId = state.editingHousingId

    try {
      await api(editingId ? `/api/housing/${editingId}` : '/api/housing', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })

      state.editingHousingId = null
      form.reset()
      await loadDashboardData()
      setNotice('success', `Housing listing ${editingId ? 'updated' : 'added'} successfully.`)
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to save housing listing.')
    }
  }
})

document.addEventListener('click', async (event) => {
  const target = event.target as HTMLElement
  const button = target.closest<HTMLElement>('[data-action]')

  if (!button) return

  const action = button.dataset.action
  clearNotice()

  if (action === 'switch-mode') {
    state.mode = (button.dataset.mode as 'login' | 'signup') || 'login'
    render()
    return
  }

  if (action === 'logout') {
    state.token = ''
    state.user = null
    state.data.myIssues = []
    state.data.allIssues = []
    state.editingHousingId = null
    localStorage.removeItem('token')
    await loadPublicHousing()
    setNotice('success', 'You have been logged out.')
    return
  }

  if (action === 'focus-auth') {
    document.querySelector('.auth-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }

  if (action === 'scroll-housing') {
    document.querySelector('#filter-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }

  if (action === 'scroll-issues') {
    document.querySelector('#issue-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }

  if (action === 'scroll-admin') {
    document.querySelector('#admin-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }

  if (action === 'edit-housing') {
    state.editingHousingId = button.dataset.id || null
    render()
    document.querySelector('#housing-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    return
  }

  if (action === 'cancel-edit') {
    state.editingHousingId = null
    render()
    return
  }

  if (action === 'delete-housing' && button.dataset.id) {
    try {
      await api(`/api/housing/${button.dataset.id}`, { method: 'DELETE' })
      if (state.editingHousingId === button.dataset.id) {
        state.editingHousingId = null
      }
      await loadDashboardData()
      setNotice('success', 'Housing listing deleted.')
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to delete housing listing.')
    }

    return
  }

  if (action === 'update-status' && button.dataset.id && button.dataset.status) {
    try {
      await api(`/api/issues/${button.dataset.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: button.dataset.status }),
      })
      await loadDashboardData()
      setNotice('success', `Issue status updated to ${button.dataset.status}.`)
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to update issue status.')
    }

    return
  }

  if (action === 'delete-issue' && button.dataset.id) {
    try {
      await api(`/api/issues/${button.dataset.id}`, { method: 'DELETE' })
      await loadDashboardData()
      setNotice('success', 'Issue deleted.')
    } catch (error) {
      setNotice('error', error instanceof Error ? error.message : 'Unable to delete issue.')
    }
  }
})

fetchSession()
