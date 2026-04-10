import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const rootDir = path.resolve(__dirname, '..')
export const dataDir = path.join(rootDir, 'data')
export const uploadsDir = path.join(rootDir, 'uploads')
export const usersFile = path.join(dataDir, 'users.json')
export const housingFile = path.join(dataDir, 'housing.json')
export const issuesFile = path.join(dataDir, 'issues.json')
export const jwtSecret = process.env.JWT_SECRET || 'smart-city-secret-key'
export const port = Number(process.env.PORT || 4000)
export const defaultAdmin = {
  name: 'System Admin',
  email: process.env.ADMIN_EMAIL || 'admin@smartcity.local',
  password: process.env.ADMIN_PASSWORD || 'Admin@123',
}
