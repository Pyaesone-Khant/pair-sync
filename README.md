# Pair Sync

**Pair Sync** is a privacy-first, local-first mobile application built with React Native and Expo for **real-time presence, adaptive location sync, end-to-end encrypted messaging, and peer-to-peer audio/video calling** between two paired personal devices.

> **Version:** `1.0.1` · **Platforms:** iOS & Android (`com.pairsync.app`)

---

## Key Features

- **1-to-1 Pairing Ceremony**: Establish an exclusive bidirectional **Pair** between two devices via QR code scan, QR photo import, or `pairsync://` deep link using locally generated **Device Keypairs**.
- **Live Radar Viewport**: Real-time peer location, battery level, charging state, and motion activity (`Stationary State` / `Transit State` / `Live Viewing`) with smooth coordinate interpolation.
- **Safe Places & Autonomous Boundary Events**: Create local geofenced **Places** with precision pinpoint selection and receive arrival/departure alerts evaluated on-device.
- **Zero-Knowledge Encrypted Chat**:
  - End-to-end encrypted **Ciphertext Envelopes** persisted in an on-device SQLite **Local Store** and routed through a transient Supabase **Blind Relay**.
  - Delivery & read receipts (`pending` → `sent` → `delivered` → `read`), unread counters, and layout-aware smart auto-scroll.
  - **Encrypted Mini-Map Location Cards**: Share GPS-locked live location cards with auto-resolved Safe Place or reverse-geocoded street titles, optional personal notes, and one-tap **View on Radar** or **Apple/Google Maps** navigation.
- **Peer-to-Peer WebRTC Audio & Video Calls**: Direct P2P voice and video **Call Sessions** rendered via native `RTCView` with Picture-in-Picture self-view, instant camera flip, and icon-only in-call controls.
- **Hybrid Identity**: Authenticated **Account** via Supabase (Google OAuth) paired with hardware-backed local cryptographic keys in `expo-secure-store`.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Expo (`~58`), Expo Router (Typed Routes), React Native (`0.88`), React (`19.3`), TypeScript (`~6.0`) |
| **State & Persistence** | Zustand (`^5.0`), TanStack React Query (`^5.67`), Drizzle ORM (`^0.40`), `expo-sqlite`, `expo-secure-store` |
| **Maps & Sensors** | `react-native-maps`, `expo-location`, `expo-battery`, `expo-camera`, `expo-task-manager` |
| **Realtime & Calling** | `@supabase/supabase-js` (Realtime Signaling), `react-native-webrtc` (`124.0.8`), `expo-audio`, `expo-notifications` |
| **Testing** | Vitest (`^3.0`) with Node in-memory SQLite (`node:sqlite`) and lightweight React 19 virtual DOM helpers |

---

## Architecture

Pair Sync follows **Clean Architecture** with strict dependency inversion — inner layers (`domain`) have zero framework or native dependencies and remain 100% unit-testable in pure Node/TypeScript.

```text
src/
├── app/                     # Expo Router screens & tab layouts (index, chat, places, pair, profile, pinpoint)
├── constants/               # DesignTokens theme palette, typography, spacing, and radii
├── domain/                  # Pure business entities, value objects, state machines, and codecs
│   ├── auth/                # Account entity
│   ├── location/            # LocationTrackingStateMachine
│   ├── messaging/           # CiphertextEnvelope & LocationSharePayload E2EE codec
│   ├── pairing/             # Pair entity & bond invariants
│   └── places/              # Place entity (Haversine geofence) & BoundaryEvent
├── application/             # Use cases, application services, and infrastructure ports
│   ├── ports/               # Repository, Auth, Notification, and Signaling interfaces
│   ├── services/            # BoundaryEventService, location-share-resolver
│   └── use-cases/           # PairDevice, SendMessage, ReceiveMessage, ProcessIncomingLocation
├── infrastructure/          # Concrete native & network adapters
│   ├── audio/               # Ringtone & sound service
│   ├── auth/                # Supabase OAuth adapter
│   ├── database/            # Drizzle ORM schema & SQLite client/repositories
│   ├── location/            # HardwareLocationEngine & ExpoLocationSnapshotGateway
│   ├── network/             # SupabaseSignalingChannel & WebRTC engine
│   ├── notifications/       # ExpoNotificationService
│   └── security/            # Hardware keystore / secure storage
└── presentation/            # UI components, feature modules, hooks, and Zustand micro-stores
    ├── components/          # Shared UI primitives, CallModal, FloatingTabBar, map markers
    ├── features/            # Compound feature modules (app-shell, chat, pairing, pinpoint, places, profile, radar)
    ├── hooks/               # WebRTC & call orchestration hooks
    ├── stores/              # Isolated Zustand stores (auth, call, chat, location, pair, pinpoint)
    └── utils/               # Coordinate interpolation, QR matrix, radar math, safety numbers
```

### Architecture & Domain Documentation
- **Domain Glossary**: [`CONTEXT.md`](./CONTEXT.md) — Canonical project terminology (`Pair`, `Peer`, `Place`, `Ciphertext Envelope`, `Blind Relay`, etc.).
- **Engineering Standards & Device Playbook**: [`AGENTS.md`](./AGENTS.md) — Clean Architecture rules, TDD workflow, WebRTC pin rules, and hardware deployment steps.
- **Architecture Decision Records**: [`docs/adr/`](./docs/adr/) — ADRs `0001` through `0010`.

---

## Getting Started

### Prerequisites
- **Node.js** `22+` and `npm`
- **iOS**: macOS with Xcode & CocoaPods
- **Android**: Android Studio, JDK 17+, Android SDK & `adb`

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and populate your project credentials:

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your-google-maps-api-key
```

---

## Development & Testing

```bash
# Run the full Vitest unit & integration test suite
npm test

# Run tests in watch mode
npm run test:watch

# Strict TypeScript typechecking
npx tsc --noEmit

# Start Expo Metro dev server
npm start
```

---

## Building Standalone Release Apps (Physical Devices)

For physical hardware testing, compile standalone **Release** builds so Hermes bytecode (`index.android.bundle`) and iOS assets (`main.jsbundle`) are pre-bundled without requiring a live Metro connection.

### Android

```bash
cd android && ./gradlew --no-daemon assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -n com.pairsync.app/.MainActivity
```

### iOS

```bash
cd ios && xcodebuild \
  -workspace PairSync.xcworkspace \
  -scheme PairSync \
  -configuration Release \
  -destination 'id=<YOUR_DEVICE_UDID>' \
  -allowProvisioningUpdates

xcrun devicectl device install app \
  --device <YOUR_DEVICE_UDID> \
  <PATH_TO_DERIVED_DATA>/Build/Products/Release-iphoneos/PairSync.app

xcrun devicectl device process launch \
  --device <YOUR_DEVICE_UDID> \
  com.pairsync.app
```

> **WebRTC Dependency Note**: Keep `react-native-webrtc` pinned at `124.0.8` (`JitsiWebRTC ~> 124.0.2` on iOS). See [`AGENTS.md`](./AGENTS.md) for details.
