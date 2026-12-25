import { ExternalLink, Pencil } from 'lucide-react'
import { useEffect, useRef, type RefObject } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/cn'
import { getErrorMessage } from '@/lib/errors'
import type { Idea } from '@/types/domain'
import { useSetIdeaDone } from './hooks'

interface IdeaRowProps {
  idea: Idea
  author: string
  canManage: boolean
  readOnly: boolean
  /** Id of the idea just ticked: it moves to the other list, and keyboard focus should follow. */
  movedIdRef: RefObject<string | null>
}

export function IdeaRow({ idea, author, canManage, readOnly, movedIdRef }: IdeaRowProps) {
  const checkbox = useRef<HTMLInputElement>(null)
  const setDone = useSetIdeaDone(idea.tripId, idea.id)
  const done = idea.doneAt !== null

  useEffect(() => {
    if (movedIdRef.current !== idea.id) return
    movedIdRef.current = null
    // Don't steal focus if the person has already moved on, and don't make the page jump.
    if (document.activeElement === document.body) checkbox.current?.focus({ preventScroll: true })
  }, [idea.id, movedIdRef])

  return (
    <li className="flex items-start gap-1 py-2">
      <label className="-ml-2.5 grid size-11 shrink-0 cursor-pointer place-items-center has-disabled:cursor-default">
        <input
          ref={checkbox}
          type="checkbox"
          aria-label={`Done: ${idea.title}`}
          className="size-5 accent-violet"
          // While saving, show the choice; if it fails, this falls back to the saved state.
          checked={setDone.isPending ? setDone.variables : done}
          disabled={readOnly}
          aria-busy={setDone.isPending || undefined}
          onChange={(e) => {
            if (setDone.isPending) return
            movedIdRef.current = idea.id
            setDone.mutate(e.target.checked, {
              onError: () => {
                movedIdRef.current = null
              },
            })
          }}
        />
      </label>
      <div className="min-w-0 flex-1 py-2.5">
        <p className={cn('font-semibold wrap-anywhere', done && 'text-muted line-through')}>{idea.title}</p>
        {idea.note && <p className="mt-0.5 text-sm wrap-anywhere whitespace-pre-line text-muted">{idea.note}</p>}
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          <span>{author}</span>
          {idea.url && (
            <a
              href={idea.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open link for ${idea.title} (new tab)`}
              className="inline-flex items-center gap-1 font-semibold text-text underline-offset-4 hover:underline"
            >
              Open link
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </p>
        {setDone.error && (
          <p role="alert" className="mt-1 text-sm text-negative">
            {getErrorMessage(setDone.error)}
          </p>
        )}
      </div>
      {canManage && !readOnly && (
        <Link
          to={`/trips/${idea.tripId}/wishlist/${idea.id}/edit`}
          aria-label={`Edit ${idea.title}`}
          className="-mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-text"
        >
          <Pencil className="size-4" aria-hidden />
        </Link>
      )}
    </li>
  )
}
