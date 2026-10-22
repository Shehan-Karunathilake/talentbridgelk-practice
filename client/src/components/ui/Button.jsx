const variants = {
  primary: "bg-brand-600 hover:bg-brand-700 text-white",
  secondary: "bg-surface-2 hover:bg-border text-text border border-border",
  ghost: "hover:bg-surface-2 text-text",
  danger: "bg-danger/90 hover:bg-danger text-white",
  success: "bg-success/90 hover:bg-success text-white",
};

const sizes = {
  sm: "px-3 py-1.5 text-sm",
  md: "px-5 py-2.5 text-sm",
  lg: "px-7 py-3 text-base",
};

function Button({ variant = "primary", size = "md", className = "", children, ...props }) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export default Button;