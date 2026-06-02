export function LoadingSpinner({ size = 40, text }) {
  return (
    <div className="flex flex-col items-center justify-center p-8">
      <div 
        className="animate-spin rounded-full border-4 border-surface-container border-t-primary"
        style={{ width: size, height: size }} 
      />
      {text && <p className="mt-4 text-on-surface-variant font-medium text-sm">{text}</p>}
    </div>
  );
}

export function Skeleton({ width, height = 20, radius = 8, className = '' }) {
  return (
    <div
      className={`animate-pulse bg-surface-container-high ${className}`}
      style={{ width: width || '100%', height, borderRadius: radius }}
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="flex flex-col bg-surface rounded-[16px] overflow-hidden border border-outline-variant">
      <Skeleton height={200} radius={0} />
      <div className="p-4 flex flex-col gap-2">
        <Skeleton height={24} width="70%" />
        <Skeleton height={16} width="50%" />
        <Skeleton height={16} width="90%" />
        <div className="flex gap-2 mt-2">
          <Skeleton height={32} width={80} radius={20} />
          <Skeleton height={32} width={100} radius={20} />
        </div>
      </div>
    </div>
  );
}
