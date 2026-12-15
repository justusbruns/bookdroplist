import { agentInstructions } from '@/lib/agent'
import { getLocale } from '@/lib/locale'
import { SITE_URL } from '@/lib/brand'

// The instructions for an AI agent, as plain Markdown an agent can read:
// /agent.md (in the visitor's language), or ?lang=en|nl
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const lang = params.get('lang')
  const locale = lang === 'en' || lang === 'nl' ? lang : await getLocale()
  return new Response(agentInstructions(locale, SITE_URL), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      Vary: 'Cookie, Accept-Language',
    },
  })
}
