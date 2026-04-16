// apps/web/src/app/api/upload/route.ts
import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

const BUCKETS = {
  avatar: 'avatars',
  place: 'place-photos',
  post: 'post-media',
  group: 'group-assets',
  trip: 'trip-covers',
} as const

const UploadSchema = z.object({
  bucket: z.enum(['avatar', 'place', 'post', 'group', 'trip']),
  filename: z.string(),
  contentType: z.string(),
})

// POST /api/upload — presigned URL olish
export async function POST(req: NextRequest) {
  try {
    const supabase = createClient()
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const body = UploadSchema.parse(await req.json())
    const ext = body.filename.split('.').pop()
    const path = `${session.user.id}/${Date.now()}.${ext}`
    const bucketName = BUCKETS[body.bucket]

    const { data, error } = await supabase.storage
      .from(bucketName)
      .createSignedUploadUrl(path)

    if (error) throw error

    const publicUrl = supabase.storage
      .from(bucketName)
      .getPublicUrl(path).data.publicUrl

    return NextResponse.json({
      data: {
        signedUrl: data.signedUrl,
        token: data.token,
        path,
        publicUrl,
      }
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 })
  }
}
