// apps/web/src/app/api/trips/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// GET /api/trips?status=published&limit=20
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient()
    const status = req.nextUrl.searchParams.get('status') ?? 'published'
    const groupId = req.nextUrl.searchParams.get('group_id')
    const limit = Number(req.nextUrl.searchParams.get('limit') ?? 20)

    let query = supabase
      .from('trips')
      .select(`
        *,
        group:groups(id, name, slug, logo_url),
        creator:profiles(username, avatar_url)
      `)
      .eq('status', status)
      .gte('start_date', new Date().toISOString().split('T')[0])
      .order('start_date', { ascending: true })
      .limit(limit)

    if (groupId) query = query.eq('group_id', groupId)

    const { data, error } = await query
    if (error) throw error
    return NextResponse.json({ data })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// POST /api/trips/:id/enroll — tripga yozilish
// apps/web/src/app/api/trips/[id]/enroll/route.ts ishlatiladi
