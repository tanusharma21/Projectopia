# Projectopia

Projectopia is a professional full-stack team task manager for verified employees and interns.

## Features

- Signup and login authentication
- Employee and intern access restriction using organization access code
- Admin and Member role-based access
- Separate pages for Dashboard, Projects, Tasks, Team, and Management
- Project creation and team assignment
- Task creation, assignment, priority, due date, and status tracking
- Dashboard cards for total, in-progress, completed, and overdue tasks
- PostgreSQL database (Railway-managed in production, local/Neon Postgres in development)

## Database Schema

Use this code during signup:

```text
PROJECTOPIA-2026
```

For real use, change `ACCESS_CODE` inside `backend/.env`.

## Run in VS Code

Open the main `Projectopia` folder in VS Code.

### Terminal 1: backend

```powershell
cd backend
npm install
npm start
```

The backend runs on:

```text
http://localhost:5000
```

### Terminal 2: frontend

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs on:

```text
http://localhost:5173
```

## Page structure

After login, the sidebar opens different pages:

- Dashboard
- Projects
- Tasks
- Team
- Management, visible only to Admin users

## License

MIT — see [LICENSE](./LICENSE).

## Notes

- Do not use `npm start` in the frontend. This frontend uses Vite, so use `npm run dev`.
- Keep both backend and frontend terminals running at the same time.
