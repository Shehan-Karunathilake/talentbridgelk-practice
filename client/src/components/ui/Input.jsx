function Input({ label, id, className = "", ...props }) {
  return (
    <div className="min-w-0">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-muted mb-1.5">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full min-w-0 px-4 py-2.5 rounded-lg bg-surface-2 border border-border text-text placeholder:text-muted/70 focus:border-brand-500 focus:outline-none ${className}`}
        {...props}
      />
    </div>
  );
}

export default Input;