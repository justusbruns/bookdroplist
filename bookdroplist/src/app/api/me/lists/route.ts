import { NextResponse } from 'next/server'
import { authed, handle } from '@/lib/api'
import { getMyLists } from '@/lib/lists'

// The lists I can put a book on: my own and those I keep with others
export const GET = handle(async () => {
  const { client, session } = await authed()
  const lists = await getMyLists(client, session.userId)
  return NextResponse.json({
    lists: lists.map((l) => ({ slug: l.slug, title: l.title, bookCount: l.bookCount })),
  })
})
