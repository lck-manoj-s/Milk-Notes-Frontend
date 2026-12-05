# Milk Notes — Frontend

## Table of Contents

- [Overview](#overview)
- [Technology Stack](#technology-stack)
- [Features](#features)
- [Project Structure](#project-structure)
- [Installation](#installation)
- [Usage](#usage)

## Overview

The frontend is a React single-page application for **Milk Notes**, a multi-tenant milk-delivery accounting tool. It serves three roles: **ADMIN** (creates milkmen, issues codes, manages passwords), **MILKMAN** (manages producers, consumers, rates, entries, payments and corrections), and **PRODUCER / CONSUMER** (views statements, dashboard and raises corrections).

The UI is organized by feature (`members`, `entries`, `rates`, `payments`, `corrections`, `statements`, `dashboard`, `admin`, `settings`, `auth`) with shared UI primitives and API/auth/toast helpers. All server data comes from the backend REST API; the session JWT is kept in `sessionStorage`, and roles gate routes through dedicated guards.

## Technology Stack

- **React 19** with **React Router 7** (client-side routing and protected routes)
- **Vite 8** dev server and production bundler (`npm run dev`, `npm run build`)
- **oxlint** for linting (`npm run lint`)
- Plain CSS (`App.css`, `index.css`) — no CSS framework
- Vanilla JS/JSX (`type: module`); API calls via `fetch` in `src/shared/api.js`
- Environment configuration via local, git-ignored `.env` (template: `.env.example`) and
  `.env.production` for production builds

## Features

- **Authentication screens** — sign in with milkman code + login + password; first-time setup with one-time code; password reset.
- **Admin console** — paginated milkmen list (15 per page), create milkman with setup code, per-milkman feature-key toggle, setup-code regeneration and password reset; reset-password dropdowns list only accounts with a password set.
- **Members page** — search, Active / Inactive / All filters (default Active), pagination; create/edit producers and consumers with optional login accounts; toggle member active status (linked user stays in sync); reset setup code only for accounts without a password; embedded CSV import panel with preview, Start import and results summary.
- **Rates page** — active/history tabs (active = in force today, including future-ending rates), create/replace/end with date-only inputs, CSV import panel with preview, date-only parsing (`effectiveFromDate,effectiveToDate`) and per-row import summary. A future `effectiveFrom` is rejected client- and server-side; `effectiveTo` may be in the future.
- **Deliveries & Collections pages** — daily entry grid with save-all / save-row, recorded-entries views, and CSV import panels with preview and summary. Entry forms only show active members.
- **Payments page** — record payments, paginated listing with period and direction filters.
- **Corrections page** — propose/list/filter corrections (All, Awaiting my decision, Accepted, Rejected), decision actions for the opposing party.
- **Statements page** — member dropdown (includes inactive members for historic periods) and date range; running-balance report; member-facing statement view.
- **Dashboard** — daily/monthly KPIs for milk and money with interval-appropriate hints, "producers/consumers without entry" counts, and daily/monthly litre charts.
- **Settings** — change password with validation rules and Cancel (returns to `/app`).
- **UX consistency** — import pages share the same layout (centered Choose CSV file, preview heading "Preview of your … import with N records", hidden description/toolbar during preview, results KPIs, back buttons at the end), and error/toast messages are sized and spaced for readability.

## Project Structure

```
frontend/
├── index.html, package.json, vite.config.js, .env
└── src/
    ├── main.jsx, App.jsx, App.css, index.css
    ├── app/routes.jsx                 # route guards (GuestOnly, RequireAuth, RootRedirect)
    ├── shared/                        # api.js, auth.jsx, auth-context.js, toast*.jsx,
    │                                  # ui.jsx, Icons.jsx, Pagination.jsx, format.js
    └── features/
        ├── auth/                      # AuthScreens.jsx, ResetScreen.jsx
        ├── dashboard/HomeScreen.jsx
        ├── members/                   # MembersScreen, MembersImportPanel, MembersSummaryScreen
        ├── entries/                   # EntryScreen, DeliveriesImportPanel, CollectionsImportPanel
        ├── rates/                     # RatesScreen, RatesImportPanel
        ├── payments/PaymentsScreen.jsx
        ├── corrections/CorrectionsScreen.jsx
        ├── statements/                # StatementScreen, statementLabels.js
        ├── settings/SettingsScreen.jsx
        └── admin/AdminScreen.jsx
```

Routes: public `/login`, `/setup`, `/reset`; admin `/admin/**`; milkman `/app/**` (`/app/members/:type`, `/app/rates`, `/app/deliveries`, `/app/collections`, `/app/payments`, `/app/corrections`, `/app/reports`, `/app`); member `/app/statement`, `/app/my-corrections`, `/app/corrections/new`.

## Installation

1. **Prerequisites**: Node.js (tested with Node 26) and npm; the backend API running on port 8080.
2. **Install dependencies**: `cd frontend && npm install`.
3. **Configure the API URL**: copy `.env.example` to `.env` and set `VITE_API_BASE_URL` (dev default `http://localhost:8080`). Both `.env` and `.env.production` are git-ignored; `.env.production` targets `http://localhost:8081`.
4. **Development server**: `npm run dev` — Vite serves the app at `http://localhost:5173` with hot reload.
5. **Production build**: `npm run build` → static assets in `dist/`; serve them with `npm run preview` or any static web server.
6. **Lint**: `npm run lint` (oxlint; currently 0 warnings/errors).
7. **Docker** (example, mounting the source for the dev server):
   ```bash
   docker run -d --name milk_notes-frontend -p 5173:5173 -w /app \
     -v "$PWD:/app" node:26.13.1 \
     npm run dev -- --host 0.0.0.0 --port 5173 --strictPort
   ```

## Usage

### Starting the application

1. **Start the backend** first (see backend README) and confirm `http://localhost:8080/actuator/health` returns `UP`.
2. **Start the frontend**: `npm run dev` (or `docker start milk_notes-frontend`) and open **http://localhost:5173**.
3. **Sign in**: choose the correct role flow —
   - **Milkman**: enter your milkman code, login name and password (first login after creation uses the one-time setup code on `/setup`).
   - **Producer/Consumer**: sign in with the login name created for you by your milkman and your password.
   - **Admin**: sign in with the platform admin account to manage tenants.
4. **Navigate by role**: after login you land on the dashboard; the sidebar shows only the modules your role can use. Use the header buttons on each page to add records or open the import panels.
5. **Sign out** from the top-right account menu; the session token lives in `sessionStorage` and expires after 12 hours.

### Benefits of using this application

- **Fast daily entry** — record a whole day's collections and deliveries in a grid and save once, or save row by row; rates are applied automatically by date.
- **Bulk data made easy** — CSV import panels for members, rates, deliveries and collections with a preview, date-only rate columns, flexible date formats for members/entries, per-row validation and a clear Imported/Skipped summary.
- **Clear financial picture** — dashboards and statements show what is owed to producers and by consumers, with hints tied to the selected period rather than lifetime totals.
- **Self-service for members** — producers and consumers can check their own statements, see daily totals and propose corrections without contacting the milkman.
- **Safer operations** — inactive members never appear in new entry forms, corrections are decided by the other party, and all actions are scoped to the logged-in tenant.
- **Works on small screens** — responsive layout turns the entry grid into member cards on mobile.
