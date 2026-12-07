# Frontend Architecture (`KNOWMILI-LEARNING-FRONTEND`)

## Feature-Based Modular Architecture

- `src/app/`: Application root providers (`QueryClientProvider`, `RouterProvider`) and route definitions.
- `src/layouts/`: Independent `StudentLayout` and `AdminLayout` shells.
- `src/features/`: Self-contained domain features (`auth`, `student-dashboard`, `admin-dashboard`, `courses`, `lessons`, `progress`).
- `src/features/question-renderers/`: Registry of reusable student question renderers keyed by `questionType` (no per-course game engines).
- `src/features/admin-question-editors/`: Registry of reusable admin question editors keyed by `questionType`.
- `src/api/`: Typed OpenAPI client (`openapi-fetch`) consuming `src/api/generated/schema.ts`.
- `src/stores/`: Client-side Zustand stores (`auth.store.ts`).
- `src/components/ui/`: Reusable shadcn/ui components.
