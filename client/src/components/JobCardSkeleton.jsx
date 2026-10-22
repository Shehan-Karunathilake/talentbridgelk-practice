function JobCardSkeleton() {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 animate-pulse">
      <div className="flex gap-3">
        <div className="w-11 h-11 rounded-lg bg-surface-2" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-surface-2 rounded w-3/4" />
          <div className="h-3 bg-surface-2 rounded w-1/2" />
        </div>
      </div>
      <div className="h-3 bg-surface-2 rounded w-2/3 mt-5" />
      <div className="flex gap-2 mt-5">
        <div className="h-6 w-16 bg-surface-2 rounded-full" />
        <div className="h-6 w-14 bg-surface-2 rounded-full" />
      </div>
    </div>
  );
}

export default JobCardSkeleton;