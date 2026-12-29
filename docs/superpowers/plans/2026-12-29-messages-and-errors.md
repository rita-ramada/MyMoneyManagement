# Messages and errors (#40) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Every save and delete confirms, every failure says what to do, and no address or crash gives a blank page.

**Architecture:** `api.ts` turns failures into two error types; `ErrorText` is the only place that words them. Confirmations go through one function, `showDone`, on top of `@mantine/notifications`.

**Tech Stack:** React 18, Mantine 8, React Query 5, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-ux-messages-import-phone-design.md`, section 1.

## Global Constraints
- Confirmation: bottom right, above the tab bar at phone width; 5 s; stays under pointer or focus; the newest replaces the last; polite.
- "The app isn't running" / "Open start.bat again and keep its window open, then try again."
- Made-up names only in tests.

## Review Focus
- No Wi-Fi: the app is local, so requests must still be sent (`networkMode: 'always'`).
- App stopped: say so at once, not after three silent retries.
- Old data on screen when a refresh fails: keep it, with the error above.
- Crash on Home, or in the header itself: still no blank app.
- Holding saved while a contribution is typed but not added: ask before closing.

## Tasks

### 1. Error types and wording
Files: `api.ts`, `queryClient.ts` (new), `main.tsx`, `ui/ErrorText.tsx`; tests `api.test.ts`, `queryClient.test.ts`, `ui/ErrorText.test.tsx`.
- `class AppNotRunningError extends Error`; `ApiError(status, message, explained = true)`; `api.health()`.
- `createQueryClient(): QueryClient`: `networkMode: 'always'` for queries and mutations; one retry, none for `AppNotRunningError` or an explained `ApiError`.
- `ErrorText({ error, retry?: true | (() => void), save?: string, failed?: string })`. `retry` alone refetches every failed query on screen. `save` is the button to press again; `failed` starts the title ("Not deleted").

### 2. Confirmations
Files: `ui/toast.tsx` (new), `main.tsx`, `test-utils.tsx`, `styles.css`; test `ui/toast.test.tsx`.
- `showDone(title: string, detail?: string): void`, and `<Toaster />`.

### 3. Use both everywhere
Files: Transactions, AddTransactionForm, RuleModal, Investments, Import, Home, Spending, NetWorth, every Settings section, NotificationsBell.
- Load errors get `retry`; forms get `save`; deletes get `failed`. Lists whose failure was silent (contributions, values, categories in Transactions and Rules, accounts in Spending, columns in Import, the bell) report it.
- Home shows one message, not three, when the app is stopped.
- Saving an existing holding closes its dialog, through the close guard.

### 4. Not found and crash
Files: `pages/NotFound.tsx` (new), `ui/PageMessage.tsx` (new), `ui/PageErrorBoundary.tsx`, `App.tsx`; tests beside them.
- A page file that can't be fetched asks `api.health()`: no answer means "isn't running"; an answer means the app was updated.

### 5. Check
Type check, all client tests, build, then Chrome with made-up data: server stopped while loading, saving and changing page; `/nope`; a crash; light and dark; 1280 and 390 px; axe. One fresh reviewer, then the PR.
