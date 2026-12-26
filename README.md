# TalentBridgeLK (Practice)

Job and internship platform for Sri Lankan students.

Built with: React, Node.js, Express, MongoDB, Supabase.

For development without Atlas IP allowlisting, see [Local MongoDB and Atlas workflow](docs/local-database.md).

## Restricted Vercel Preview

Vercel Preview deployments must set backend `PREVIEW_MODE=true` and
`DB_MODE=cloud`. Use a separate Atlas database named `talentbridge_preview`
and a dedicated user named `talentbridge_preview`, authenticated against that
database and granted only the built-in `read` role on it. Set `MONGO_URI` to
that Atlas target; never use production database credentials or data. Preview
mode rejects other database targets and does not require Supabase credentials.
It serves only read-only health and public job endpoints; authentication,
CV/storage, email, and all write routes are unavailable.

Set frontend `VITE_PREVIEW_MODE=true` and `VITE_PREVIEW_API_URL` to the
separate HTTPS preview-backend origin. Keep `VITE_API_URL` set to the normal
backend origin; the build rejects a preview URL that equals it. Set both
preview-mode variables to `false` for Production. Vercel Preview builds must
explicitly enable preview mode; Production builds reject it.

Populate the preview database separately with approved preview data. Do not
run production seed scripts or use production credentials for preview.
