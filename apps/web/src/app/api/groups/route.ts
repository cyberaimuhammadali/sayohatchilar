// apps/web/src/app/api/groups/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

// GET /api/groups
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient()
    const q = req.nextUrl.searchParams.get('q')
    const region = req.nextUrl.searchParams.get('region')
    const limit = Number(req.nextUrl.searchParams.get('limit') ?? 20)

    let query = supabase
      .from('groups')
      .select('*, owner:profiles(username,avatar_url)')
      .order('member_count', { ascending: false })
      .limit(limit)

    if (q) query = query.ilike('name', `%${q}%`)
    if (region) query = query.eq('region', region)

    const { data, error } = await query
    if (error) throw error
    return NextResponse.json({ data })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

// POST /api/groups — yangi guruh yaratish
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const Schema = z.object({
      name: z.string().min(3).max(80),
      slug: z.string().regex(/^[a-z0-9-]+$/).min(3).max(50),
      description: z.string().max(1000).optional(),
      is_private: z.boolean().default(false),
      region: z.string().optional(),
    })

    const body = Schema.parse(await req.json())

    // Guruh yaratish
    const { data: group, error: gErr } = await supabase
      .from('groups')
      .insert({ ...body, owner_id: session.user.id })
      .select()
      .single()

    if (gErr) throw gErr

    // Owner ni admin sifatida qo'shish
    await supabase.from('group_members').insert({
      group_id: group.id,
      user_id: session.user.id,
      role: 'admin',
      status: 'approved',
    })

    return NextResponse.json({ data: group }, { status: 201 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}
