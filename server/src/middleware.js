import jwt from 'jsonwebtoken'
import { jwtSecret, usersFile } from './config.js'
import { readJson } from './storage.js'

export async function authenticate(req, res, next) {
  const header = req.headers.authorization

  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required.' })
  }

  try {
    const payload = jwt.verify(header.replace('Bearer ', ''), jwtSecret)
    const users = await readJson(usersFile)
    const user = users.find((entry) => entry.id === payload.sub)

    if (!user) {
      return res.status(401).json({ message: 'User account not found.' })
    }

    req.user = user
    next()
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' })
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access is required.' })
  }

  next()
}
