import { cn } from '@/lib/cn'

/** A round initial: from the name when set, else the email */
export default function Avatar({ name, email, className }: { name?: string | null; email: string; className?: string }) {
  const initial = (name?.trim() || email).charAt(0).toUpperCase()
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full bg-primary/10 font-semibold text-primary', className)}
    >
      {initial}
    </span>
  )
}
