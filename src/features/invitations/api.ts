/**
 * Invitations (Supabase RPCs).
 *
 * The secret (link token or code) is generated in the database and returned exactly
 * once by create_invitation; only its SHA-256 hash is stored. It can't be read back
 * later, so the UI shows it right after creation and asks the owner to share it then.
 */
import { AppError, toAppError } from '@/lib/errors'
import { getSupabase } from '@/lib/supabase'
import { env } from '@/lib/env'

export type InvitationKind = 'link' | 'code' | 'email'

export interface CreatedInvitation {
  id: string
  kind: InvitationKind
  secret: string
  expiresAt: string
  email: string | null
}

export interface TripInvitation {
  id: string
  kind: InvitationKind
  invitedEmail: string | null
  expiresAt: string
  createdAt: string
}

export type PreviewStatus = 'ok' | 'already_member' | 'invalid' | 'archived' | 'rate_limited'

export interface InvitationPreview {
  status: PreviewStatus
  tripId: string | null
  tripName: string | null
  destination: string | null
  startDate: string | null
  endDate: string | null
  inviterName: string | null
  memberCount: number | null
}

export type AcceptStatus = PreviewStatus

export interface AcceptResult {
  status: AcceptStatus
  tripId: string | null
}

export interface PendingInvitation {
  id: string
  tripId: string
  tripName: string
  destination: string | null
  startDate: string
  endDate: string
  inviterName: string
  expiresAt: string
}

const STATUSES: readonly PreviewStatus[] = ['ok', 'already_member', 'invalid', 'archived', 'rate_limited']

function toStatus(value: string | null | undefined): PreviewStatus {
  if (value && (STATUSES as readonly string[]).includes(value)) return value as PreviewStatus
  throw new AppError('unknown', 'Something went wrong. Please try again.')
}

/** Codes are shown as "ABCD-EFGH" for readability; the server ignores the dash. */
export function formatInvitationCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

/**
 * The URL people open to join with a link (or email) invitation. Uses VITE_APP_URL when set,
 * so links shared from a preview deployment still point at the real app.
 */
export function invitationUrl(secret: string, origin: string = env.appUrl): string {
  return `${origin.replace(/\/+$/, '')}/join/${encodeURIComponent(secret)}`
}

export async function createInvitation(
  tripId: string,
  kind: InvitationKind,
  email: string | null = null,
): Promise<CreatedInvitation> {
  const { data, error } = await getSupabase().rpc('create_invitation', {
    p_trip_id: tripId,
    p_kind: kind,
    ...(email ? { p_email: email } : {}),
  })
  if (error) throw toAppError(error)
  const row = data[0]
  if (!row) throw new AppError('unknown', 'The invitation could not be created. Please try again.')
  return { id: row.invitation_id, kind, secret: row.secret, expiresAt: row.expires_at, email }
}

/** Open invitations of a trip (owner only; RLS returns nothing to other members). */
export async function fetchTripInvitations(tripId: string): Promise<TripInvitation[]> {
  const { data, error } = await getSupabase()
    .from('trip_invitations')
    .select('id, kind, invited_email, expires_at, created_at')
    .eq('trip_id', tripId)
    .is('revoked_at', null)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
  if (error) throw toAppError(error)
  return data.map((r) => ({
    id: r.id,
    kind: r.kind as InvitationKind,
    invitedEmail: r.invited_email,
    expiresAt: r.expires_at,
    createdAt: r.created_at,
  }))
}

export async function revokeInvitation(invitationId: string): Promise<void> {
  const { error } = await getSupabase().rpc('revoke_invitation', { p_invitation_id: invitationId })
  if (error) throw toAppError(error)
}

export async function previewInvitation(secret: string): Promise<InvitationPreview> {
  const { data, error } = await getSupabase().rpc('get_invitation_preview', { p_secret: secret })
  if (error) throw toAppError(error)
  const row = data[0]
  return {
    status: toStatus(row?.status),
    tripId: row?.trip_id ?? null,
    tripName: row?.trip_name ?? null,
    destination: row?.destination ?? null,
    startDate: row?.start_date ?? null,
    endDate: row?.end_date ?? null,
    inviterName: row?.inviter_name ?? null,
    memberCount: row?.member_count ?? null,
  }
}

export async function acceptInvitation(secret: string): Promise<AcceptResult> {
  const { data, error } = await getSupabase().rpc('accept_invitation', { p_secret: secret })
  if (error) throw toAppError(error)
  const row = data[0]
  return { status: toStatus(row?.status), tripId: row?.trip_id ?? null }
}

/** Email invitations addressed to the signed-in user's email. */
export async function fetchMyInvitations(): Promise<PendingInvitation[]> {
  const { data, error } = await getSupabase().rpc('list_my_invitations')
  if (error) throw toAppError(error)
  return data.map((r) => ({
    id: r.invitation_id,
    tripId: r.trip_id,
    tripName: r.trip_name,
    destination: r.destination,
    startDate: r.start_date,
    endDate: r.end_date,
    inviterName: r.inviter_name,
    expiresAt: r.expires_at,
  }))
}

/** Accepts an email invitation from the dashboard. Returns the trip id. */
export async function acceptEmailInvitation(invitationId: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('accept_email_invitation', { p_invitation_id: invitationId })
  if (error) throw toAppError(error)
  return data
}

/** User-facing text for a join status that isn't "ok". */
export const JOIN_STATUS_MESSAGE: Record<Exclude<PreviewStatus, 'ok'>, string> = {
  already_member: "You're already a member of this trip.",
  invalid: 'This invitation is invalid, has expired or was revoked. Ask the trip owner for a new one.',
  archived: 'This trip has been archived, so nobody can join it right now.',
  rate_limited: 'Too many incorrect attempts. Please wait 15 minutes and try again.',
}
