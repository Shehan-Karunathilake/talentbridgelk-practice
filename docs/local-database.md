# FEATURE-17 — MongoDB local development and Atlas

## What changes

The existing Atlas workflow remains the default. Local mode is an explicit Compose override, with a separate project and database:

| | Atlas (cloud) | Local/demo |
|---|---|---|
| Compose project | `talentbridgelk` | `talentbridgelk-local` |
| Mode | `DB_MODE=cloud` | `DB_MODE=local` |
| Backend runtime configuration | `server/.env` | `.local-db/backend.env` |
| Database | Existing Atlas database | `talentbridge_local` |
| Replica | Atlas-managed | Single member `talentbridge-local` at `mongo:27017` |
| CV storage bucket | Existing private `cvs` | Separate private `cvs-local` |
| Emails | Existing optional SMTP configuration | Disabled |
| Browser | http://127.0.0.1:8080 | http://127.0.0.1:8080 |

The databases do **not** synchronize. Existing Atlas users, jobs, applications and saved jobs are not copied. Local mode requires no Atlas network allowlist update. It still needs internet for Supabase authentication/storage, external learning links and initial image pulls. The local single-node replica set supports transactions but provides no high availability, host-level backup, or production TLS deployment.

## 1. Prerequisites

Windows PowerShell, Node.js 24, Git, current Docker Desktop (Linux containers) and Compose v2 or newer supporting health-dependent services. Start Docker Desktop first.

From your repository root:

```powershell
git status
docker info --format '{{.ServerVersion}}'
docker compose version
npm ci --prefix server
```

Keep `server/.env` and `client/.env` as they are. Do not share these files. Cloud Atlas connection strings must use the official `*.mongodb.net` endpoint (SRV or explicit seed list).

## 2. One-time setup and Supabase selection

For daily development with existing Supabase identities, use your existing public and backend Supabase settings:

```powershell
node scripts/setup-local-db.mjs
```

The setup reads only the Supabase values from your source files; it does not copy the Atlas URI, SMTP credentials, or legacy CV setting. It verifies the frontend URL and public key exactly match the backend. It generates independent random administrator/application passwords and a random replica key in the ignored `.local-db/` directory. It does not print the values, connect to either database, or contact Supabase. It refuses to overwrite existing files, and refuses new credentials if the expected local Docker volumes already exist.

**Isolated Supabase is recommended for complete system testing.** When you want to test registration, CV uploads and role workflows without touching any production authentication or storage service, use a dedicated test Supabase project. Prepare separate ignored source files using the existing safe templates:

```powershell
Copy-Item server/.env.example server/.env.demo
Copy-Item client/.env.example client/.env.demo
```

Edit only the Supabase URL/public/secret values in the respective files in your editor, using the test project; leave the demo source MONGO_URI blank. This is an alternative to the default one-time setup, not a second setup on an already provisioned local database:

```powershell
node scripts/setup-local-db.mjs server/.env.demo client/.env.demo
```

For CV testing, create a **new private bucket named `cvs-local`** in the chosen test Supabase project (Storage → New bucket; public access off). If using the existing Supabase project for sign-in, reuse existing test identities and have the project owner provision the separate private local bucket before attempting demo uploads. Do not register test users, test CV uploads or change storage policies in a production project. For a shared project, browsing, existing-account sign-in, matching and local jobs can be used without creating a bucket, but CV uploads/applications requiring a CV will fail safely until the local bucket is available. No automatic storage or auth provisioning is implemented. Existing storage ownership rules, signed private links and CV validation remain enforced; legacy CV references are disabled locally, and no email notifications are sent.

The five generated files must be kept private and backed up together:

- `root-password`: administrative password, used only for initialization.
- `app-password`: application/readiness password.
- `replica.key`: internal replica authentication key.
- `backend.env`: local MongoDB URI and selected backend Supabase configuration.
- `client.env`: selected public frontend Supabase values only.

Do not commit any of these files or copy them into image build contexts. On Windows keep the project directory in an account-private location; Node POSIX mode bits are not a substitute for Windows ACLs. With native Linux Docker, ensure file-based bind secrets are readable by the container's non-root Node UID (1000) without granting world access; the Mongo wrapper copies the root password/key into private tmpfs under the mongodb account. Docker Desktop file-share semantics must be checked on your machine.

If the directory is lost while the volumes exist, restore the original secret backup rather than generating a new one. Password/key regeneration is not rotation. Never delete the database to fix a credential problem.

## 3. Start local mode

Both browser stacks deliberately use the same loopback port. Stop the cloud Compose project first; this does not remove or modify Atlas data.

```powershell
docker compose -p talentbridgelk --env-file client/.env -f compose.yaml stop

$local = @('compose', '-p', 'talentbridgelk-local', '--env-file', '.local-db/client.env', '-f', 'compose.yaml', '-f', 'compose.local.yaml')
docker @local config --quiet
docker @local up -d --build
docker @local ps -a
```

Re-enter the `$local = @(...)` line in each new PowerShell session. Do not use a custom project name or mix the local override into cloud commands.

The official MongoDB 8.0 image implements first-run root initialization using a temporary loopback-only initialization listener. The final server always runs with authentication and replica keyfile enabled; no database ports are published. The dedicated initialization service waits for actual database commands, initiates the single member if uninitialized, waits for PRIMARY, creates only the database-scoped readWrite app user if absent, and validates existing users without overwriting them. A mismatched replica configuration or credentials will cause startup to fail instead of being replaced. The backend waits for both initialization completion and an authenticated primary/readiness check; the frontend waits for backend health.

Database data is stored in the named volume `talentbridgelk-local_mongo_data`. The MongoDB config data is also given a named volume. The dedicated network is internal, with only the backend and database services attached. The backend retains its original separate default network for Supabase and Nginx.

## 4. Verify health, API and demo seed

```powershell
docker @local ps -a
docker @local logs --tail 40 mongo-init backend
docker @local exec backend node -e "fetch('http://127.0.0.1:5000/').then(async r => { console.log(r.status, await r.json()); if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"
Invoke-RestMethod http://127.0.0.1:8080/healthz
Invoke-RestMethod 'http://127.0.0.1:8080/api/jobs?page=1'
docker @local exec backend node data/localDemo.js --verify
```

Expected: mongo/ backend/ frontend healthy; mongo-init exits with code 0 (normal one-shot service). The verify command checks the exact replica identity, authenticated reads, and a transaction write that is aborted and checked for absence. It is not an Atlas connectivity test.

```powershell
docker @local exec backend node data/localDemo.js --seed
docker @local exec backend node data/localDemo.js --seed
docker @local exec backend node data/localDemo.js --verify
Invoke-RestMethod 'http://127.0.0.1:8080/api/jobs?page=1'
```

Expected for a fresh local DB: first seed 8 inserted, second 0 inserted and 8 already present. Existing local edits are not overwritten. The 8 fictional jobs cover Frontend, Data, Security, Mobile, DevOps, Machine learning, QA and Backend. The script uses fixed namespace IDs and insert-only upserts. It will reject other hostnames/DBs, Atlas, unexpected URI options, non-local mode and unexpected replicas before writing.

The demo jobs have no employer owner, and no fake user, CV or application records are created. For application review, sign in as a real test employer and post an additional owned job through the UI. Never run the old `server/seed.js`: it contains an unrestricted job deletion.

Check port isolation:

```powershell
$mongoId = docker @local ps -q mongo
docker inspect $mongoId --format '{{json .NetworkSettings.Ports}}'
```

Expected: Mongo port 27017 is not mapped to a host port (null or no entries).

## 5. Browser verification / local roles

Open http://127.0.0.1:8080. In a dedicated test Supabase project, create appropriate test identities through the normal registration flow and complete account setup. If reusing an existing Supabase account, sign in normally, then complete the local profile when prompted. Roles and CV references live in each database and are not copied from Atlas. A previously registered administrator does not automatically become a local administrator. For authorized admin testing, the database operator may deliberately assign the existing **verified local account** its local admin role via the trusted local database administration process. Never assign admin automatically or accept an admin role from public registration; the initializer and seed do not do this.

Checklist:
- [ ] Visitor: browse, filter and open sample jobs; sign-in required for protected actions.
- [ ] Student: sign in/setup, edit student profile and skills, check recommendations and job-specific roadmap; add/remove saved jobs.
- [ ] Dedicated test CV bucket: upload a dummy PDF, verify private signed link, apply to an employer-owned test job; duplicate application rejected.
- [ ] Employer: sign in/setup, post and edit a job, see applicants, change application status, close or delete own job.
- [ ] Administrator: sign in using an intentionally provisioned local administrator, view stats and manage test job; check non-admin denial.
- [ ] Ensure user-created job and profile persist through restarts; verify local seed does not overwrite an edited demo job.
- [ ] Check cloud still uses its existing database and CV bucket when you intentionally switch back (no data migration).

Use dummy names, skills, companies and non-sensitive dummy PDFs. Do not use real personal CVs for testing. If using the same Supabase project, both instances on the same browser origin can share login state; sign out before switching users. A private browser window also isolates session state.

## 6. Stop, restart and verify persistence

```powershell
docker @local stop
docker @local up -d
docker @local ps -a
docker @local exec backend node data/localDemo.js --verify
docker @local exec backend node data/localDemo.js --seed
```

Verify the same previously created test job ID and profile. To test recreation of containers:

```powershell
docker @local down
docker @local up -d --build
docker @local exec backend node data/localDemo.js --verify
```

Plain down retains named volumes; **do not use down -v, volume prune, or destructive DB reset commands**. Rebuilds do not intentionally reset the database.

## 7. Switch back to Atlas

```powershell
docker @local stop
docker compose -p talentbridgelk --env-file client/.env -f compose.yaml config --quiet
docker compose -p talentbridgelk --env-file client/.env -f compose.yaml up -d --build
docker compose -p talentbridgelk --env-file client/.env -f compose.yaml ps
```

Atlas network restrictions still apply to cloud mode. If your public IP changed, use the appropriate Atlas allowlist (never open access to all addresses). To return to local, stop the cloud stack and repeat section 3; local data and credentials remain unchanged.

## 8. Troubleshooting

- Docker not running: start Docker Desktop; check `docker info`.
- Port 8080 already occupied: stop the other project (do not randomly stop unrelated containers).
- Setup says incomplete or mismatched configuration: do not delete secrets; restore them, verify selected source values and directory permissions.
- Mongo init exits 1: inspect only sanitized logs and status with `docker @local logs --tail 40 mongo-init`; verify expected local volume and corresponding secrets. Init has a finite retry budget; it will not overwrite users or reconfigure an unexpected replica. After diagnosing a transient error, rerun `docker @local up -d`.
- Backend cannot start: check both database services and the mounted local secret; verify health and correct mode. No automatic cloud fallback.
- CV unavailable in local mode: verify the selected Supabase project and that the new `cvs-local` bucket is private; do not switch the bucket to public or use cloud objects to bypass a failure.
- If regular Atlas mode reports database connection failure, verify your actual Atlas host, internet, credentials and IP access rather than changing local mode.

## 9. Regression checks

```powershell
node --test checks/*.test.cjs
npm --prefix client run build
git diff --stat
git status --short
```

The additional tests use synthetic configuration, model validation and mocked initialization/readiness and local seed operations; they never connect to Atlas. The actual container, MongoDB authentication, transaction and persistence verification is a separate live check using the commands above.
