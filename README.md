
# Student Task Manager

GitHub repository: https://github.com/laythkarzoun/FinalProject

Students can register, sign in, create and edit tasks, search and filter their task list, and review progress on a dashboard.

## Requirements

Install Node.js 24 LTS with npm. The first installation needs internet access. Use the default local development settings and keep ports 3000 and 5173 free. SQLite runs locally and needs no separate installation.

## Run locally

Extract the ZIP or clone this repository. Open two terminals in the project folder containing this README. On Windows, use Command Prompt or replace npm with npm.cmd in PowerShell.

### Terminal 1 — Express API

```sh
cd backend
npm ci
npm start
```

The server creates backend/database.sqlite and its tables on first launch. Check [API health](http://localhost:3000/api/health) for a success response. Keep the server running.

### Terminal 2 — React and Vite

```sh
cd frontend
npm ci
npm run dev -- --port 5173 --strictPort
```

Open [Student Task Manager](http://localhost:5173) using localhost in the address. Register a new account, sign in if prompted, and add a task. Refresh the task list to check that the task was saved.

Stop each process with Ctrl+C. On subsequent runs, skip npm ci unless dependencies changed. Windows users can also run INSTALL.bat once and START-PROJECT.bat to launch both servers.

## Checks

After installation, run these commands from the project root.

```sh
cd backend
npm test
cd ../frontend
npm run lint
npm run build
```

## Project layout

- backend/ contains the API routes, controllers, middleware, SQLite initialization and integration tests.
- frontend/src/ contains pages, components, context providers and API clients.
- Each package includes its own lockfile and .env.example. No .env file is required for local defaults.

Keep local databases, .env files, node_modules and generated build output out of version control.
