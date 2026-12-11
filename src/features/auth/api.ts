import { getSupabase } from '@/lib/supabase'

/** Sends an email with a 6-digit code (and a login link). Creates the account if it's new. */
export async function sendLoginCode(email: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOtp({ email, options: { shouldCreateUser: true } })
  if (error) throw error
}

export async function verifyLoginCode(email: string, code: string): Promise<void> {
  const { error } = await getSupabase().auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) throw error
}

/** For the link in the email: /auth/confirm?token_hash=…&type=email */
export async function verifyLoginLink(tokenHash: string): Promise<void> {
  const { error } = await getSupabase().auth.verifyOtp({ token_hash: tokenHash, type: 'email' })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const { error } = await getSupabase().auth.signOut()
  if (error) throw error
}
