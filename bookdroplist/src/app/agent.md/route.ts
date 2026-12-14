import { agentInstructions } from '@/lib/agent'
import { getLocale } from '@/lib/locale'
import { siteOrigin } from '@/lib/site'

// The instructions for an AI agent, as plain Markdown an agent can read:
// /agent.md (in the visitor's language), or ?lang=en|nl
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const lang = params.get('lang')
  const locale = lang === 'en' || lang === 'nl' ? lang : await getLocale()
  const site = process.env.NEXT_PUBLIC_SITE_URL || (await siteOrigin())
  return new Response(agentInstructions(locale, site), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      Vary: 'Cookie, Accept-Language',
    },
  })
}
