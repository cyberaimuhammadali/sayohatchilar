// apps/web/src/app/api/feed/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// GET /api/feed?cursor=...&type=following|explore
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()

    const type = req.nextUrl.searchParams.get('type') ?? 'explore'
    const cursor = req.nextUrl.searchParams.get('cursor')
    const limit = 20

    if (type === 'following' && session) {
      // Kuzatiluvchilar postlari
      const { data, error } = await supabase
        .from('feed_posts')
        .select('*')
        .in('user_id',
          supabase
            .from('follows')
            .select('following_id')
            .eq('follower_id', session.user.id)
        )
        .is('is_story', false)
        .is('expires_at', null)
        .order('created_at', { ascending: false })
        .limit(limit)

      if (error) throw error
      return NextResponse.json({ data, meta: { type: 'following' } })
    }

    // Explore feed — algoritmik tavsiyalar
    let query = supabase
      .from('feed_posts')
      .select('*')
      .is('is_story', false)
      .is('expires_at', null)
      .order('like_count', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit)

    if (cursor) {
      query = query.lt('created_at', cursor)
    }

    const { data, error } = await query
    if (error) throw error

    const nextCursor = data && data.length === limit
      ? data[data.length - 1].created_at
      : null

    return NextResponse.json({
      data,
      meta: { type: 'explore', cursor: nextCursor, hasMore: !!nextCursor }
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
