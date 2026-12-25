import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createIdea, deleteIdea, fetchIdeas, setIdeaDone, updateIdea } from '@/features/wishlist/api'
import { AppError } from '@/lib/errors'
import { renderApp } from '@/test/render'
import type { Idea } from '@/types/domain'

vi.mock('@/features/profile/api', () => ({ fetchProfile: vi.fn(async (id: string) => ({ id, displayName: 'Anna Larsen' })) }))
vi.mock('@/features/trips/api', async () => {
  const { fixtureTripDetails } = await import('@/test/fixtures')
  return { fetchTrips: vi.fn(async () => []), fetchTripDetails: vi.fn(async (id: string) => fixtureTripDetails(id)) }
})
vi.mock('@/features/wishlist/api', () => ({
  fetchIdeas: vi.fn(),
  createIdea: vi.fn(async () => undefined),
  updateIdea: vi.fn(async () => undefined),
  setIdeaDone: vi.fn(async () => undefined),
  deleteIdea: vi.fn(async () => undefined),
}))

// The signed-in user is Anna: owner of t-thailand, plain member of t-italy and archived t-prague.
const idea = (id: string, over: Partial<Idea> = {}): Idea => ({
  id, tripId: 't-italy', title: `Idea ${id}`, note: null, url: null, createdBy: 'u-maria', createdAt: `2026-12-0${id}T10:00:00Z`, doneAt: null, ...over,
})
const serve = (...ideas: Idea[]) => vi.mocked(fetchIdeas).mockResolvedValue(ideas)

beforeEach(() => {
  vi.clearAllMocks()
  serve()
})

describe('wishlist page', () => {
  it('lists ideas with safe links, and offers editing only for your own', async () => {
    serve(idea('1', { url: 'https://example.com/a' }), idea('2', { createdBy: 'u-anna' }), idea('3', { doneAt: '2026-12-05T10:00:00Z' }))
    renderApp('/trips/t-italy/wishlist')
    const link = await screen.findByRole('link', { name: 'Open link for Idea 1 (new tab)' })
    expect(link).toHaveAttribute('href', 'https://example.com/a')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByRole('link', { name: 'Edit Idea 2' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit Idea 1' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('checkbox').map((c) => c.getAttribute('aria-label'))).toEqual(['Done: Idea 2', 'Done: Idea 1', 'Done: Idea 3'])
    expect(screen.getByRole('checkbox', { name: 'Done: Idea 3' })).toBeChecked()
  })

  it('the trip owner can edit everyone’s ideas', async () => {
    serve(idea('1', { tripId: 't-thailand' }))
    renderApp('/trips/t-thailand/wishlist')
    expect(await screen.findByRole('link', { name: 'Edit Idea 1' })).toBeInTheDocument()
  })

  it('archived trips are read-only', async () => {
    serve(idea('1', { tripId: 't-prague', createdBy: 'u-anna' }))
    renderApp('/trips/t-prague/wishlist')
    expect(await screen.findByRole('checkbox', { name: 'Done: Idea 1' })).toBeDisabled()
    expect(screen.queryByRole('link', { name: 'Edit Idea 1' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Add idea' })).not.toBeInTheDocument()
  })

  it('marks an idea done and keeps keyboard focus on it', async () => {
    serve(idea('1'))
    renderApp('/trips/t-italy/wishlist')
    const box = await screen.findByRole('checkbox', { name: 'Done: Idea 1' })
    serve(idea('1', { doneAt: '2026-12-05T10:00:00Z' }))
    await userEvent.click(box)
    expect(setIdeaDone).toHaveBeenCalledWith('1', true)
    expect(await screen.findByRole('heading', { name: 'Done' })).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Done: Idea 1' })).toHaveFocus()
  })

  it('puts the checkbox back and explains when marking done fails', async () => {
    serve(idea('1'))
    vi.mocked(setIdeaDone).mockRejectedValueOnce(new AppError('network', 'You appear to be offline.'))
    renderApp('/trips/t-italy/wishlist')
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Done: Idea 1' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You appear to be offline.')
    expect(screen.getByRole('checkbox', { name: 'Done: Idea 1' })).not.toBeChecked()
  })
})

describe('idea form', () => {
  it('adds an idea and returns to the list', async () => {
    const { router } = renderApp('/trips/t-italy/wishlist/new')
    await userEvent.type(await screen.findByLabelText('Title'), ' Alberobello ')
    await userEvent.type(screen.getByLabelText('Link (optional)'), 'example.com/trulli')
    await userEvent.click(screen.getByRole('button', { name: 'Add idea' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-italy/wishlist'))
    expect(createIdea).toHaveBeenCalledWith('t-italy', { title: 'Alberobello', note: null, url: 'https://example.com/trulli' })
  })

  it('keeps the typed text when saving fails', async () => {
    vi.mocked(createIdea).mockRejectedValueOnce(new AppError('network', 'You appear to be offline.'))
    renderApp('/trips/t-italy/wishlist/new')
    await userEvent.type(await screen.findByLabelText('Title'), 'Alberobello')
    await userEvent.click(screen.getByRole('button', { name: 'Add idea' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You appear to be offline.')
    expect(screen.getByLabelText('Title')).toHaveValue('Alberobello')
  })

  it('a live change, even a deletion, does not disturb what is being typed', async () => {
    serve(idea('1', { createdBy: 'u-anna' }))
    vi.mocked(updateIdea).mockRejectedValueOnce(new AppError('validation', 'This idea has been deleted.'))
    const { queryClient } = renderApp('/trips/t-italy/wishlist/1/edit')
    const title = await screen.findByLabelText('Title')
    await userEvent.type(title, ' plus more')
    serve()
    await act(() => queryClient.invalidateQueries({ queryKey: ['ideas', 't-italy'] }))
    expect(title).toHaveValue('Idea 1 plus more')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('This idea has been deleted.')
  })

  it('deletes only after confirming', async () => {
    serve(idea('1', { createdBy: 'u-anna' }))
    const { router } = renderApp('/trips/t-italy/wishlist/1/edit')
    await userEvent.click(await screen.findByRole('button', { name: 'Delete idea' }))
    expect(deleteIdea).not.toHaveBeenCalled()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/trips/t-italy/wishlist'))
    expect(deleteIdea).toHaveBeenCalledWith('1')
  })

  it.each([
    ['someone else’s idea', '/trips/t-italy/wishlist/1/edit', "You can't edit this idea"],
    ['a missing idea', '/trips/t-italy/wishlist/9/edit', 'Idea not found'],
    ['an archived trip', '/trips/t-prague/wishlist/new', 'This trip is archived'],
  ])('explains why there is no form for %s', async (_case, path, heading) => {
    serve(idea('1'))
    renderApp(path)
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument()
  })
})

describe('wishlist block on the trip overview', () => {
  const block = async (tripId = 't-italy') => {
    renderApp(`/trips/${tripId}`)
    return within(await screen.findByRole('region', { name: 'Wishlist' }))
  }

  it('invites you to add the first idea', async () => {
    const b = await block()
    expect(await b.findByRole('link', { name: 'Add idea' })).toHaveAttribute('href', '/trips/t-italy/wishlist/new')
  })

  it('has no add action in an archived trip', async () => {
    const b = await block('t-prague')
    expect(await b.findByText('This trip has no ideas.')).toBeInTheDocument()
    expect(b.queryByRole('link', { name: 'Add idea' })).not.toBeInTheDocument()
  })

  it('shows the three newest open ideas', async () => {
    serve(idea('1'), idea('2'), idea('3'), idea('4'), idea('5', { doneAt: '2026-12-06T10:00:00Z' }))
    const b = await block()
    await b.findByText('Idea 4')
    expect(b.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Idea 4Maria', 'Idea 3Maria', 'Idea 2Maria'])
  })

  it('says when everything is done', async () => {
    serve(idea('1', { doneAt: '2026-12-06T10:00:00Z' }))
    expect(await (await block()).findByText('All ideas are done')).toBeInTheDocument()
  })

  it('fails on its own, without hiding the trip', async () => {
    vi.mocked(fetchIdeas).mockRejectedValue(new AppError('unknown', 'Something went wrong.'))
    const b = await block()
    expect(await b.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByText('Total expenses')).toBeInTheDocument()
  })
})
