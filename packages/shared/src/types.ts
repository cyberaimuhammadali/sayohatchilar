// packages/shared/src/types.ts
// Bu faylni `pnpm db:types` bilan auto-generatsiya qilish mumkin

export type PlaceCategory =
  | 'tog' | 'daryo' | 'kol' | 'shahar_korinishi'
  | 'arxitektura' | 'bozor' | 'restoran' | 'mehmonxona' | 'dam_olish'

export type TripStatus = 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled'
export type TripDifficulty = 'oson' | 'orta' | 'qiyin' | 'ekstremal'
export type MemberRole = 'admin' | 'moderator' | 'member'
export type MemberStatus = 'pending' | 'approved' | 'rejected' | 'banned'
export type EnrollmentStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface Profile {
  id: string
  username: string
  full_name: string | null
  avatar_url: string | null
  bio: string | null
  is_verified: boolean
  is_private: boolean
  created_at: string
}

export interface Place {
  id: string
  name: string
  slug: string | null
  description: string | null
  category: PlaceCategory
  location: { lat: number; lng: number }
  address: string | null
  region: string | null
  avg_rating: number
  review_count: number
  visit_count: number
  is_verified: boolean
  created_by: string | null
  created_at: string
}

export interface Post {
  id: string
  user_id: string
  place_id: string | null
  caption: string | null
  media_urls: string[]
  hashtags: string[]
  like_count: number
  comment_count: number
  save_count: number
  is_story: boolean
  created_at: string
  // joined
  username?: string
  full_name?: string
  avatar_url?: string
  place_name?: string
  place_category?: PlaceCategory
}

export interface Group {
  id: string
  name: string
  slug: string
  logo_url: string | null
  cover_url: string | null
  description: string | null
  is_private: boolean
  region: string | null
  member_count: number
  trip_count: number
  owner_id: string
  created_at: string
}

export interface Trip {
  id: string
  group_id: string
  title: string
  description: string | null
  cover_url: string | null
  start_date: string
  end_date: string
  max_members: number
  enrolled_count: number
  price: number
  difficulty: TripDifficulty
  route_geojson: GeoJSON | null
  meeting_point: string | null
  status: TripStatus
  created_at: string
}

export interface ApiResponse<T> {
  data: T | null
  meta?: {
    total?: number
    page?: number
    limit?: number
    cursor?: string
  }
  error?: {
    code: string
    message: string
  }
}

export type GeoJSON = {
  type: 'LineString' | 'Point' | 'Polygon'
  coordinates: number[][]
}

// Pagination
export interface CursorPage<T> {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
}
