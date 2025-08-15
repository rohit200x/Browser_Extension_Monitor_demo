# Browser Extension Monitor (MERN + Vite)

Minimal MERN + Vite project to discover, ingest, monitor Chrome and Firefox browser extensions,
support client keyword lists, compute a fraud risk, and show results in a web UI.

## Quick start

1. Make sure you have Node.js (v16+) and MongoDB running locally or a remote connection string.
2. Clone the project and open two terminals.

### Backend
```bash
cd backend
cp .env.example .env
# edit .env with your MONGODB_URI
npm install
npm run dev
