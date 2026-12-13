TalentBridgeLK - Phase 01 / BUG-01 & BUG-02
Baseline: uploaded TalentBridgeLK repository, commit 066a4fa.

Copy only these two replacement files into the matching folders of your existing working project:
  client/src/pages/Profile.jsx
  server/routes/profileRoutes.js
Back up or commit your current changes first. Do not replace .env, node_modules or the whole project.

Changes: loading/error/retry states; prevent edits before successful profile retrieval; required name/degree/university on save; CV-only request; partial update allowlist; no upsert when editing a missing profile; update restricted to existing student profile.
Existing public CV storage flow remains for compatibility. Private storage migration and registration/role synchronization are separate fixes. A missing profile must be resolved through onboarding rather than implicitly created by editing.

Optional isolated test: extract this ZIP to a separate folder, then run:
  node --test checks/profile-update.test.cjs
This uses mocked persistence and does not connect to any live services.

Verification: backend Node syntax and frontend JSX parsing passed; nine isolated route-handler tests passed. Live browser, MongoDB, Supabase, CV upload and production build not tested here. Use dummy data and a test account for live tests.
