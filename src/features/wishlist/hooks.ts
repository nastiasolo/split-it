import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createIdea, deleteIdea, fetchIdeas, setIdeaDone, updateIdea, type IdeaInput } from './api'

/** Separate from the trip query: a wishlist problem or change never touches the money screens. */
export const ideaKeys = {
  list: (tripId: string) => ['ideas', tripId] as const,
}

export function useIdeas(tripId: string) {
  return useQuery({ queryKey: ideaKeys.list(tripId), queryFn: () => fetchIdeas(tripId) })
}

function useRefreshIdeas(tripId: string) {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ideaKeys.list(tripId) })
}

export function useCreateIdea(tripId: string) {
  const refresh = useRefreshIdeas(tripId)
  return useMutation({ mutationFn: (input: IdeaInput) => createIdea(tripId, input), onSuccess: refresh })
}

export function useUpdateIdea(tripId: string, ideaId: string) {
  const refresh = useRefreshIdeas(tripId)
  return useMutation({ mutationFn: (input: IdeaInput) => updateIdea(ideaId, input), onSuccess: refresh })
}

export function useSetIdeaDone(tripId: string, ideaId: string) {
  const refresh = useRefreshIdeas(tripId)
  return useMutation({ mutationFn: (done: boolean) => setIdeaDone(ideaId, done), onSuccess: refresh })
}

export function useDeleteIdea(tripId: string, ideaId: string) {
  const refresh = useRefreshIdeas(tripId)
  return useMutation({ mutationFn: () => deleteIdea(ideaId), onSuccess: refresh })
}
