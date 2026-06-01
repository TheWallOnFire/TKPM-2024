export default function Input({
  label, type = 'text', error, icon: Icon, required, className = '',
  id, textarea, select, options, ...props
}) {
  const baseInputClass = `w-full bg-surface-container text-on-surface placeholder:text-outline-variant rounded-t-[8px] rounded-b-none border-b-2 border-outline-variant focus:outline-none focus:border-tertiary focus:bg-surface-container-highest transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed ${error ? 'border-error text-error' : ''} ${Icon ? 'pl-11 pr-4' : 'px-4'}`;
  
  const heightClass = textarea ? 'min-h-[120px] py-3' : 'h-12';

  const combinedClass = `${baseInputClass} ${heightClass} ${className}`;

  const renderInput = () => {
    if (textarea) return <textarea className={combinedClass} id={id} required={required} {...props} />;
    if (select) return (
      <select className={combinedClass} id={id} required={required} {...props}>
        {options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
    return <input type={type} className={combinedClass} id={id} required={required} {...props} />;
  };

  return (
    <div className="flex flex-col mb-4">
      {label && (
        <label htmlFor={id} className="font-inter text-sm font-semibold tracking-[0.05em] text-on-surface-variant uppercase mb-1.5">
          {label}{required && <span className="text-error ml-1">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {Icon && (
          <span className={`absolute left-4 pointer-events-none transition-colors ${error ? 'text-error' : 'text-outline-variant'}`}>
            <Icon size={18} />
          </span>
        )}
        {renderInput()}
      </div>
      {error && <span className="text-error text-xs font-medium mt-1.5">{error}</span>}
    </div>
  );
}
