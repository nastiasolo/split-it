import { ArrowLeft } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { Card } from '@/components/ui/Card'
import { useCreateTrip } from '@/features/trips/hooks'
import { toTripInput } from '@/features/trips/schema'
import { TripForm } from '@/features/trips/TripForm'
import { todayIso } from '@/lib/dates'

export function NewTripPage() {
  const navigate = useNavigate()
  const create = useCreateTrip()
  const today = todayIso()

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <Link
          to="/"
          aria-label="Back to trips"
          className="grid size-11 shrink-0 place-items-center rounded-full bg-surface shadow-soft transition hover:bg-surface-2"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="text-2xl font-extrabold">New trip</h1>
      </div>

      <Card>
        <TripForm
          defaultValues={{ name: '', destination: '', startDate: today, endDate: today, baseCurrency: 'EUR' }}
          submitLabel="Create trip"
          error={create.error}
          onSubmit={async (values) => {
            const tripId = await create.mutateAsync(toTripInput(values))
            // Straight to Members, where the owner invites people.
            navigate(`/trips/${tripId}/members`, { replace: true })
          }}
        />
      </Card>
    </div>
  )
}
