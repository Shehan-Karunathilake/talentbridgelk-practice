function Card({ className = "", children, ...props }) {
  return (
    <div
      className={`min-w-0 bg-surface border border-border rounded-xl p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export default Card;