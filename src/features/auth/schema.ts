import { z } from '@/lib/zod'

export const emailSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Please enter a valid email address.')),
})
export type EmailForm = z.infer<typeof emailSchema>

export const codeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from the email.'),
})
export type CodeForm = z.infer<typeof codeSchema>
