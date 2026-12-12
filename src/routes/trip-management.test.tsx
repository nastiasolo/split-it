import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as invitations from '@/features/invitations/api'
import * as trips from '@/features/trips/api'
import { AppError } from '@/lib/errors'
import { renderApp } from '@/test/render'
import { env } from '@/lib/env'

vi.mock('@/features/profile/api', () => ({
  fetchProfile: vi.fn(async (id: string) => ({ id, displayName: 'Anna Larsen' })),
  updateDisplayName: vi.fn(),
}))

vi.mock('@/features/trips/api', async () => {
  const { fixtureTripDetails, fixtureTrips } = await import('@/test/fixtures')
  return {
    fetchTrips: vi.fn(async () => fixtureTrips()),
    fetchTripDetails: vi.fn(async (tripId: string) => fixtureTripDetails(tripId)),
    createTrip: vi.fn(),
    updateTrip: vi.fn(),
    setTripStatus: vi.fn(),
    removeMember: vi.fn(),
    leaveTrip: vi.fn(),
  }
})

vi.mock('@/features/invitations/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/invitations/api')>()),
  createInvitation: vi.fn(),
  fetchTripInvitations: vi.fn(async () => []),
  revokeInvitation: vi.fn(),
  previewInvitation: vi.fn(),
  acceptInvitation: vi.fn(),
  fetchMyInvitations: vi.fn(async () => []),
  acceptEmailInvitation: vi.fn(),
}))

const TOKEN = 'q7Zk3xV9_wL2-pR8mN4bT6yH1cJ5dF0gS3aE7uI9oKx'
const ITALY_PREVIEW: invitations.InvitationPreview = {
  status: 'ok',
  tripId: 't-italy',
  tripName: 'Italy Summer Trip',
  destination: 'Rome',
  startDate: '2027-06-01',
  endDate: '2027-06-10',
  inviterName: 'Maria Costa',
  memberCount: 3,
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('creating a trip', () => {
  it('validates the dates, then creates the trip and opens its members page', async () => {
    vi.mocked(trips.createTrip).mockResolvedValue('t-thailand')
    const { router } = renderApp('/trips/new')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Trip name'), '  Lisbon  ')
    await user.clear(screen.getByLabelText('Start date'))
    await user.type(screen.getByLabelText('Start date'), '2027-03-10')
    await user.clear(screen.getByLabelText('End date'))
    await user.type(screen.getByLabelText('End date'), '2027-03-01')
    await user.selectOptions(screen.getByLabelText('Base currency'), 'DKK')
    await user.click(screen.getByRole('button', { name: 'Create trip' }))
    expect(await screen.findByText('The end date must be on or after the start date.')).toBeInTheDocument()
    expect(trips.createTrip).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('End date'))
    await user.type(screen.getByLabelText('End date'), '2027-03-14')
    await user.click(screen.getByRole('button', { name: 'Create trip' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-thailand/members'))
    expect(trips.createTrip).toHaveBeenCalledWith({
      name: 'Lisbon',
      destination: null,
      startDate: '2027-03-10',
      endDate: '2027-03-14',
      baseCurrency: 'DKK',
    })
  })

  it('shows a server error and keeps the input', async () => {
    vi.mocked(trips.createTrip).mockRejectedValue(new AppError('network', 'You appear to be offline.'))
    renderApp('/trips/new')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Trip name'), 'Lisbon')
    await user.click(screen.getByRole('button', { name: 'Create trip' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You appear to be offline.')
    expect(screen.getByLabelText('Trip name')).toHaveValue('Lisbon')
  })
})

describe('trip settings', () => {
  it('owner: base currency is locked once there are expenses; archiving asks for confirmation', async () => {
    vi.mocked(trips.setTripStatus).mockResolvedValue()
    renderApp('/trips/t-thailand/settings')
    const user = userEvent.setup()

    expect(await screen.findByLabelText('Base currency')).toBeDisabled()
    expect(screen.getByText('Locked because this trip already has expenses.')).toBeInTheDocument()
    expect(screen.getByLabelText('Trip name')).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled() // nothing changed yet

    await user.click(screen.getByRole('button', { name: 'Archive trip' }))
    const dialog = await screen.findByRole('dialog', { name: 'Archive Thailand Winter?' })
    await user.click(within(dialog).getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(trips.setTripStatus).toHaveBeenCalledWith('t-thailand', 'archived'))
  })

  it('owner: saves edited details', async () => {
    vi.mocked(trips.updateTrip).mockResolvedValue()
    renderApp('/trips/t-thailand/settings')
    const user = userEvent.setup()
    const name = await screen.findByLabelText('Trip name')
    await user.clear(name)
    await user.type(name, 'Thailand 2026')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(trips.updateTrip).toHaveBeenCalledWith('t-thailand', expect.objectContaining({ name: 'Thailand 2026', baseCurrency: 'DKK' })),
    )
  })

  it('member: details are read-only; leaving shows why it failed', async () => {
    vi.mocked(trips.leaveTrip).mockRejectedValue(
      new AppError('validation', "This person is part of expenses in this trip, so they can't be removed."),
    )
    renderApp('/trips/t-italy/settings')
    const user = userEvent.setup()

    expect(await screen.findByLabelText('Trip name')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Archive trip' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Leave trip' }))
    const dialog = await screen.findByRole('dialog', { name: 'Leave Italy Summer Trip?' })
    await user.click(within(dialog).getByRole('button', { name: 'Leave trip' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('part of expenses')
  })
})

describe('inviting people', () => {
  it('owner creates a code and sees it formatted, with its expiry', async () => {
    vi.mocked(invitations.createInvitation).mockResolvedValue({
      id: 'i1', kind: 'code', secret: 'ABCDEFGH', expiresAt: '2026-12-14T12:00:00Z', email: null,
    })
    renderApp('/trips/t-thailand/members')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Create code' }))
    expect(await screen.findByText('ABCD-EFGH')).toBeInTheDocument()
    expect(screen.getByText(/Valid until 14 Dec 2026/)).toBeInTheDocument()
    expect(invitations.createInvitation).toHaveBeenCalledWith('t-thailand', 'code', null)
  })

  it('owner invites by email: validates the address, then shows the link to send', async () => {
    vi.mocked(invitations.createInvitation).mockResolvedValue({
      id: 'i2', kind: 'email', secret: TOKEN, expiresAt: '2026-12-25T12:00:00Z', email: 'friend@example.com',
    })
    renderApp('/trips/t-thailand/members')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Invite by email' }))
    const input = screen.getByLabelText('Their email address')
    await user.type(input, 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Invite' }))
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(invitations.createInvitation).not.toHaveBeenCalled()

    await user.clear(input)
    await user.type(input, ' Friend@Example.com ')
    await user.click(screen.getByRole('button', { name: 'Invite' }))
    expect(await screen.findByLabelText('Invitation link')).toHaveValue(`${env.appUrl}/join/${TOKEN}`)
    expect(invitations.createInvitation).toHaveBeenCalledWith('t-thailand', 'email', 'friend@example.com')
  })

  it("owner can't remove people who are part of expenses", async () => {
    renderApp('/trips/t-thailand/members')
    await screen.findByRole('heading', { name: 'Members (4)' })
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
  })

  it('members who are not the owner see no invite panel', async () => {
    renderApp('/trips/t-italy/members')
    expect(await screen.findByText(/Ask the trip owner for an invitation/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Create link' })).not.toBeInTheDocument()
    expect(invitations.fetchTripInvitations).not.toHaveBeenCalled()
  })
})

describe('joining a trip', () => {
  it('with a link: previews the trip, joins and opens it', async () => {
    vi.mocked(invitations.previewInvitation).mockResolvedValue(ITALY_PREVIEW)
    vi.mocked(invitations.acceptInvitation).mockResolvedValue({ status: 'ok', tripId: 't-italy' })
    const { router } = renderApp(`/join/${TOKEN}`)

    expect(await screen.findByRole('heading', { name: 'Italy Summer Trip' })).toBeInTheDocument()
    expect(screen.getByText(/3 travellers · invited by Maria Costa/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Join trip' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-italy'))
    expect(invitations.previewInvitation).toHaveBeenCalledTimes(1)
    expect(invitations.acceptInvitation).toHaveBeenCalledWith(TOKEN)
  })

  it('with an invalid or expired link: explains what to do', async () => {
    vi.mocked(invitations.previewInvitation).mockResolvedValue({
      ...ITALY_PREVIEW, status: 'invalid', tripId: null, tripName: null,
    })
    renderApp(`/join/${TOKEN}`)
    expect(await screen.findByText(/invalid, has expired or was revoked/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Join trip' })).not.toBeInTheDocument()
  })

  it('with a code: normalises it before looking it up', async () => {
    vi.mocked(invitations.previewInvitation).mockResolvedValue({ ...ITALY_PREVIEW, status: 'already_member' })
    renderApp('/join')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Invitation code'), 'abcd efgh')
    await user.click(screen.getByRole('button', { name: 'Find trip' }))

    expect(await screen.findByRole('link', { name: 'Open trip' })).toHaveAttribute('href', '/trips/t-italy')
    expect(invitations.previewInvitation).toHaveBeenCalledWith('ABCDEFGH')
  })

  it('rejects a malformed code without asking the server', async () => {
    renderApp('/join')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Invitation code'), 'ABC')
    await user.click(screen.getByRole('button', { name: 'Find trip' }))
    expect(await screen.findByText('Enter the 8-character code, like ABCD-EFGH.')).toBeInTheDocument()
    expect(invitations.previewInvitation).not.toHaveBeenCalled()
  })

  it('dashboard shows email invitations and joins with one tap', async () => {
    vi.mocked(invitations.fetchMyInvitations).mockResolvedValue([
      {
        id: 'inv-1', tripId: 't-italy', tripName: 'Lake Como', destination: null,
        startDate: '2027-06-01', endDate: '2027-06-10', inviterName: 'Maria Costa', expiresAt: '2026-12-25T00:00:00Z',
      },
    ])
    vi.mocked(invitations.acceptEmailInvitation).mockResolvedValue('t-italy')
    const { router } = renderApp('/')

    const card = (await screen.findByText('Lake Como')).closest('div')?.parentElement as HTMLElement
    expect(within(card).getByText(/Maria Costa invited you/)).toBeInTheDocument()
    await userEvent.click(within(card).getByRole('button', { name: 'Join' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-italy'))
    expect(invitations.acceptEmailInvitation).toHaveBeenCalledWith('inv-1')
  })
})
