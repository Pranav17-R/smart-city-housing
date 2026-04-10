import fs from 'node:fs/promises'
import bcrypt from 'bcryptjs'
import { dataDir, defaultAdmin, housingFile, issuesFile, uploadsDir, usersFile } from './config.js'

async function ensureFile(filePath, fallbackValue) {
  try {
    await fs.access(filePath)
  } catch {
    await fs.writeFile(filePath, JSON.stringify(fallbackValue, null, 2))
  }
}

export async function initializeStorage() {
  await fs.mkdir(dataDir, { recursive: true })
  await fs.mkdir(uploadsDir, { recursive: true })

  await ensureFile(usersFile, [])
  await ensureFile(housingFile, [])
  await ensureFile(issuesFile, [])

  const users = await readJson(usersFile)
  const adminExists = users.some((user) => user.role === 'admin')

  if (!adminExists) {
    const adminUser = {
      id: crypto.randomUUID(),
      name: defaultAdmin.name,
      email: defaultAdmin.email.toLowerCase(),
      password: await bcrypt.hash(defaultAdmin.password, 10),
      role: 'admin',
      createdAt: new Date().toISOString(),
    }

    users.push(adminUser)
    await writeJson(usersFile, users)
  }
}

export async function readJson(filePath) {
  const raw = await fs.readFile(filePath, 'utf8')
  return JSON.parse(raw)
}

export async function writeJson(filePath, value) {
  await fs.writeFile(filePath, JSON.stringify(value, null, 2))
}
