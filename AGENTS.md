# ElysiumHealth house rules

Personal health, fitness and nutrition app. Single user, iOS only. Read
`HANDOFF.md` first, and update it at the end of every session.

## Hard rules

These are enforced mechanically where possible. Do not rely on remembering them.

1. **No em dashes** in code, copy or comments. En dashes and horizontal bars are
   banned too, since they are what people reach for next. `npm run lint:emdash`.
2. **No literal hex colours** outside `src/theme/tokens.ts`. `npm run lint:hex`.
3. **No pure white and no pure black.** Asserted in the palette contract tests.
4. **A screen must be readable in greyscale.** State is never carried by colour
   alone. Also asserted in the palette tests.
5. **Center alignment by default** for titles, headers, card contents, buttons.
6. **No data tables.** Lists, cards and stacked rows only. Set rows are the
   closest call: inline mono like `135 x 8 @8`, no column headers, no grid rules.
7. **At most one Vercel cron in the whole project**, with self gating inside it.
8. **Every string goes through `@/components/Text`** so it picks up the type
   scale and the palette. Importing `Text` from react-native is blocked by lint.
9. **`expo-haptics` is imported in exactly one file**, `src/lib/haptics.ts`.
10. **Every duration passes through `useMotion`** so reduce motion is respected.

## Stack facts worth knowing before you write code

- **Data modifying CTEs share one snapshot.** A `delete` CTE and an `insert`
  CTE in the same statement do not see each other, so a plain unique index will
  reject the insert on a value the delete is removing. That bit the template
  block replace. The fix is a `DEFERRABLE INITIALLY DEFERRED` constraint, which
  is checked against the final state at commit. See migration 0002. Drizzle
  cannot express DEFERRABLE, so the constraint is not declared in the schema
  file and there is a deliberate no op migration keeping the snapshot honest.
- **Never interpolate a JS array into raw SQL as `any(${arr}::uuid[])`.**
  Drizzle sends it as a record and Postgres refuses to cast it. Use `inArray()`.
- The Neon HTTP driver has **no interactive transactions**. `db.transaction`
  with `SELECT FOR UPDATE` does not work. Anything that must be atomic across
  statements is a single CTE statement. This is why PR detection and template
  block replacement are written the way they are.
- Every table carries `userId` and every query filters on it. One user today,
  but the alternative is a migration later.
- The active session is **not** TanStack Query state. Query owns the library,
  templates, history and last performed. Zustand plus SQLite plus the outbox own
  the in flight session.
- Session ids are generated **on the client**, so every write is idempotent via
  `on conflict (id)` and the session works fully offline.
- The rest timer stores an absolute `endsAt`, never a remaining duration.
- Deploy with `vercel --prod` from `backend/`, which is where the project is
  linked.

## Divergence from the sibling repos

`cobalt` is the design system precedent and most of `src/theme` comes from it.
One rule does **not** carry over: cobalt bans `withSpring` in lint. This app
requires springs, for the Day Bar settle and for sheet presentation. Use the
shared `SPRING` config in `src/motion` so they cannot drift.

`elysiumvault` is the stack precedent. Do not port its legacy hex bearer token
fallback in `lib/auth.ts`, which exists only for its pre-Clerk installs.
