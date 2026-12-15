import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { SITE_URL } from '@/lib/brand'

// The command line tool, with this site's address filled in: a copy works
// against the site it was downloaded from, whatever its domain
export async function GET() {
  const source = await readFile(join(process.cwd(), 'cli', 'rangeur.mjs'), 'utf8')
  return new Response(source.replace("'__RANGEUR_SITE__'", JSON.stringify(SITE_URL).replace(/"/g, "'")), {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  })
}
