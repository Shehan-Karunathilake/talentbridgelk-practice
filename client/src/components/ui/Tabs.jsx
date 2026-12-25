function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tb-tabs flex gap-1 border-b border-border overflow-x-auto overflow-y-hidden" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 shrink-0 transition ${
            active === t.id
              ? "border-brand-500 text-brand-400"
              : "border-transparent text-muted hover:text-text"
          }`}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="ml-2 text-xs bg-surface-2 px-2 py-0.5 rounded-full">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export default Tabs;