import { STATUS_CLASS, STATUS_LABEL, formatPrice, type Status } from '@/lib/status'
import { cn } from '@/lib/cn'

export default function StatusBadge({
  status,
  price,
  className,
}: {
  status: Status
  price?: number | null
  className?: string
}) {
  const p = status === 'sell' ? formatPrice(price) : null
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium',
        STATUS_CLASS[status].badge,
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', STATUS_CLASS[status].dot)} aria-hidden />
      {STATUS_LABEL[status]}
      {p && <span className="font-semibold">{p}</span>}
    </span>
  )
}
