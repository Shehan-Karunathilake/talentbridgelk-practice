const tones = {
  brand: "bg-brand-600/20 text-brand-400 border-brand-600/40",
  success: "bg-success/15 text-success border-success/40",
  warning: "bg-warning/15 text-warning border-warning/40",
  danger: "bg-danger/15 text-danger border-danger/40",
  info: "bg-info/15 text-info border-info/40",
  neutral: "bg-surface-2 text-muted border-border",
};

function Badge({ tone = "neutral", children }) {
  return (
    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full border ${tones[tone]}`}>
      {children}
    </span>
  );
}

export default Badge;