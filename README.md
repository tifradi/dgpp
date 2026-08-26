# DGPP React Template

A Domestic Gold Purchase Programme app: two-step (password + OTP)
sign-in into an internal dashboard with a sidebar covering
Administration (Users, Roles, Role Assignment), Registry (Gold Sellers),
and Processes (client gold registration - assay submission, locked
records, and a 4-stage payment tracker). Navy/gold palette originally
referenced from the Bank of Tanzania public site. Split into a client
and server, backed by a MySQL database (`dgpp`).

```
apps/
  client/   React + TypeScript + Vite + Tailwind CSS v4
  server/   Express + TypeScript API
```

## Run both

```bash
# terminal 1
cd server && npm install && npm run dev   # http://localhost:4000

# terminal 2
cd client && npm install && npm run dev   # http://localhost:5173
```

The client dev server proxies `/api/*` to the server (see
`client/vite.config.ts`), so no CORS setup is needed while developing.

See `client/README.md` and `server/README.md` for details on each side.
