import ThemeToggle from './ThemeToggle'

/** Quiet bottom of every page; the place for the theme switch */
export default function AppFooter() {
  return (
    <footer className="mt-auto border-t border-border">
      <div className="mx-auto flex max-w-6xl items-center justify-center px-4 py-4 md:justify-end md:px-6">
        <ThemeToggle />
      </div>
    </footer>
  )
}
