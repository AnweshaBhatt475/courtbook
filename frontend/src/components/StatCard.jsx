export default function StatCard({
  title,
  value,
  subtitle,
  icon,
  loading = false,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs animate-pulse">
        <div className="flex items-start justify-between">
          <div className="space-y-2.5 flex-1">
            <div className="h-3.5 w-24 rounded bg-gray-200" />
            <div className="h-8 w-28 rounded bg-gray-200" />
            <div className="h-3 w-32 rounded bg-gray-100" />
          </div>
          <div className="h-10 w-10 rounded-xl bg-gray-200" />
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-gray-900">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 text-green-600">
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}
