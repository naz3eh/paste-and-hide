import { AUTHOR_URL, REPO_URL } from "@/config"

export function SiteFooter() {
  return (
    <footer className="border-t border-border px-4 py-6 text-center text-xs leading-6 text-muted-foreground">
      <p className="mx-auto max-w-4xl">
        Runs on your device. Nothing is uploaded, stored or tracked. Blur and pixelate hide text from a reader but are not a guarantee against software that tries to undo them: use Solid bar for anything that matters. Automatic detection misses things. Check before you share.
      </p>
      <p className="mt-2 flex items-center justify-center gap-3">
        <a className="text-foreground underline-offset-4 hover:underline" href={REPO_URL}>GitHub</a>
        <a className="text-foreground underline-offset-4 hover:underline" href={AUTHOR_URL}>@naz3eh</a>
        <span>Apache-2.0</span>
      </p>
    </footer>
  )
}
