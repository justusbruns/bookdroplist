import Image from 'next/image'
import { cn } from '@/lib/cn'

/** The logo, with a light version of the dark part in dark mode */
export default function Logo({ size, className, priority }: { size: number; className?: string; priority?: boolean }) {
  const h = Math.round((size * 262.8) / 285)
  return (
    <>
      <Image src="/logo.svg" alt="" width={size} height={h} priority={priority} className={cn('dark:hidden', className)} />
      <Image src="/logo-dark.svg" alt="" width={size} height={h} priority={priority} className={cn('hidden dark:block', className)} />
    </>
  )
}
