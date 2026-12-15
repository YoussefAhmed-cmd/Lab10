# Lab 10 - Mini Twitter API (Docker, CI and Railway)

## Run with Docker
```
docker build -t first-time .
docker run --env-file .env -p 5000:5000 first-time
```

## Run with Docker Compose (API + MongoDB)
```
docker compose up --build
```

## Environment variables
- `PORT` (default 5000)
- `MONGO_URI` (copy `.env.example` to `.env` and edit it)

## Test
```
npm install
npm test
```

Health check: `GET /api/health` returns `{"status":"ok"}`.
Swagger UI: `/api-docs/`
