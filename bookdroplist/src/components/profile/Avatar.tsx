import { cn } from '@/lib/cn'

/** A round photo when set, else a round initial: from the name when set, else the email */
export default function Avatar({ name, email, src, className }: { name?: string | null; email: string; src?: string | null; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" aria-hidden className={cn('shrink-0 rounded-full bg-muted object-cover', className)} />
  }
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
