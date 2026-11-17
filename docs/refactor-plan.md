# Refactor Plan: Decompose `src/app/` Screens with Vercel Composition & React Performance Patterns

> [!NOTE]
> **GitHub Issue Creation Note**: The `gh` CLI is not installed in this environment, so this plan is formatted cleanly using the refactor-plan issue template so it can be pasted directly into a GitHub Issue on `Pyaesone-Khant/pair-sync` or executed slice by slice right away.

---

## Problem Statement

Seven route and layout files inside the Expo Router application entry directory currently accumulate **5,314 lines of code** (averaging ~759 lines per file, with Pairing at 1,345 lines and Safe Places at 1,264 lines). Each route currently acts as a monolith mixing five separate concerns inside a single React component:

1. **Data orchestration & side effects**: SQLite repository instantiation, cryptographic payload signing, Supabase Realtime channel subscriptions, hardware GPS startup, keyboard listeners, and deep-link parsing live directly inside route components.
2. **UI state & conditional rendering**: Multi-step modals, multi-tab switchers (`My QR Code` vs `Scan Partner`), empty/unpaired states, and create-vs-edit form branches are toggled via inline state and large JSX ternaries.
3. **Screen-level render coupling**: Subscribing to fast-changing slices (such as chat message arrays or telemetry coordinates) at the top of a screen causes entire headers, overlays, and composers to re-render unnecessarily, while inline `FlatList` row factories and repeated `Place` domain instantiations add avoidable frame work on Android.
4. **Cross-screen duplication**: Outgoing WebRTC audio/video call signaling is duplicated across Radar and Chat, fallback `CiphertextEnvelope` construction is repeated three times in Chat, and empty-state/header layouts are reimplemented per screen.
5. **Zero screen-level test coverage**: While domain, application use-cases, infrastructure adapters, utilities, and Zustand stores have 120 passing tests across 28 files, the route screens themselves have zero automated unit or component tests, making changes risky.

---

## Solution

Refactor all seven non-auth route files into thin Expo Router entry wrappers backed by **feature-colocated compound component modules** and **shared UI primitives**, guided by **Vercel Composition Patterns** and **Vercel React Best Practices**:

1. **Feature-Colocated Compound Modules**: Extract self-contained feature folders (`pairing`, `places`, `chat`, `radar`, `pinpoint`, `profile`, `app-shell`) containing:
   - A decoupled **Context Provider** exposing `{ state, actions, meta }` so child components never reach into Zustand, SQLite, or Supabase directly.
   - Focused **Compound Subcomponents** and **Explicit Variant Components** (eliminating giant tab ternaries and boolean create/edit flags).
   - **Pure Headless View-Model / Helper Modules** (payload formatting, geofence presence mapping, deep-link route parsing, call offer dispatch, fallback envelope building) that run directly in pure Node Vitest tests.
   - **Memoized List Row Components** (`MessageBubbleItem`, `PlaceCardItem`) with hoisted static JSX and stable primitive props.
2. **Performance Hygiene (Vercel React Best Practices)**:
   - Defer store reads (`getState()`) inside event handlers (`sendMessage`, `shareLocationPing`, `initiateCall`, `fitBothInView`) instead of subscribing at screen roots (`rerender-defer-reads`).
   - Parallelize independent startup fetches via `Promise.all` (`async-parallel`).
   - Pre-index icon metadata in a module-level `Map` (`js-index-maps`) and pre-build `Place` domain entities on load/save instead of instantiating classes inside telemetry render loops (`rerender-derived-state`).
   - Split monolithic `useEffect` hooks into single-purpose hooks (`useAuthBootstrap`, `useDeepLinkCoordinator`, `useGlobalSignalingBridge`, `useCallRingtoneController`) with primitive dependencies (`rerender-split-combined-hooks`, `rerender-dependencies`).
   - Leverage React 19 direct `ref` props without `forwardRef` (`react19-no-forwardref`).
3. **Lightweight Test Expansion**: Add Vitest unit tests for every extracted headless controller/helper alongside lightweight React component/hook tests for critical user flows (pairing state transitions, geofence presence derivation, chat fallback/call dispatch, deep-link routing).

---

## Commits

Each commit below is intentionally tiny, leaves the app runnable, passes TypeScript (`tsc --noEmit`), and keeps all existing and new Vitest specs green:

### Phase 1 — Test Tooling & Shared Primitives
1. **`test(ui): configure lightweight React component and hook test helpers in Vitest`**
   - Verify Vitest can render and test headless React hooks/components cleanly alongside pure Node suites without breaking existing SQLite/Native mocks. Add a minimal smoke test proving hook state transitions work in CI.
2. **`feat(ui): extract reusable ScreenHeader and EmptyStateCard compound primitives`**
   - Create generic, theme-tokenized `ScreenHeader` (supporting title, right-slot actions, and optional status badge slots via `children`) and `EmptyStateCard` primitives so screens stop duplicating header and unpaired/empty layouts. Add unit tests verifying slot rendering.
3. **`feat(calls): extract shared useInitiateCall hook for outgoing WebRTC call signaling`**
   - Deduplicate outgoing audio/video call creation and `sendCallSignal` dispatch currently duplicated between the Radar screen and Chat screen. Add Vitest specs covering caller profile fallback, audio vs video offer flags, and signaling dispatch.

### Phase 2 — Decompose Root App Shell (`_layout`)
4. **`refactor(app-shell): extract pure deep-link parser and unit tests`**
   - Move deep-link URL parsing (OAuth callback, logout, dev login, call simulation, pairing invite link construction) into a pure, framework-agnostic parser module and verify every deep-link variant with Vitest unit tests.
5. **`refactor(app-shell): extract useDeepLinkCoordinator and useAuthBootstrap hooks`**
   - Isolate session initialization, push token registration, and `Linking` event subscriptions from the root layout into dedicated single-responsibility hooks (`rerender-split-combined-hooks`), converting remaining relative dynamic imports to absolute `@/` aliases.
6. **`refactor(app-shell): extract useGlobalSignalingBridge and useCallRingtoneController hooks`**
   - Move Supabase pair room joining, peer profile exchange, incoming call signal handling, encrypted envelope arrival chimes/notifications, ACK handling, and ringtone playback effects out of the root layout into focused hooks, shrinking the root layout route to a clean provider & shell composition wrapper.

### Phase 3 — Decompose Profile & Pinpoint Screens
7. **`refactor(profile): extract useProfileIdentity controller hook and add unit tests`**
   - Isolate pair count loading, device ID acquisition, and sign-out confirmation flow from Profile JSX into a testable controller hook, parallelizing independent initial loads (`async-parallel`).
8. **`refactor(profile): extract ProfileHeroCard, MetricInfoCard, and slim profile route`**
   - Split Profile UI sections into composable card components using `ScreenHeader` and `DesignTokens`, keeping the Expo Router profile file under ~60 lines.
9. **`refactor(pinpoint): extract usePinpointController hook and floating HUD subcomponents`**
   - Extract map animation commands (`centerOnMarker`, `snapToMyGPS`), header bar, side FAB cluster, and bottom radius-selector card into `pinpoint` feature subcomponents + provider/hook, leaving the route wrapper thin.

### Phase 4 — Decompose Radar Screen (`index`)
10. **`refactor(radar): extract useRadarSyncEngine hook for signaling, boundary, and GPS lifecycle`**
    - Move Supabase location/gaze listeners, `BoundaryEventService` subscription, `HardwareLocationEngine` Android-throttled startup, and `useFocusEffect` sync (`Promise.all`) into a dedicated lifecycle hook with deferred telemetry reads inside callbacks (`rerender-defer-reads`).
11. **`refactor(radar): extract RadarMapCanvas, RadarHudOverlay, and UnbondedPromptCard`**
    - Split map canvas (geofence circles + memoized `UserMarker`/`PartnerMarker`), floating top bar + right camera controls, and unbonded onboarding card (using `useInitiateCall`) into composable `RadarView.*` compound components.
12. **`refactor(radar): wire thin radar route to RadarView compound components`**
    - Replace inline JSX and styles in the root Radar route with `RadarView.Provider`, `RadarView.Canvas`, `RadarView.Hud`, and `RadarView.BottomDeck`, cutting the route file to under ~80 lines.

### Phase 5 — Decompose Chat Screen (`chat`)
13. **`refactor(chat): deduplicate encrypted message and location-ping sending into pure helper + tests`**
    - Unify the three duplicated `CiphertextEnvelope` fallback creation blocks inside Chat into a single tested helper / `useChatComposer` controller so send/ping share one canonical persistence & broadcast pipeline.
14. **`refactor(chat): extract useChatKeyboardClearance and ChatProvider context`**
    - Isolate platform-specific iOS/Android keyboard event listeners and focus read-ACK syncing into a clean context provider exposing `{ state, actions, meta }` with derived booleans (`isPaired`, `hasMessages`, `canSend`).
15. **`refactor(chat): extract ChatHeader, memoized MessageBubbleItem, and ChatComposer`**
    - Replace inline `FlatList` `renderItem` closures with a `React.memo` `MessageBubbleItem`, isolate `ChatComposer` so typing/sending doesn't re-render the header or list unnecessarily, and replace `EmptyThreadView`/`UnpairedChatView` with explicit variant components using `EmptyStateCard`.
16. **`refactor(chat): assemble thin chat route via ChatView compound components`**
    - Compose the final Chat route strictly from `ChatView.Provider`, `ChatView.Header`, `ChatView.Thread`, and `ChatView.Composer`, reducing the route file to under ~80 lines.

### Phase 6 — Decompose Safe Places Screen (`places`)
17. **`refactor(places): extract pure place view-model mapper and O(1) icon index + unit tests`**
    - Pre-index `PLACE_ICONS` in a module-level `Map`, pre-build `Place` domain instances on load/save, and extract pure geofence presence derivation and category/icon filtering functions covered by Vitest unit tests.
18. **`refactor(places): extract PlacesProvider and memoized PlaceCardItem component`**
    - Lift SQLite CRUD operations (`loadPlaces`, `savePlace`, `deletePlace`), pinpoint store handoff, and live presence evaluation into `PlacesProvider`, and extract `PlaceCardItem` wrapped in `React.memo` + explicit `EmptyPlacesView`.
19. **`refactor(places): extract PlaceIconHub and PlaceRadiusSelector components`**
    - Isolate the horizontal category chip filter + scrollable icon grid and radius preset pills into focused, reusable subcomponents inside the `places` feature module.
20. **`refactor(places): extract PlaceEditorModal with explicit Create/Edit variant composition`**
    - Extract the Safe Place modal (map preview, pinpoint trigger, GPS snap, name input, `PlaceIconHub`, `PlaceRadiusSelector`) into a compound modal with explicit create/edit wrappers rather than inline conditional editing flags, reducing the Places route file to under ~80 lines.

### Phase 7 — Decompose Pairing Ceremony Screen (`pair`)
21. **`refactor(pairing): extract pure invite link builder & QR import validator + unit tests`**
    - Deduplicate `pairsync://pair?...` URL construction (previously repeated three times across share, copy, and QR display) and QR payload validation into pure tested utilities.
22. **`refactor(pairing): extract PairingProvider context and useRemoteQrImporter hook`**
    - Move Ed25519 key initialization, `PairDeviceUseCase`, pull-to-refresh re-entrancy locking, Realtime handshake subscription, unpair confirmation, and Photos/Files/Clipboard QR import handlers into `PairingProvider` and `useRemoteQrImporter`.
23. **`refactor(pairing): extract PairingMyCodeView and PairingScannerView variant components`**
    - Split the two tabs into explicit sibling variants (`PairingCeremony.MyCodeView` featuring pull-to-refresh QR card + spinner overlay + safety number + invite actions, and `PairingCeremony.ScannerView` featuring camera viewfinder + remote import card + paired status/rescan controls).
24. **`refactor(pairing): wire thin pair route and run full regression verification`**
    - Compose the Pairing route via `PairingCeremony.Provider`, `PairingCeremony.TabSwitcher`, and active tab variant (<80 lines), verify zero remaining monolithic style blocks in route files, run `tsc --noEmit` and full `npm test` suite.

---

## Decision Document

### Architectural Approach
- **Feature-Colocated Compound Modules**: UI features live in dedicated presentation feature modules organized by domain workflow (pairing, places, chat, radar, pinpoint, profile, app-shell). Route entry points act strictly as thin navigation wrappers that mount a feature's provider and layout composition, ensuring business logic and subviews stay modular and small.
- **Explicit State Context Interface**: Every multi-part feature exposes a typed context contract split cleanly into three namespaces: `state` (read-only derived values and display flags), `actions` (stable callbacks for mutations and navigation triggers), and `meta` (refs, status indicators, and loading/refreshing flags). Only the feature provider communicates with Zustand stores, application use cases, SQLite repositories, or Supabase channels; child components depend solely on this context interface.
- **Explicit Variants Over Boolean Prop Flags**: Instead of passing mode booleans (`isEditing`, `isMyCodeTab`, `isVideo`) down multi-purpose blocks, features render distinct variant components (such as dedicated create vs edit modal headers/defaults, separate QR display vs scanner views, and dedicated unpaired vs active thread views) that compose shared structural slots via `children`.
- **Clean Architecture Dependency Direction**: Extracted controllers and view helpers strictly obey dependency inversion. Domain entities and application use cases remain untouched by React or presentation concepts; presentation helpers accept ports or repositories via parameters or dependency factories so they remain instantiable in Node.

### Key Module & Interface Decisions
- **Outgoing Call Initiation Service/Hook**: Exposes a unified action accepting partner identity metadata and a video-mode flag, internally resolving local caller identity, generating a call identifier in the call store, and dispatching the WebRTC offer signal.
- **Deep-Link Parsing Contract**: Pure parser accepts an incoming URL string and returns a discriminated union of recognized link intents (authentication redirect, sign-out, dev sign-in, simulated call start/end, or pairing invite parameters) or null when unrecognized, keeping side effects out of parsing.
- **Chat Message & Ping Dispatcher**: Single unified send path handling both primary encrypted use-case execution and local envelope persistence fallback, guaranteeing identical message item formatting, timestamps, and store updates for text messages and live location pings.
- **Safe Place View-Model Contract**: Separates immutable persisted place metadata and its pre-constructed domain boundary object from dynamic peer proximity evaluation so telemetry updates perform lightweight containment checks rather than repeated object allocation.
- **Pull-to-Refresh Guarding**: Pairing payload rotation maintains a non-rendering lock reference alongside a visual refreshing state flag and a brief minimum display window so manual pull-to-refresh reliably shows the overlay spinner without destabilizing screen focus effect dependencies.

### Performance & React 19 Decisions
- **Deferred Telemetry Reads**: Action callbacks read point-in-time coordinates, telemetry snapshots, or account metadata lazily at invocation time rather than subscribing component trees to continuous GPS or message updates.
- **Memoized List Rows**: Messaging threads and geofence lists render dedicated `React.memo` row components receiving primitive props and stable handlers, preventing list-wide re-renders when unrelated UI state (such as composer text or modal inputs) changes.
- **React 19 Conventions**: Components accept `ref` directly as a standard prop where needed and avoid legacy `forwardRef` wrappers.

---

## Testing Decisions

### Philosophy
- **Test External Behavior, Not Implementation Details**: Tests verify observable outputs, returned state/actions, invoked port contracts, and rendered UI states rather than asserting internal hook call counts, CSS properties, or private helper invocations.
- **In-Memory Fakes Over Heavy Mocking**: Continue the codebase standard of testing pure helpers, parsers, and use cases with real domain objects and lightweight in-memory repository/signaling fakes whenever possible.

### Modules Targeted for Testing
1. **Deep-Link Intent Parser**: Verify parsing of OAuth redirects, logout links, dev login triggers, audio/video call simulation URLs, valid/malformed pairing invite URLs, and unknown URLs.
2. **Outgoing Call Initiation Hook/Action**: Verify correct caller name/avatar resolution, audio vs video offer signaling payload, and interaction with call state store.
3. **Chat Envelope & Fallback Send Helper**: Verify successful primary use-case dispatch, fallback local persistence + signaling broadcast on use-case absence/error, and location ping formatting with/without acquired GPS coordinates.
4. **Pairing Invite URL Builder & Remote Payload Guard**: Verify canonical `pairsync://pair` query encoding/decoding roundtrips and re-entrancy protection during refresh.
5. **Safe Places View-Model & Icon Lookup**: Verify boundary containment recalculation when peer coordinates enter/exit a zone, icon category filtering, and $O(1)$ icon metadata fallback.
6. **Lightweight Component / Hook Behavior Checks**: Verify critical UI variant transitions (such as tab switching between QR code and scanner, empty/unpaired placeholders vs active views, and refresh loading overlay visibility).

### Prior Art in Codebase
- Existing Vitest suites for domain state machines, application use cases (`pair-device.usecase.test.ts`, `send-message.usecase.test.ts`), presentation stores (`chat-store.test.ts`, `pair-store.test.ts`, `pinpoint-store.test.ts`), and pure presentation utilities (`radar.test.ts`, `safety-number.test.ts`, `qr-matrix.test.ts`).

---

## Out of Scope

- Refactoring `src/app/auth/` (explicitly excluded per user request).
- Modifying internal logic or Clean Architecture boundaries of `src/domain/`, `src/application/`, or `src/infrastructure/` (except where minor read-only helpers or exported factories support existing use cases cleanly).
- Changing visual styling, color tokens, spacing, or navigation behavior (already centralized via `DesignTokens` and `@/` path aliases).
- Introducing new third-party state management, navigation libraries, or WebRTC/TURN infrastructure changes (WebRTC/Coturn fixes remain a separate tracked effort).

---

## Further Notes

- Executing this refactor in the 24 tiny commits above ensures every route in `src/app/` shrinks from 320–1,345 lines down to a clean ~50–100 line declarative wrapper, while maintaining green `tsc --noEmit` and `npm test` checks after every single commit.
- Note for Step 8 (GitHub Issue): Once `gh` CLI is installed/authenticated (or by copying the sections above into GitHub), this document maps 1-to-1 to the GitHub Issue template.
