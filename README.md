# TicketFlow

TicketFlow is an internal project and issue tracker. Signed-in teammates can browse projects, create tasks, move work through four statuses and manage subtasks. AI Draft turns a short title into editable suggestions that require review before they enter the task form.

## Architecture

```text
Browser  ──→ React / Vite at /
    │             └──→ Supabase Auth (password login, session refresh)
    └──────→ FastAPI at /api
                  ├──→ Supabase Auth (validate access token)
                  ├──→ PostgREST (profiles, projects, tasks, subtasks, draft audit)
                  └──→ Groq (draft generation and model fallback)
```

The browser uses relative `/api` URLs. Vite proxies those requests in development. Vercel routes them to the FastAPI service in production. The API checks roles and ownership before mutations. Postgres also enforces row-level and column-level permissions for authenticated database clients.

## Environment

| Name | Place | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Backend | HTTPS Supabase origin with no trailing slash |
| `SUPABASE_ANON_KEY` | Backend | Public Supabase key used to validate access tokens |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend only | Supabase key with service privileges for API database operations |
| `GROQ_API_KEY` | Backend only | Enables AI drafts |
| `ENV` | Backend, optional | Defaults to `production`. Use `development` for local CORS and startup configuration checks |
| `VITE_SUPABASE_URL` | Frontend | Same Supabase origin used by the backend |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Public role key used for sign-in and refresh |

Copy each `.env.example` to `.env` in its own folder. Replace the examples locally. Use the Supabase service-role key and Groq key only as private backend environment variables. Environment variables set by the process take precedence over files. Production starts in diagnostics mode when required Supabase configuration is missing.

## Local run

Use Python 3.11 or later and Node 22.12 or later. From the repository root, install the backend dependencies and start Uvicorn.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -c "from app.main import app"
uvicorn app.main:app --reload
```

In another terminal, from the repository root:

```powershell
cd frontend
npm ci
npm run build
npm run dev
```

Open [TicketFlow locally](http://localhost:5173). Backend health is at [localhost:8000/api/health](http://localhost:8000/api/health). Interactive API docs, when configured, are at [localhost:8000/api/docs](http://localhost:8000/api/docs).

## Supabase setup

1. Open the intended Supabase project and run [01_schema.sql](supabase/01_schema.sql), [02_rls_policies.sql](supabase/02_rls_policies.sql) and [03_seed.sql](supabase/03_seed.sql) in order in the SQL Editor. On a fresh database, the verification queries should show three demo projects, 28 tasks and 31 subtasks.
2. In Auth → Users, add `priya.sharma@ticketflow.demo`, `rahul.verma@ticketflow.demo`, `ananya.iyer@ticketflow.demo` and `sam.carter@ticketflow.demo` with auto-confirm enabled. Give each user a password through Supabase.
3. Set Priya's role with `update public.profiles set role='admin' where email='priya.sharma@ticketflow.demo';` and run the seed again to attach users to the demo records. The verification queries should show four profiles, one admin and assigned demo tasks.
4. In Auth → URL Configuration, set Site URL to the Vercel production origin and allow the production origin and `http://localhost:5173` as redirect URLs.

Task creation uses a database transaction for the task, its subtasks and its draft audit transition. The database serialises project task numbering, subtask positions and draft quota reservations. The backend remains the entry point for the typed project-delete confirmation.

## Deploy to one Vercel project

1. Stage the repository and run `powershell -File scripts/pre_push_check.ps1`. Commit the source and push to a GitHub repository accessible to the Vercel project.
2. Import the repository with root directory `./` and select the **Services** framework. Set the four backend and two frontend environment variables in Vercel for Production, Preview and Development. Deploy after the variables are set and redeploy after any change.
3. Verify `/api/health` and `/api/health/config` on the production domain. Compare the configured Supabase host with `VITE_SUPABASE_URL`.
4. Sign in as Priya and create a task from an accepted AI draft. Move it to QA, complete a subtask and delete the disposable task.

The current Services configuration uses `services` and service-destination rewrites. Vite builds to `frontend/dist` and uses a static-first rewrite for direct links. The Python entrypoint is `backend/index.py`, configured as `index:app` relative to the API service. The API strips `/api` when present and keeps the Swagger URLs working under that prefix. The Python function's configured maximum duration is 30 seconds. [Vercel Services](https://vercel.com/docs/services) · [Service configuration reference](https://vercel.com/docs/services/config-reference) · [Services routing](https://vercel.com/docs/services/routing)

## Verification

Run the smoke test from the root with the backend virtual environment active. The password prompt uses hidden input. `--with-ai` also checks normal drafting, rejection and injection blocking.

```powershell
python -m pytest backend/tests
python scripts/smoke_test.py --base-url http://localhost:5173 --email priya.sharma@ticketflow.demo --with-ai
python scripts/smoke_test.py --base-url https://YOUR-VERCEL-DOMAIN --email priya.sharma@ticketflow.demo --with-ai
cd backend
python evals/run_evals.py
```

The 28 evaluation cases run without inserting drafts. The suite checks live generation when a Groq key is configured and checks that the tasks table remains queryable when Supabase credentials are available. Tests simulate upstream Groq failures and the database quota response.

## AI safety and review

- A per-user reservation records each attempt before content is sent to Groq. Usage is limited to five attempts in a rolling minute and 40 in a rolling 24 hours. The response includes `Retry-After` when the limit is reached.
- Input is normalised. The guardrails block instruction injection, known credential patterns, payment card numbers and selected harmful requests. Emails and phone numbers are redacted. Blocked audit rows use a placeholder title and keep the decision flags. Project context is sanitised before prompt construction.
- The model sees delimited user data and returns a validated JSON object. The pipeline blocks canary leaks and secrets, removes links and markup, and highlights entities absent from the input. Four or more ungrounded entities require a reviewer acknowledgement. Common vague titles get clarification questions without a model call.
- Fallback uses `openai/gpt-oss-120b` and then `openai/gpt-oss-20b`. Groq retired the two requested Llama models from free and developer tiers. [Groq model deprecations](https://console.groq.com/docs/deprecations) · [Groq model catalog](https://console.groq.com/docs/models)
- The UI renders suggestions as plain text. Accept copies the editable draft into the form and records the review, and Create task saves it. Reject records the decision. An unavailable AI service leaves manual task creation available.

## Assumptions

1. Every authenticated user can see all projects and tasks. Project-level membership is out of scope.
2. Roles are `admin` and `member`. Anyone authenticated can create projects and tasks.
3. The reporter, assignee, project owner or an admin can edit and move a task and manage its subtasks. The reporter, project owner or an admin can delete it.
4. Project owners and admins can edit or delete projects. Deleting a project requires typing the project key and cascades to its tasks.
5. Issue date is `tasks.created_at`. Assigned by is the reporter and Assigned to is the assignee.
6. Statuses are `todo`, `in_progress`, `qa` and `released`, displayed as To Do, In Progress, QA and Released. Use the row dropdown to move tasks.
7. Subtasks are one level deep, with a title of at most 200 characters, a checkbox and a limit of 50 per task.
8. Task keys use `<PROJECT_KEY>-<number>`. A database trigger allocates numbers within the project.
9. Users may write English or Hinglish. AI drafts are requested in English.
10. The Groq free tier has its own quotas. Model fallback and a per-user request budget handle transient limits.
11. Email notifications, comments, attachments and Storage are out of scope.
12. The UI prioritises clarity and task workflow over decorative polish.

Optional items deferred are a separate model moderation call, a 30-second token cache, dark mode and an admin AI audit list endpoint. The opt-in Llama Guard model was also absent from Groq's current model catalog.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| 401 on `/api/me` | Compare both Supabase hosts and Vercel env scopes. Redeploy, confirm the user and sign in again. |
| 404 on `/api/...` | Confirm the Services framework, API rewrites and Python service entrypoint. |
| CORS error | Check that the browser calls relative `/api`, remove any legacy `VITE_API_URL`, and rebuild. |
| Blank page | Run `npm run build`, verify the two `VITE_` variables and open the browser console. |
| 500 response | Find the `X-Request-ID` in the backend function logs. |
| 503 `config_invalid` | Read the variable name and reason from `/api/health/config`. |
| 503 `ai_unavailable` | Check Groq credentials, model availability and the provider quota. |
| 429 `ai_rate_limited` | Retry after the time shown by the app or the `Retry-After` header. |
| AI draft repeatedly blocked | Check the title and description against `backend/app/services/ai_guardrails.py`. |
| Slow first request | Retry after a possible serverless cold start. |
