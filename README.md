# KNOWMILI-LEARNING-FRONTEND

Frontend web application for the **Knowmili Interactive Language Learning and Skill Test Preparation Platform** supporting **JLPT N5**, **JLPT N4**, **JFT-Basic**, and all configured **SSW Skill Test industries**.

## Stack

- React 19 + TypeScript (strict) + Vite
- Tailwind CSS v4 + shadcn/ui primitives
- TanStack Query + `openapi-fetch` (typed from backend OpenAPI spec)
- Zustand + React Hook Form + Zod
- React Router v7 with independent Student (`/`) and Admin (`/admin`) layouts

## Quick Start

```bash
cp .env.example .env
npm install
npm run dev
```

## Scripts

- `npm run typecheck` — Strict TypeScript check
- `npm run lint` — ESLint check
- `npm run build` — Production build
- `npm test` — Vitest component & routing tests
- `npm run contracts:generate` — Generate `src/api/generated/schema.ts` from backend `openapi.json`
