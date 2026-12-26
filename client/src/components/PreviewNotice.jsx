export function PreviewBanner() {
  return (
    <aside className="border-b border-warning/40 bg-surface px-4 py-3 text-center text-sm text-warning" role="note">
      Restricted preview: public browsing only. Sign-in, applications, CVs, and account actions are disabled.
    </aside>
  );
}

export default function PreviewNotice() {
  return (
    <section className="wrap page">
      <div className="panel max-w-2xl mx-auto text-center">
        <h1 className="text-2xl font-bold">Restricted preview</h1>
        <p className="mt-3 text-muted">
          This preview is limited to public job listings and career paths. Sign-in,
          registration, applications, CV access, and account features are unavailable.
        </p>
      </div>
    </section>
  );
}
