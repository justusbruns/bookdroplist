import { ImageResponse } from 'next/og'
import { createSupabaseServerClient } from '@/lib/supabase'
import { getList } from '@/lib/lists'
import { STATUS_LABEL } from '@/lib/status'

export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'
export const alt = 'Boekenlijst op Leesplank'

const PALETTE = ['#155dfb', '#0f766e', '#b45309', '#7c3aed', '#be123c', '#334155']

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = await createSupabaseServerClient()
  const list = db ? await getList(db, slug, null) : null
  const books = (list?.entries ?? []).slice(0, 6)

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#f8fafc', padding: 64, fontFamily: 'Georgia, serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, color: '#155dfb', fontSize: 32, fontWeight: 700, fontFamily: 'sans-serif' }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: '#155dfb' }} />
          Leesplank
        </div>
        <div style={{ display: 'flex', marginTop: 28, fontSize: 64, fontWeight: 700, color: '#111827', lineHeight: 1.1, maxWidth: 1050 }}>
          {list?.title ?? 'Boekenlijst'}
        </div>
        <div style={{ display: 'flex', marginTop: 14, fontSize: 30, color: '#64748b', fontFamily: 'sans-serif' }}>
          {list
            ? `${list.entries.length} boeken · ${STATUS_LABEL[list.defaultStatus]}${list.locationName ? ` · ${list.locationName}` : ''}`
            : ''}
        </div>
        <div style={{ display: 'flex', gap: 22, marginTop: 'auto', alignItems: 'flex-end' }}>
          {books.map((b, i) =>
            b.coverUrl ? (
              // eslint-disable-next-line jsx-a11y/alt-text
              <img key={b.id} src={b.coverUrl.replace('-M.jpg', '-L.jpg')} width={150} height={225} style={{ objectFit: 'cover', borderRadius: 4, boxShadow: '0 10px 30px rgba(0,0,0,.25)' }} />
            ) : (
              <div key={b.id} style={{ width: 150, height: 225, borderRadius: 4, background: PALETTE[i % PALETTE.length], color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 14, fontSize: 20, textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,.25)' }}>
                {b.title.slice(0, 50)}
              </div>
            ),
          )}
        </div>
      </div>
    ),
    size,
  )
}
