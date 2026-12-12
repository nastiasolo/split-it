import { z } from '@/lib/zod'

/** Mirrors the database check: 1–50 characters after trimming. */
export const displayNameSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, 'Enter a display name.')
    .max(50, 'Use at most 50 characters.'),
})
export type DisplayNameForm = z.infer<typeof displayNameSchema>
