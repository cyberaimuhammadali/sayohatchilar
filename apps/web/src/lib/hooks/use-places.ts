'use client'
// apps/web/src/lib/hooks/use-places.ts
import { useQuery, useMutation, useQueryClient, useInfiniteQuery } from '@tanstack/react-query'
type PlaceCategory = 'tog' | 'daryo' | 'kol' | 'shahar_korinishi' | 'arxitektura' | 'bozor' | 'restoran' | 'mehmonxona' | 'dam_olish'
interface Place { id: string; name: string; [key: string]: unknown }

interface PlacesFilter {
  lat?: number
  lng?: number
  radius?: number
  category?: PlaceCategory
  region?: string
  q?: string
  limit?: number
}

async function fetchPlaces(filters: PlacesFilter & { cursor?: string }) {
  const params = new URLSearchParams()
  Object.entries(filters).forEach(([k, v]) => v != null && params.set(k, String(v)))
  const res = await fetch(`/api/places?${params}`)
  if (!res.ok) throw new Error('Joylarni yuklashda xato')
  return res.json()
}

// Joylar ro'yxati (infinite scroll)
export function usePlaces(filters: PlacesFilter = {}) {
  return useInfiniteQuery({
    queryKey: ['places', filters],
    queryFn: ({ pageParam }) => fetchPlaces({ ...filters, cursor: pageParam as string }),
    initialPageParam: undefined,
    getNextPageParam: (last) => last.meta?.cursor ?? undefined,
  })
}

// Bitta joy
export function usePlace(id: string) {
  return useQuery({
    queryKey: ['place', id],
    queryFn: async () => {
      const res = await fetch(`/api/places/${id}`)
      if (!res.ok) throw new Error('Joy topilmadi')
      return res.json()
    },
    enabled: !!id,
  })
}

// Yangi joy qo'shish
export function useCreatePlace() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: Partial<Place> & { lat: number; lng: number }) => {
      const res = await fetch('/api/places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) {
        const err = await res.json()
        throw new Error(err.error?.message ?? 'Xato yuz berdi')
      }
      return res.json()
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['places'] })
    },
  })
}
