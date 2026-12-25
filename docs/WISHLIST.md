# Wishlist: specification

Status: **built**, not released yet. The migration still has to be pushed to the hosted database.
Terms (**Wishlist**, **Idea**, **Done**) are defined in [CONTEXT.md](../CONTEXT.md).

## 1. Goal

People in a trip collect what they want to see and do in one shared list, so ideas don't get lost
in the group chat.

**Not in this version:** voting, planning by day, photos, categories, a map, and any link between
Ideas and expenses. The wishlist never affects money or balances.

## 2. Rules

| Topic | Rule |
| --- | --- |
| Wishlist | Exactly one per trip. It exists from the start; nobody creates it. |
| Title | Required, 1–120 characters after trimming. |
| Note | Optional, up to 500 characters. |
| Link | Optional, up to 2,000 characters, `http://` or `https://` only. |
| Duplicates | Allowed. Two people may add the same place. |
| Order | Open Ideas first, newest at the top. Done Ideas below, most recently done first. |

### Who can do what

| Action | Author | Trip owner | Other members | Not a member |
| --- | --- | --- | --- | --- |
| See the wishlist | ✅ | ✅ | ✅ | ❌ |
| Add an Idea | ✅ | ✅ | ✅ | ❌ |
| Mark Done / not done | ✅ | ✅ | ✅ | ❌ |
| Edit title, note, link | ✅ | ✅ | ❌ | ❌ |
| Delete | ✅ | ✅ | ❌ | ❌ |

### Special cases

- **The author leaves the trip:** their Ideas stay and show "Former member". The author loses all
  access; the trip owner can still edit and delete the Ideas. If the author rejoins, they are the
  author again. Ideas never prevent someone from leaving.
- **Archived trip:** the wishlist is read-only for everyone, including Done. Restoring the trip
  makes it editable again.
- **Two people edit the same Idea:** the last save wins. Only the author and the owner can edit, so
  a version check like the one on expenses isn't worth the extra complexity.
- **Someone saves an Idea that was just deleted:** the save is refused with a clear message.
- **Two people mark the same Idea Done:** it stays Done. The app sends the wanted state, not "toggle".
- **Offline:** an already loaded wishlist stays visible. Changes fail immediately with the usual
  offline message and are not queued.

## 3. Screens

The interface is in English, like the rest of the app.

### Trip overview: Wishlist block

Placed between **Balances** and **Recent expenses**, built from `SectionHeader` and `Card`.

- Shows up to 3 open Ideas (title and author), in list order.
- **View all** opens the wishlist page. It is always shown, so the page can be reached from any state.
- No Ideas: "No ideas yet", with an **Add idea** action. In an archived trip: "This trip has no ideas."
- Every Idea is Done: "All ideas are done".
- If only the wishlist fails to load, this block shows the error with a retry. The money sections
  keep working.

The bottom navigation does not change: four tabs, and **+** still adds an expense.

### Wishlist page: `/trips/:tripId/wishlist`

- Heading "Wishlist" with an **Add idea** button.
- Each row has a Done checkbox, the title, the note, an **Open link** link, the author ("You" for
  your own) and, only for people who may use it, an **Edit** link.
- Done Ideas appear under a "Done" heading, with a visual style that doesn't rely on colour alone.
- Loading, empty and error states use `Skeleton`, `EmptyState` and `ErrorState`.
- If changing Done fails, the checkbox returns to its saved state and the error is shown.
- Archived trip: no add or edit controls, and checkboxes are disabled.

### Add and edit: `/wishlist/new` and `/wishlist/:ideaId/edit`

- One form with three fields: **Title**, **Note (optional)**, **Link (optional)**.
- A link typed without a scheme, such as `maps.app.goo.gl/abc`, gets `https://` added.
  Any other scheme, such as `javascript:`, is rejected.
- Saving returns to the wishlist page. If saving fails, the typed text is kept.
- A live update from someone else must not reset a form that is being filled in.
- The edit page has a **Delete** button, confirmed through `ConfirmDialog`.
- Opening these pages in an archived trip shows the read-only notice.
- Opening the edit page without permission, or for a missing or deleted Idea, shows an explanation
  and a way back instead of the form.

## 4. Data

New migration: `supabase/migrations/<timestamp>_wishlist.sql`. Existing migrations are not edited.

### Table `ideas`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | `gen_random_uuid()` |
| `trip_id` | `uuid` not null | FK → `trips`, `on delete cascade` |
| `title` | `text` not null | check: trimmed length 1–120 |
| `note` | `text` | check: null or 1–500 characters |
| `url` | `text` | check: null, or at most 2,000 characters and starting with `http://` or `https://` |
| `created_by` | `uuid` not null | FK → `profiles`, `on delete restrict` |
| `done_at` | `timestamptz` | null means not done |
| `deleted_at` | `timestamptz` | null means not deleted |
| `created_at`, `updated_at` | `timestamptz` not null | `updated_at` through `set_updated_at()` |

- `created_by` must **not** reference `trip_members`; that would stop authors from leaving the trip.
- Index: `(trip_id, created_at desc) where deleted_at is null`.
- Reuse the `enforce_trip_active()` trigger on insert, update and delete.

### Access

- Enable RLS. Grant `authenticated` only `select`, with a policy using `private.is_trip_member(trip_id)`.
- Clients get no direct insert, update or delete. RLS picks rows, not columns, and here any member
  may change Done while only two people may change the text.
- Writes go through `security definer` functions with `search_path = ''`:

| Function | Allowed for |
| --- | --- |
| `create_idea(p_trip_id, p_title, p_note, p_url) returns uuid` | Any member |
| `update_idea(p_idea_id, p_title, p_note, p_url)` | Author who is still a member, or trip owner |
| `set_idea_done(p_idea_id, p_done boolean)` | Any member |
| `delete_idea(p_idea_id)` | Author who is still a member, or trip owner |

- Each function checks membership, archived status, and (for existing Ideas) that the Idea isn't deleted.
- Errors meant for people use SQLSTATE `P0001`; the app shows those messages as written.
  "Doesn't exist" and "not your trip" give the same message.
- `create_idea` sets the author from `auth.uid()`; the client can't choose it.
- `set_idea_done(true)` keeps the original `done_at` if the Idea is already Done.
- Revoke `execute` from `public` and `anon`, and grant it to `authenticated`, as in the expense functions.

### Why deletes are soft

`delete_idea` sets `deleted_at` instead of removing the row. The app subscribes to changes filtered
by `trip_id`, but with RLS on, a Realtime `DELETE` event carries only the primary key, so that filter
has nothing to match and the removed row could stay on other people's screens. An update arrives
normally. ([Supabase docs](https://supabase.com/docs/guides/realtime/postgres-changes))

For the same reason, the select policy must **not** hide deleted rows: Realtime applies that policy
to the updated row. The app's query filters with `deleted_at is null`. As a consequence, members can
still read a deleted Idea through the API; there is no restore button.

## 5. App code

| Where | Change |
| --- | --- |
| `src/features/wishlist/` | New: `api.ts`, `hooks.ts`, `schema.ts`, ordering and permission helpers, `IdeaRow`, `IdeaForm`, the overview block |
| `src/routes/` | New: `WishlistPage`, `IdeaFormPage` |
| `src/app/router.tsx` | Three lazy routes under `trips/:tripId` |
| `src/routes/TripOverviewPage.tsx` | Add the block |
| `src/features/realtime/useRealtime.ts` | Subscribe to `ideas` for the open trip; invalidate its query |
| `src/features/trips/hooks.ts` | Drop the wishlist from the cache after leaving a trip |
| `src/types/` | Add the domain type; regenerate `database.ts` with `npm run db:types` |
| `supabase/seed.sql`, `README.md` | Demo Ideas; describe the feature |

- The wishlist has its own query, `['ideas', tripId]`. It is not part of `fetchTripDetails`, so a
  wishlist change doesn't refetch expenses and a wishlist error doesn't break the trip.
- The migration adds `ideas` to the `supabase_realtime` publication. The dashboard doesn't subscribe to it.
- Links open in a new tab with `rel="noopener noreferrer"`. The app never fetches or previews them.
- Permission checks in the interface only hide controls. The database is what enforces them.

## 6. Tests

**Database (pgTAP)**

- [x] Non-members and signed-out users can't read Ideas or call any of the functions successfully.
- [x] Direct insert, update and delete are refused, even for the trip owner.
- [x] Every cell of the permission table in section 2.
- [x] An author who left can't read, edit or delete; their Idea remains and the owner can edit it.
- [x] Someone whose only activity is Ideas can leave the trip.
- [x] Archived trips refuse all four functions; restoring allows them again.
- [x] Empty titles, values over the limits and `javascript:` links are refused.
- [x] Marking Done twice keeps the first time; a deleted Idea can't be edited, marked or deleted again.
- [x] `08_realtime.test.sql` expects `expenses,ideas,trip_members,trips`.

**App (Vitest)**

- [x] Form validation, trimming, and adding `https://`.
- [x] Ordering, including Done Ideas.
- [x] Edit controls for author, owner, other member and archived trip.
- [x] Overview block: empty, more than 3 open, all Done, archived, failed to load.
- [x] A realtime change to `ideas` refreshes the wishlist.

**By hand, with two users in one trip**

- [x] Adding, editing, marking Done and **deleting** each appear on the other screen without a reload.
- [x] Offline: the list stays visible and saving shows the offline message.
- [x] A narrow phone, dark mode, and keyboard-only use.

## 7. Build order

1. Migration and database tests; regenerate types.
2. Data access, hooks, validation and realtime.
3. Wishlist page and form.
4. Overview block, demo data and README.
5. `npm run check`, `npm run db:test`, then the two-user check.

**Release:** push the migration to the hosted database **before** the frontend goes live, as described
in [DEPLOYMENT.md](DEPLOYMENT.md).
