# UI text changes — Bolt-aligned dashboard overhaul

**Branch:** `ui/bolt-aligned-overhaul` (short-lived feature branch — never the default branch)
**Scope:** the **provider (driver) dashboard** (`src/screens/ProviderScreens.tsx`) and the **customer (rider) dashboard** (`src/screens/HomeScreen.tsx`) of the Neybor `mobile` app.

This document is derived from the commit diffs, not from intent:

- `26e6615a` — rider dashboard restyle (`HomeScreen.tsx`)
- `ff6288ea` — provider dashboard restyle (`ProviderScreens.tsx`)
- `be8a36da` — encoding repair in `BookingScreens.tsx` (no copy change)

---

## 1. Provider (driver) dashboard — no copy changed

**Verified:** the `ff6288ea` diff touches only `StyleSheet` entries, wrapper elements (`Card` → `View` for the status hero and stat tiles) and the import of the shared `theme` tokens. **No user-facing string was added, removed or reworded.**

Every string is unchanged, including `NEYBOR FOR PROFESSIONALS`, `You are online`, `You are offline`, `Eligible nearby requests can reach you.`, `Go online when you are ready for work.`, `Online`, `Offline`, `Go online`, `Go offline`, `Approval, verified email, identity document and an active service are required before going online.`, `Verify your contact email`, `Provider approval`, `Incoming`, `Active jobs`, `Completed`, `Earnings`, `Your reputation`, `Recent reviews`, `New requests`, `Active bookings`, `Accept request`, `Decline`, `No new requests`.

---

## 2. Customer (rider) dashboard — copy changed

**Verified:** the `26e6615a` diff reworded the strings below. This is a deliberate part of the Bolt analogue (Bolt's rider home uses a short imperative headline, an uppercase micro-label and a dark search field), but it **is** a copy change and is listed here in full.

### 2.1 Reworded strings

| Location | Before | After |
|---|---|---|
| Bottom-sheet greeting | `Where to, {firstName}?` / `What do you need today?` | `GOOD TO SEE YOU, {FIRSTNAME}` / `GOOD HELP, CLOSER` (uppercase micro-label) |
| Bottom-sheet headline | *(the greeting itself)* | `Find a trusted pro.` |
| Category chip | `All services` | `Browse all service categories ›` |
| Nearby list heading (empty) | `Nearby professionals` | `Services on this map` |
| Loading row | `Updating this area…` | `Updating this area` |
| Provider distance | `· 2.4 km` | `· 2.4 km away` |
| Provider price (quote) | `Quote` | `Get a quote` |
| Provider price (fixed) | `₦5,000` | `From ₦5,000` |
| Empty state title | `No professionals in this area yet` | `The neighbourhood is getting started` |
| Empty state body | `Move the map or try another neighbourhood — new Neybors appear as they join.` | `There aren’t any listed services nearby just yet. Explore categories or check again soon.` |
| Preview CTA | `Book` | `View service` |
| Search button | search icon | `SEARCH` |
| Recenter control | pin icon | `◎ My location` |

### 2.2 Added strings

| Location | Text | Reason |
|---|---|---|
| Map hint pill | `Move the map to explore nearby` | New floating affordance over the map canvas. |
| Map empty overlay (title) | `Your neighbourhood, at a glance` | Shown when no services are loaded. |
| Map empty overlay (body) | `Nearby verified pros will show up here. Try moving the map.` | Same state. |
| Location pill caption | `YOUR LOCATION` | Uppercase micro-label above the location name. |
| Section heading | `Explore the map` | New section header above the nearby list. |
| Section action | `Refresh` | Reloads the nearby list. |
| Provider availability pill | `Available` / `Unavailable` | Shown in the preview card when the provider exposes availability. |

### 2.3 Accessibility labels changed

| Control | Before | After |
|---|---|---|
| Map | `Map of nearby service professionals. Move the map to explore another area.` | `Interactive map of nearby service professionals. Move the map to explore another area.` |
| Location pill | `Change your location` | `Choose a service location` |
| Recenter | `Recentre the map on my location` | `Refresh map around my current location` |
| Search field | `Search for a service` | `Search nearby services` |
| Preview close | `Close preview` | `Close provider preview` |
| Verified tick | *(shield icon, no label)* | `Verified provider` |
| Availability pill | *(new)* | `Provider available` / `Provider currently unavailable` |

### 2.4 Display-only change

- The location pill now renders `{label} · {address}` when a label exists (previously the label alone). The fallback `Benin City, Edo State` is unchanged.

---

## 3. Blocker fix — no copy change

`src/screens/BookingScreens.tsx` — `MatchingScreen`'s `Cancel request` button is gated again by booking status. A `cancellableStatuses` list (`matching`, `pending_matching`, `offered`) plus `no_provider_available` drives a `canCancel` flag that wraps the button, and `cancel()` returns early when `!canCancel`. **No user-facing text changed.**

---

## 4. Placeholder / provisional copy

**None.** Every string above is final product copy.

---

## 5. Not user-facing

Code-only identifiers, never rendered: route names (`Account`, `MainTabs`), the locale tag (`en-NG`), icon names (`bell`, `pin`, `search`, `user`, `shield`, `star`, `camera`, `settings`, `close`, `chevronDown`, `list`, `quote`), and source comments referencing Bolt's "Where to?" field and "nearby drivers" list.
