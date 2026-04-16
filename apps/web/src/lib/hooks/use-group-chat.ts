'use client'
// apps/web/src/lib/hooks/use-group-chat.ts
// Supabase Realtime orqali real-vaqt guruh chat

import { createClient } from '@/lib/supabase/client'
import { useEffect, useRef, useState } from 'react'

interface ChatMessage {
  id: string
  group_id: string
  user_id: string
  body: string | null
  media_url: string | null
  created_at: string
  profiles: { username: string; avatar_url: string | null }
}

export function useGroupChat(groupId: string) {
  const supabase = createClient()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [loading, setLoading] = useState(true)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  // Avvalgi xabarlarni yuklash
  useEffect(() => {
    if (!groupId) return

    supabase
      .from('chat_messages')
      .select('*, profiles(username, avatar_url)')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true })
      .limit(50)
      .then(({ data }) => {
        setMessages((data as ChatMessage[]) ?? [])
        setLoading(false)
      })

    // Real-vaqt kanalga ulanish
    channelRef.current = supabase
      .channel(`group-chat:${groupId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `group_id=eq.${groupId}`,
        },
        async (payload) => {
          // Yangi xabar keldi — profil ma'lumotini yuklash
          const { data: msg } = await supabase
            .from('chat_messages')
            .select('*, profiles(username, avatar_url)')
            .eq('id', payload.new.id)
            .single()

          if (msg) setMessages(prev => [...prev, msg as ChatMessage])
        }
      )
      .subscribe()

    return () => {
      channelRef.current?.unsubscribe()
    }
  }, [groupId])

  const sendMessage = async (body: string, mediaUrl?: string) => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) throw new Error('Login required')

    const { error } = await supabase.from('chat_messages').insert({
      group_id: groupId,
      user_id: session.user.id,
      body: body.trim(),
      media_url: mediaUrl ?? null,
    })

    if (error) throw error
  }

  return { messages, loading, sendMessage }
}
