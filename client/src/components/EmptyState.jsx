function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="text-center py-16 px-4 bg-surface border border-dashed border-border rounded-xl">
      {Icon && <Icon className="mx-auto text-brand-400 mb-3" size={36} />}
      <h3 className="font-semibold text-lg">{title}</h3>
      {text && <p className="text-sm text-muted mt-1">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export default EmptyState;