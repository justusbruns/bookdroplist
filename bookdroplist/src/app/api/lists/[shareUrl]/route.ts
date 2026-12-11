import { NextRequest, NextResponse } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase'
import { getSession } from '@/lib/session'
import type { Book } from '@/types'
import { Tables } from '@/types/supabase'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string }> }
) {
  try {
    const db = await createSupabaseServerClient()
    if (!db) {
      return NextResponse.json({ error: 'Service not configured' }, { status: 500 })
    }

    const { shareUrl } = await params
    const session = await getSession()

    // Get the list
    const { data: list, error: listError } = await db
      .from('lists')
      .select('*')
      .eq('share_url', shareUrl)
      .single<Tables<"lists">>()

    if (listError || !list) {
      return NextResponse.json({ error: 'List not found' }, { status: 404 })
    }

    // Get books for this list
    if (!db) {
      return NextResponse.json({ error: 'Service not properly configured' }, { status: 500 })
    }

    const { data: listBookLinks, error: listBooksError } = await db
      .from('list_books')
      .select('book_id, position')
      .eq('list_id', list.id)
      .order('position')
      .returns<Tables<"list_books">[]>()

    if (listBooksError) {
      console.error('Error fetching list_books:', listBooksError)
      return NextResponse.json({ error: 'Failed to fetch book links' }, { status: 500 })
    }

    const bookIds = listBookLinks.map(link => link.book_id)
    let books: Book[] = []

    if (bookIds.length > 0) {
      // Get book details for the collected IDs, also
      const { data: bookDetails, error: booksError } = await db!
        .from('books')
        .select('*')
        .in('id', bookIds)

      if (booksError) {
        console.error('Error fetching book details:', booksError)
        return NextResponse.json({ error: 'Failed to fetch books' }, { status: 500 })
      }

      // Create a map for quick lookups
      const bookMap = new Map((bookDetails as Book[]).map(book => [book.id, book]))

      // Reconstruct the books array in the correct order
      books = listBookLinks
        .map(link => bookMap.get(link.book_id))
        .filter(Boolean) as Book[] // Filter out any potential misses
    }

    // Check if current user is the owner
    const isOwner = session?.userId === list.user_id

    // For mini libraries, any authenticated user can edit (community managed)
    const canEdit = isOwner || (list.purpose === 'minilibrary' && !!session)

    // Exact location is shown only for mini libraries (a public book box).
    // RLS on list_exact_locations enforces the same rule.
    const isMiniLibrary = list.purpose === 'minilibrary'
    let exactLocation: { latitude: number; longitude: number } | null = null
    if (isMiniLibrary) {
      const { data: loc } = await db
        .from('list_exact_locations')
        .select('latitude, longitude')
        .eq('list_id', list.id)
        .maybeSingle()
      exactLocation = loc as { latitude: number; longitude: number } | null
    }

    return NextResponse.json({
      ...list,
      books,
      isOwner,
      canEdit,
      isManager: isOwner, // Only the owner is the manager who can change name/location
      // Show exact coordinates only for mini libraries
      exact_latitude: exactLocation?.latitude ?? undefined,
      exact_longitude: exactLocation?.longitude ?? undefined
    })

  } catch (error) {
    console.error('Error fetching list:', error)
    return NextResponse.json(
      { error: 'Failed to fetch list' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string }> }
) {
  try {
    const db = await createSupabaseServerClient()
    if (!db) {
      return NextResponse.json({ error: 'Service not configured' }, { status: 500 })
    }

    const { shareUrl } = await params
    const { name, purpose, description } = await request.json()
    const session = await getSession()

    if (!session) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 })
    }

    // First, verify the list exists and check permissions
    const { data: existingList, error: findError } = await (db)
      .from('lists')
      .select('id, user_id, purpose')
      .eq('share_url', shareUrl)
      .single<Tables<"lists">>()

    console.log('Finding list:', { shareUrl, existingList, findError })

    if (findError || !existingList) {
      console.error('List not found:', findError)
      return NextResponse.json({ error: 'List not found' }, { status: 404 })
    }

    // Only the owner (the "manager" of a mini library) changes name, purpose
    // and description. Others may edit a mini library's books, not the list.
    if (existingList.user_id !== session.userId) {
      return NextResponse.json({ error: 'Only the owner can change this list' }, { status: 403 })
    }

    // Now update the list using the ID (more reliable than shareUrl)
    console.log('Attempting update:', { listId: existingList.id, newName: name, newPurpose: purpose })

    // Prepare update object - only include fields that are provided
    const updateData: { name?: string; purpose?: string; description?: string } = {}
    if (name !== undefined) updateData.name = name
    if (purpose !== undefined) updateData.purpose = purpose
    if (description !== undefined) updateData.description = description

    const { data, error } = await (db as any)
      .from('lists')
      .update(updateData)
      .eq('id', existingList.id)
      .select()

    console.log('Update result:', { data, error })

    if (error) {
      console.error('Error updating list:', error)
      return NextResponse.json({ error: 'Failed to update list' }, { status: 500 })
    }

    // No rows back means RLS refused the update
    if (!data || data.length === 0) {
      console.error('Update returned no rows - refused by RLS')
      return NextResponse.json({ error: 'Update failed due to permissions' }, { status: 403 })
    }

    return NextResponse.json(data[0])

  } catch (error) {
    console.error('Error updating list:', error)
    return NextResponse.json(
      { error: 'Failed to update list' },
      { status: 500 }
    )
  }
}