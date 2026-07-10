# Team Task Manager

A full-stack Team Task Manager with React frontend, Express backend, Prisma, and PostgreSQL.

## Local setup

1. Install dependencies:

```bash
npm run install:all
```

2. Create `backend/.env` from `backend/.env.example` and add your PostgreSQL connection string:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
JWT_SECRET="replace-with-a-long-random-secret"
JWT_EXPIRES_IN="7d"
PORT=5000
FRONTEND_URL="http://localhost:5173"
```

3. Create `frontend/.env` from `frontend/.env.example`:

```env
VITE_API_URL=http://localhost:5000/api
```

4. Run database migrations:

```bash
npm run prisma:deploy --prefix backend
```

5. Optional seed data:

```bash
npm run seed --prefix backend
```

6. Start development servers:

```bash
npm run dev
```

## Railway deployment

1. Push this folder to GitHub.
2. Create a new Railway project from the GitHub repo.
3. Add a Railway PostgreSQL database.
4. In the web service variables, add:

```env
DATABASE_URL=<Railway PostgreSQL DATABASE_URL>
JWT_SECRET=<long random secret>
JWT_EXPIRES_IN=7d
NODE_ENV=production
```

`PORT` is supplied by Railway automatically. `FRONTEND_URL` is not required when the frontend is served by the same Express service.

Railway uses:

```bash
npm run build
npm start
```

The backend serves the built React app from `frontend/dist`, so one Railway service is enough.
