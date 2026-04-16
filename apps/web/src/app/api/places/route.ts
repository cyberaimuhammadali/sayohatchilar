// apps/web/src/app/api/places/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const PlacesQuerySchema = z.object({
  lat: z.coerce.number().optional(),
  lng: z.coerce.number().optional(),
  radius: z.coerce.number().default(50),
  category: z.string().optional(),
  region: z.string().optional(),
  q: z.string().optional(),
  limit: z.coerce.number().max(50).default(20),
  cursor: z.string().optional(),
})

// GET /api/places
export async function GET(req: NextRequest) {
  try {
    const supabase = createClient()
    const params = PlacesQuerySchema.parse(
      Object.fromEntries(req.nextUrl.searchParams)
    )

    // Geo qidiruv (PostGIS nearby_places funksiyasi)
    if (params.lat && params.lng) {
      const { data, error } = await supabase.rpc('nearby_places', {
        lat: params.lat,
        lng: params.lng,
        radius_km: params.radius,
        cat: params.category ?? null,
      })
      if (error) throw error
      return NextResponse.json({ data, meta: { total: data?.length ?? 0 } })
    }

    // Oddiy filtr qidiruv
    let query = supabase
      .from('places')
      .select('*, place_photos(url, is_cover)', { count: 'estimated' })
      .eq('is_active', true)
      .order('visit_count', { ascending: false })
      .limit(params.limit)

    if (params.category) query = query.eq('category', params.category)
    if (params.region) query = query.ilike('region', `%${params.region}%`)
    if (params.q) query = query.ilike('name', `%${params.q}%`)
    if (params.cursor) query = query.gt('id', params.cursor)

    const { data, error, count } = await query
    if (error) throw error

    const nextCursor = data && data.length === params.limit ? data[data.length - 1].id : null

    return NextResponse.json({
      data,
      meta: { total: count, cursor: nextCursor, hasMore: !!nextCursor }
    })
  } catch (err: any) {
    return NextResponse.json(
      { data: null, error: { code: 'PLACES_FETCH_ERROR', message: err.message } },
      { status: 400 }
    )
  }
}

// POST /api/places
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Login required' } }, { status: 401 })

    const body = await req.json()

    const CreatePlaceSchema = z.object({
      name: z.string().min(2).max(100),
      description: z.string().max(2000).optional(),
      category: z.enum(['tog','daryo','kol','shahar_korinishi','arxitektura','bozor','restoran','mehmonxona','dam_olish']),
      lat: z.number(),
      lng: z.number(),
      address: z.string().optional(),
      region: z.string().optional(),
    })

    const validated = CreatePlaceSchema.parse(body)

    const { data, error } = await supabase
      .from('places')
      .insert({
        name: validated.name,
        description: validated.description,
        category: validated.category,
        location: `SRID=4326;POINT(${validated.lng} ${validated.lat})`,
        address: validated.address,
        region: validated.region,
        created_by: session.user.id,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ data }, { status: 201 })
  } catch (err: any) {
    return NextResponse.json(
      { data: null, error: { code: 'PLACE_CREATE_ERROR', message: err.message } },
      { status: 400 }
    )
  }
}
