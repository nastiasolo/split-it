import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchProfile, updateDisplayName } from './api'

export const profileKeys = { detail: (userId: string) => ['profile', userId] as const }

export function useProfile(userId: string) {
  return useQuery({ queryKey: profileKeys.detail(userId), queryFn: () => fetchProfile(userId) })
}

export function useUpdateDisplayName(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (displayName: string) => updateDisplayName(userId, displayName),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.detail(userId) }),
  })
}
