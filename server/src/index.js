import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultAdmin, housingFile, issuesFile, port, usersFile } from './config.js'
import { comparePassword, hashPassword, sanitizeUser, signToken } from './auth.js'
import { authenticate, requireAdmin } from './middleware.js'
import { initializeStorage, readJson, writeJson } from './storage.js'
import { upload } from './upload.js'
import { isEmail, requireFields } from './validators.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

app.use(cors())
app.use(express.json())
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')))

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    adminEmail: defaultAdmin.email,
    adminPassword: defaultAdmin.password,
  })
})

app.post('/api/auth/signup', async (req, res) => {
  const missing = requireFields(['name', 'email', 'password'], req.body)

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` })
  }

  if (!isEmail(req.body.email)) {
    return res.status(400).json({ message: 'Please provide a valid email address.' })
  }

  if (String(req.body.password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters.' })
  }

  const users = await readJson(usersFile)
  const email = req.body.email.trim().toLowerCase()

  if (users.some((user) => user.email === email)) {
    return res.status(409).json({ message: 'An account with this email already exists.' })
  }

  const user = {
    id: crypto.randomUUID(),
    name: req.body.name.trim(),
    email,
    password: await hashPassword(req.body.password),
    role: 'user',
    createdAt: new Date().toISOString(),
  }

  users.push(user)
  await writeJson(usersFile, users)

  res.status(201).json({
    token: signToken(user),
    user: sanitizeUser(user),
  })
})

app.post('/api/auth/login', async (req, res) => {
  const missing = requireFields(['email', 'password'], req.body)

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` })
  }

  const email = req.body.email.trim().toLowerCase()
  const users = await readJson(usersFile)
  const user = users.find((entry) => entry.email === email)

  if (!user || !(await comparePassword(req.body.password, user.password))) {
    return res.status(401).json({ message: 'Invalid email or password.' })
  }

  res.json({
    token: signToken(user),
    user: sanitizeUser(user),
  })
})

app.get('/api/auth/me', authenticate, (req, res) => {
  res.json({ user: sanitizeUser(req.user) })
})

app.get('/api/housing', async (req, res) => {
  const housing = await readJson(housingFile)
  const location = String(req.query.location || '').trim().toLowerCase()
  const maxPrice = Number(req.query.maxPrice || 0)
  const search = String(req.query.search || '').trim().toLowerCase()

  const filtered = housing.filter((item) => {
    const matchesLocation = !location || item.location.toLowerCase().includes(location)
    const matchesPrice = !maxPrice || Number(item.price) <= maxPrice
    const haystack = `${item.title} ${item.description} ${item.location}`.toLowerCase()
    const matchesSearch = !search || haystack.includes(search)
    return matchesLocation && matchesPrice && matchesSearch
  })

  res.json({ housing: filtered })
})

app.post('/api/housing', authenticate, requireAdmin, async (req, res) => {
  const missing = requireFields(['title', 'price', 'location', 'description'], req.body)

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` })
  }

  const housing = await readJson(housingFile)
  const entry = {
    id: crypto.randomUUID(),
    title: req.body.title.trim(),
    price: Number(req.body.price),
    location: req.body.location.trim(),
    description: req.body.description.trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  housing.unshift(entry)
  await writeJson(housingFile, housing)

  res.status(201).json({ housing: entry })
})

app.put('/api/housing/:id', authenticate, requireAdmin, async (req, res) => {
  const housing = await readJson(housingFile)
  const index = housing.findIndex((item) => item.id === req.params.id)

  if (index === -1) {
    return res.status(404).json({ message: 'Housing listing not found.' })
  }

  const missing = requireFields(['title', 'price', 'location', 'description'], req.body)

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` })
  }

  housing[index] = {
    ...housing[index],
    title: req.body.title.trim(),
    price: Number(req.body.price),
    location: req.body.location.trim(),
    description: req.body.description.trim(),
    updatedAt: new Date().toISOString(),
  }

  await writeJson(housingFile, housing)
  res.json({ housing: housing[index] })
})

app.delete('/api/housing/:id', authenticate, requireAdmin, async (req, res) => {
  const housing = await readJson(housingFile)
  const nextHousing = housing.filter((item) => item.id !== req.params.id)

  if (nextHousing.length === housing.length) {
    return res.status(404).json({ message: 'Housing listing not found.' })
  }

  await writeJson(housingFile, nextHousing)
  res.status(204).send()
})

app.post('/api/issues', authenticate, upload.single('image'), async (req, res) => {
  const missing = requireFields(['title', 'description', 'location'], req.body)

  if (missing.length) {
    return res.status(400).json({ message: `Missing fields: ${missing.join(', ')}` })
  }

  const issues = await readJson(issuesFile)
  const issue = {
    id: crypto.randomUUID(),
    title: req.body.title.trim(),
    description: req.body.description.trim(),
    location: req.body.location.trim(),
    status: 'Pending',
    imageUrl: req.file ? `/uploads/${req.file.filename}` : '',
    reportedBy: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  issues.unshift(issue)
  await writeJson(issuesFile, issues)

  res.status(201).json({ issue })
})

app.get('/api/issues/mine', authenticate, async (req, res) => {
  const issues = await readJson(issuesFile)
  const mine = issues.filter((issue) => issue.reportedBy.id === req.user.id)
  res.json({ issues: mine })
})

app.get('/api/issues', authenticate, requireAdmin, async (_req, res) => {
  const issues = await readJson(issuesFile)
  res.json({ issues })
})

app.patch('/api/issues/:id/status', authenticate, requireAdmin, async (req, res) => {
  const validStatuses = ['Pending', 'In Progress', 'Resolved']

  if (!validStatuses.includes(req.body.status)) {
    return res.status(400).json({ message: 'Please provide a valid issue status.' })
  }

  const issues = await readJson(issuesFile)
  const index = issues.findIndex((issue) => issue.id === req.params.id)

  if (index === -1) {
    return res.status(404).json({ message: 'Issue not found.' })
  }

  issues[index] = {
    ...issues[index],
    status: req.body.status,
    updatedAt: new Date().toISOString(),
  }

  await writeJson(issuesFile, issues)
  res.json({ issue: issues[index] })
})

app.delete('/api/issues/:id', authenticate, requireAdmin, async (req, res) => {
  const issues = await readJson(issuesFile)
  const nextIssues = issues.filter((issue) => issue.id !== req.params.id)

  if (nextIssues.length === issues.length) {
    return res.status(404).json({ message: 'Issue not found.' })
  }

  await writeJson(issuesFile, nextIssues)
  res.status(204).send()
})

initializeStorage().then(() => {
  app.listen(port, () => {
    console.log(`Server running on http://localhost:${port}`)
  })
})
