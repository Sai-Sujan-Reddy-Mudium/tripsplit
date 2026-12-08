# Trip Creation & Invite Links

Covers creating new trips (`/trips/new`), joining via shareable invite URLs (`/join/[join_code]`), role management, and marking members as leaving early (`left_at`).

## Sub-features

- `trip-create` creates a trip, assigns creator as `Admin` from `start_date`, and seeds Origin/Destination stops.
- `invite-join` onboards a traveler via `/join/[join_code]` with custom or current `joined_at`.
- `attendance-early-exit` allows Admin to stamp `left_at` (`is_active = false`) and reactivate a member.
- `role-toggle` promotes/demotes `Admin` vs `Member` permissions.

## How to get to it (user POV)

- Click `Create New Trip` or enter an invite code on `/`, or open `Members` inside a trip workspace.

## Driving it with browser

Preconditions:

- Server healthy at `http://127.0.0.1:3100`.
- Note: creating private non-demo trips requires signed-in Supabase Auth credentials; joining `RAJ2026` works without signing in.

- **Open Join Link.** Enter `RAJ2026` in the homepage `Trip invite code` box and click `Join Trip` (or visit `/join/RAJ2026`). Heading shows `Rajasthan Winter Circuit` and badge `Invite Code: RAJ2026`.
- **Verify Members & Invite Copy.** Open `/demo` and click tab `Members (5)`. Click `Copy Invite URL`. A toast confirms copy with code `RAJ2026`.
- **Simulate Mid-Trip Join & Early Exit (Admin).** Acting as `Aarav Mehta (admin)`, enter `Vikram` with `Joined At` = `2026-12-14T10:00` and click `Add`. `Vikram` appears with `Joined: 14 Dec` and `Active`. Click `Mark Left Trip` on Vikram, enter `2026-12-15T18:00`, and click `Save Exit`. Status updates to `Left Early`.

## Gotchas

- Joining or creating private (`is_demo = false`) trips redirects to `/auth` when unauthenticated or reports missing Supabase config when `.env.local` uses placeholder values.
- Never stamp `left_at` earlier than a member's `joined_at` — validation must block and toast an error.
