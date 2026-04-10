import multer from 'multer'
import path from 'node:path'
import { uploadsDir } from './config.js'

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname) || '.jpg'
    cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`)
  },
})

export const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
})
