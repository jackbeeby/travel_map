# Working rules for this repository

`docs/PLAN.md` is the single source of truth. It holds the requirements, the
decisions, the roadmap and the request log.

**Every time the owner asks for something:**

1. Read `docs/PLAN.md` before changing any code.
2. Add the request to the *Request log* (date, what was asked, outcome).
3. If it changes scope, update *Requirements* or *Roadmap* first, then build.
4. Record any choice that would be hard to reverse under *Decisions*.
5. When finished, update the status boxes. Only tick something that was tested.
   Update `docs/DOCUMENTATION.md` if the database, API, files or behaviour changed.
6. Do not build roadmap items that were not asked for. Suggest them instead.

**Code rules**

- Next.js App Router, plain JavaScript. No TypeScript.
- Simple, readable code over clever code. Plain CSS in `app/globals.css`.
- Ask before adding an npm package. The current list is deliberately short.
- One app: pages and API live together in this Next.js project.
- Secrets go in `.env` only (git-ignored). Keep `.env.example` in step.
- Schema changes go in `lib/schema.js` and must be safe to run repeatedly.

**Checks before finishing:** `npm test`, `npm run build`, and for anything
visible, look at it in a browser at desktop and phone width.
