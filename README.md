# Smart City Housing — Issue Management

A full-stack issue-management platform for smart-city housing: residents report housing/civic issues and track them, with authenticated access and file uploads.

## Features

- Issue reporting and tracking workflow
- JWT authentication with bcrypt password hashing
- File/image uploads with Multer
- TypeScript frontend built with Vite for fast development

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | TypeScript, Vite |
| Backend | Node.js, Express.js, JWT |
| Uploads | Multer |

## Project Structure

```
smart-city-housing/
├── client/   # TypeScript + Vite frontend
└── server/   # Express API (auth, issues, uploads)
```

## Getting Started

```bash
git clone https://github.com/Pranav17-R/smart-city-housing.git
cd smart-city-housing

# backend
cd server && npm install && npm run dev

# frontend (separate terminal)
cd client && npm install && npm run dev
```

---

Built by [Pranav Raut](https://github.com/Pranav17-R) — final-year B.Tech Computer Engineering student building full-stack and AI products.
