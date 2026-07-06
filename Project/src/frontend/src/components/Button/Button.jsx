export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled = false,
  onClick,
  type = 'button',
  className = '',
  id,
  ...props
}) {
  const baseClasses = "inline-flex items-center justify-center font-semibold transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed";
  
  const sizeClasses = {
    sm: "h-9 px-4 text-sm rounded-lg",
    md: "h-11 px-6 text-base rounded-[8px]",
    lg: "h-14 px-8 text-lg rounded-[12px]",
  };

  const variantClasses = {
    primary: "bg-gradient-to-r from-primary-container to-secondary-container text-on-primary-container hover:shadow-[0_8px_24px_rgba(157,0,255,0.3)] hover:brightness-110",
    secondary: "bg-transparent border-2 border-tertiary text-tertiary hover:shadow-[0_4px_16px_rgba(0,219,233,0.2)] hover:bg-tertiary/10",
    outline: "bg-transparent border border-outline-variant text-on-surface hover:border-primary-fixed-dim hover:text-primary-fixed-dim",
    ghost: "bg-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container",
    danger: "bg-error text-on-error hover:bg-[#ff3b3b] hover:shadow-[0_8px_24px_rgba(255,59,59,0.3)]",
  };

  const classes = [
    baseClasses,
    sizeClasses[size],
    variantClasses[variant],
    fullWidth ? "w-full" : "",
    className,
  ].filter(Boolean).join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      onClick={onClick}
      id={id}
      {...props}
    >
      {loading && (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {children}
    </button>
  );
}
