import { useQuery } from '@tanstack/react-query'
import { getUsage } from '../features/ai/ai-api'
import { useAuth } from './use-auth'

export const aiUsageKey = ['ai-usage'] as const

export function useAiUsage() {
  const { session } = useAuth()
  return useQuery({ queryKey: aiUsageKey, enabled: !!session,
    queryFn: ({ signal }) => getUsage(signal), refetchInterval: 30_000 })
}
