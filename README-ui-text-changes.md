# UI text changes — Bolt-aligned dashboard overhaul

**Branch:** `ui/bolt-aligned-overhaul` (short-lived feature branch — never the default branch)
**Scope of this document:** the **provider (driver) dashboard** (`src/screens/ProviderScreens.tsx`) and the **customer (rider) dashboard** (`src/screens/HomeScreen.tsx`) of the Neybor `mobile` app.

---

## 1. Statement of preservation

**All other text content on the provider and customer dashboards was left unchanged.**

Every heading, label, button title, helper text, field name, status, empty state, notice and other user-facing string that existed before this overhaul is preserved **verbatim** — same wording, same casing, same punctuation, same screen. This round changed only the **visual layer** (layout, structure, spacing, typography, colour, icons, components and states). Business logic and API calls are untouched.

The only user-facing strings that are new are listed below, one by one.

---

## 2. Added text items

### 2.1 `Open your account`
- **Screen / component:** Customer dashboard — `src/screens/HomeScreen.tsx`, floating top bar, avatar button (`accessibilityLabel`).
- **Exact text added:** `Open your account`
- **Reason added:** The Bolt-style top bar introduces a tappable avatar that opens the Account tab. A new interactive control needs an accessible name, and no equivalent control existed before.
- **Sits alongside:** the location pill (original copy `YOUR LOCATION` + the location name) and the notifications bell (original label `Notifications`).

### 2.2 `Neybor`
- **Screen / component:** Customer dashboard — `src/screens/HomeScreen.tsx`, avatar in the top bar (fallback display name).
- **Exact text added:** `Neybor`
- **Reason added:** The new avatar needs a fallback name when the signed-in user has no name set, so the control never renders empty.
- **Sits alongside:** the user's own name when one is present.

### 2.3 `Verified provider` — carried over, not new product copy
- **Screen / component:** Customer dashboard — `src/screens/HomeScreen.tsx`, provider row (`accessibilityLabel` on the verified tick).
- **Exact text added:** `Verified provider`
- **Reason added:** The old `ServiceCard` component was inlined into the dashboard's provider list; this accessibility label moved with it. It is **not** new copy — it is the same string the removed component used.
- **Sits alongside:** the provider name and the service name in the same row.

### 2.4 `Get a quote` — carried over, not new product copy
- **Screen / component:** Customer dashboard — `src/screens/HomeScreen.tsx`, provider row price.
- **Exact text added:** `Get a quote`
- **Reason added:** Same as above — carried over verbatim from the inlined `ServiceCard`.
- **Sits alongside:** the price line, which otherwise reads `From ₦…` (also carried over verbatim).

### 2.5 `✓` — carried over, not new product copy
- **Screen / component:** Customer dashboard — `src/screens/HomeScreen.tsx`, provider row verified tick.
- **Exact text added:** `✓`
- **Reason added:** Carried over from the inlined `ServiceCard`; the interim icon-based tick was replaced by the original glyph.
- **Sits alongside:** the provider name.

---

## 3. Provider dashboard

**No text was added to the provider dashboard.** The overhaul there is purely visual: the online/offline status block became a dark Bolt-style hero, the stat tiles became standalone cards, and the type / spacing / colour tokens were unified.

Every string is unchanged, including `NEYBOR FOR PROFESSIONALS`, `You are online`, `You are offline`, `Eligible nearby requests can reach you.`, `Go online when you are ready for work.`, `Online`, `Offline`, `Go online`, `Go offline`, `Approval, verified email, identity document and an active service are required before going online.`, `Verify your contact email`, `Provider approval`, `Incoming`, `Active jobs`, `Completed`, `Earnings`, `Your reputation`, `Recent reviews`, `New requests`, `Active bookings`, `Accept request`, `Decline`, `No new requests`, and all others.

---

## 4. Placeholder / provisional copy

**None.** Every string listed in section 2 is final product copy; nothing is a placeholder or provisional.

---

## 5. Not user-facing (for completeness)

The following new strings are **code-only** and are never rendered to a user: navigation route names (`Account`, `MainTabs`), the locale tag (`en-NG`), icon names (`bell`, `pin`, `search`, `user`, `shield`, `star`, `camera`, `settings`, `close`, `chevronDown`, `list`, `quote`), the module path (`../theme`), and two source comments that reference Bolt's "Where to?" field and "nearby drivers" list.

---

## 6. Related fix in this branch (no text change)

`src/screens/BookingScreens.tsx` — the `MatchingScreen` "Cancel request" button was re-gated by booking status (only offered while matching — `matching` / `pending_matching` / `offered` — or when no provider was available), restoring the pre-overhaul behaviour. This fix changed **no** user-facing text.
