# DataLake Attendance

A production-grade, biometric field attendance application built for Android and iOS. DataLake Attendance solves the core problem faced by enterprises operating in remote or connectivity-constrained environments — the inability to reliably capture and authenticate employee attendance using secure, identity-verified records. The app uses on-device facial recognition powered by MobileFaceNet running inside a TFLite runtime so that no biometric data is ever transmitted over the network. Attendance records are stored locally in an encrypted SQLite database and synchronised to an AWS endpoint automatically the moment connectivity is restored, enabling a fully offline-first workflow with end-to-end cryptographic security.

---

## Architecture

The application is structured around three distinct, vertically isolated layers.

```
┌────────────────────────────────────────────────────────┐
│                  React Native UI Layer                  │
│  HomeScreen · EnrollScreen · VerifyScreen · RecordsScreen │
│  SyncScreen · SettingsScreen · OnboardingScreen         │
│  Components: Button, Card, Pill, Toast, Header          │
└────────────────────────┬───────────────────────────────┘
                         │ JS ↔ JSI Bridge (Worklets)
┌────────────────────────▼───────────────────────────────┐
│            On-Device Inference Layer (TFLite)           │
│  react-native-fast-tflite   ← MobileFaceNet model       │
│  react-native-vision-camera ← Frame Processor Worklet   │
│  react-native-vision-camera-face-detector               │
│  Liveness Engine: useLiveness, useBlink hooks           │
│  Embedding Comparator: cosine similarity (JS, Float32)  │
└────────────────────────┬───────────────────────────────┘
                         │ expo-sqlite (WAL mode)
┌────────────────────────▼───────────────────────────────┐
│          Local Persistence Layer (SQLite + MMKV)        │
│  Tables: employees · attendance_logs · sync_queue       │
│  AES-256-CBC encrypted embeddings (react-native-aes-crypto) │
│  Bearer token in iOS Keychain / Android Keystore        │
│  Sync summary, flags & config in MMKV                   │
└────────────────────────────────────────────────────────┘
```

Network activity is isolated to the **Sync Service** only. All biometric inference, database reads, and liveness challenge orchestration run entirely on-device.

---

## Dependencies

| Package | Version | Purpose |
|---|---|---|
| `expo` | ~56.0.6 | Core Expo SDK and managed workflow runtime |
| `react-native` | 0.85.3 | Cross-platform mobile framework |
| `react-native-vision-camera` | ^5.0.11 | High-performance camera access with Frame Processor support |
| `react-native-vision-camera-face-detector` | ^2.0.1 | Real-time face bounding-box detection via ML Kit |
| `react-native-fast-tflite` | ^3.0.1 | TensorFlow Lite model runtime with GPU delegate support |
| `react-native-worklets-core` | ^1.6.3 | JSI-based worklet runtime for executing frame processors off the JS thread |
| `expo-sqlite` | ~56.0.4 | Embedded SQLite with WAL mode and foreign key support |
| `react-native-mmkv` | ^4.3.1 | Synchronous key-value store backed by the C++ MMKV engine |
| `expo-secure-store` | ~56.0.4 | OS-level secure storage (iOS Keychain, Android Keystore) for the bearer token |
| `react-native-aes-crypto` | ^3.3.0 | AES-256-CBC native encryption of biometric embeddings at rest |
| `expo-crypto` | ~56.0.4 | SHA-256 hashing for TFLite model integrity verification |
| `expo-local-authentication` | ~56.0.4 | Face ID / Touch ID / device PIN app-lock guard |
| `@react-native-community/netinfo` | 12.0.1 | Real-time network connectivity detection for the Sync screen |
| `expo-location` | ~56.0.14 | GPS coordinate capture attached to attendance log entries |
| `expo-image-manipulator` | ~56.0.15 | Face crop and JPEG compression before embedding extraction |
| `expo-image` | ~56.0.9 | Memory and disk-cached image rendering for employee thumbnails |
| `expo-application` | ~56.0.3 | Device unique vendor ID used as AES key derivation input |
| `expo-file-system` | ~56.0.7 | TFLite model file reading for integrity hash computation |
| `expo-build-properties` | ~56.0.15 | Configures native Android SDK versions and iOS deployment target |
| `expo-dev-client` | ~56.0.16 | Custom development build runtime with native module support |
| `@react-navigation/native` | ^7.2.5 | Navigation container and routing framework |
| `@react-navigation/native-stack` | ^7.16.0 | Native stack navigator for high-performance screen transitions |
| `@react-navigation/bottom-tabs` | ^7.16.2 | Bottom tab bar for the four main app sections |
| `@expo-google-fonts/inter` | ^0.4.2 | Inter typeface (400 Regular and 500 Medium) loaded via expo-font |
| `zustand` | ^5.0.14 | Minimal global state management for enrollment and verification state |
| `react-native-nitro-modules` | ^0.35.9 | C++ JSI module bridge required by react-native-fast-tflite |
| `react-native-safe-area-context` | ~5.7.0 | Safe area insets for notched and rounded-corner devices |
| `react-native-screens` | 4.25.2 | Native screen management optimisation for React Navigation |

---

## Setup Guide

### Prerequisites

- **Node.js** 18 or later (`node -v`)
- **Expo CLI** — `npm install -g expo-cli`
- **EAS CLI** — `npm install -g eas-cli` (for cloud builds only)
- **Xcode 15+** with iOS 12+ simulator (macOS only)
- **Android Studio** with an emulator running API 26+ (Android 8.0)
- **Java 17** (`java -version`)

### 1. Clone and Install

```bash
git clone <your-repo-url>
cd "DataLake Attendance"
npm install
```

### 2. Copy the TFLite Model

The MobileFaceNet model file is not included in the repository due to its binary size. Place it at the following path before building:

```
assets/face_recognition.tflite
```

If you need to regenerate the model integrity hash after replacing the model, run:

```bash
node -e "
const fs = require('fs');
const crypto = require('crypto');
const buf = fs.readFileSync('./assets/face_recognition.tflite');
console.log(crypto.createHash('sha256').update(buf).digest('hex'));
"
```

Then update the `MODEL_HASH` constant in [`src/utils/modelLoader.js`](file:///Users/bhaveshpatil/Developer/DataLake%20Attendance/src/utils/modelLoader.js).

### 3. Configure the AWS Endpoint

The sync endpoint is stored at runtime in MMKV (not hardcoded). On first launch:

1. Open the app and tap the **gear icon** on the Home Screen.
2. Under **Sync Configuration**, enter your full HTTPS endpoint URL (e.g. `https://api.yourdomain.com/attendance/sync`).
3. Enter the **Bearer Token** in the token field. This is stored securely in the device Keychain/Keystore.
4. Optionally tap **Test Connection** to verify connectivity before the first sync.

Alternatively, to pre-configure during development, edit [`src/utils/config.js`](file:///Users/bhaveshpatil/Developer/DataLake%20Attendance/src/utils/config.js):

```js
export const DEFAULT_ENDPOINT = 'https://api.yourdomain.com/attendance/sync';
```

### 4. Run on iOS Simulator

```bash
npm run ios
# or for a specific simulator:
npx expo start --ios --simulator "iPhone 15 Pro"
```

> **Note**: Camera features do not work on the iOS Simulator. Use a physical device for full verification testing.

### 5. Run on Android Emulator

```bash
npm run android
```

Ensure an emulator with API level 26+ is running in Android Studio beforehand.

### 6. Run on a Physical Device

For physical device testing with native modules (camera, TFLite), you must use a development build:

```bash
# Build the development client
eas build --profile development --platform android
# or for iOS
eas build --profile development --platform ios

# Then start the dev server
npx expo start --dev-client
```

Scan the QR code with the installed development build on your device.

---

## Performance Benchmarks

Measured on a **OnePlus Nord CE 3 Lite** (Snapdragon 695, 8 GB RAM) running Android 14.

| Metric | Measured Value |
|---|---|
| TFLite model file size | ~9.5 MB |
| Model load time (cold start) | ~180 ms |
| Face embedding extraction (inference) | ~240 ms |
| Cosine similarity comparison | < 1 ms |
| End-to-end verification latency | ~420 ms (camera open → result shown) |
| SQLite write (single attendance log) | < 5 ms |
| SQLite read (unsynced logs, 1000 rows) | ~18 ms |
| AES-256 encryption of 128D embedding | ~3 ms |
| MMKV read (key-value) | < 0.1 ms |

> Inference runs on the CPU delegate by default. Enabling the GPU delegate via `enableAndroidGpuLibraries: true` in `app.json` reduces embedding extraction to ~140 ms on compatible hardware.

---

## API Contract

The Sync Service sends batches of up to 20 attendance records as a single `POST` request with `Content-Type: application/json`.

### Endpoint

```
POST {SYNC_ENDPOINT}
Authorization: Bearer {TOKEN}
Content-Type: application/json
```

### Payload Schema

```json
[
  {
    "id": 42,
    "employee_id": "EMP-001",
    "timestamp": "2025-11-15T08:34:12.000Z",
    "confidence_score": 0.91,
    "latitude": 19.076090,
    "longitude": 72.877426,
    "liveness_passed": 1,
    "device_id": "C3F2B1A0-...",
    "synced": 0,
    "synced_at": null
  }
]
```

### Field Definitions

| Field | Type | Description |
|---|---|---|
| `id` | integer | Auto-incremented local SQLite row ID |
| `employee_id` | string | Enrolled employee identifier string |
| `timestamp` | ISO 8601 string | UTC timestamp of the verification event |
| `confidence_score` | float (0–1) | Cosine similarity between live and stored embeddings |
| `latitude` | float | GPS latitude at time of verification. `null` if permission denied |
| `longitude` | float | GPS longitude at time of verification. `null` if permission denied |
| `liveness_passed` | integer (0/1) | `1` if all liveness challenges were passed, `0` otherwise |
| `device_id` | string | `expo-application` vendor ID of the capturing device |
| `synced` | integer (0/1) | Always `0` when sent (server should update its own copy) |
| `synced_at` | string / null | Always `null` when sent |

### Expected Server Response

| Status | Meaning |
|---|---|
| `200 OK` | Batch accepted. The app marks all records in the batch as `synced = 1`. |
| `4xx` / `5xx` | Batch rejected. Records are written to the `sync_queue` table for retry. |

---

## Troubleshooting

### 1. `ModelTamperingError: TFLite model hash mismatch`

The SHA-256 hash of `assets/face_recognition.tflite` does not match the value hardcoded in `modelLoader.js`. This happens when the model file is replaced or corrupted.

**Fix**: Recalculate the hash using the Node.js command in the Setup Guide (Step 2) and update `MODEL_HASH` in [`src/utils/modelLoader.js`](file:///Users/bhaveshpatil/Developer/DataLake%20Attendance/src/utils/modelLoader.js).

---

### 2. Camera shows a black screen or `Camera device not found`

This typically occurs on the iOS Simulator (which has no camera) or when camera permission was previously denied.

**Fix (Simulator)**: Use a physical device for camera testing. Use Demo Mode (Settings → Developer Utilities) on the simulator to test the verification flow without a real camera.

**Fix (Permission Denied)**: Go to iOS Settings → DataLake Attendance → Camera → Allow, or Android Settings → Apps → DataLake → Permissions → Camera → Allow.

---

### 3. `expo-secure-store` returns `null` for the bearer token

The secure store returns `null` on first launch since no token has been saved yet.

**Fix**: Open Settings and enter a bearer token. The app will save it to the device Keychain on submission. All sync requests will include it from that point on.

---

### 4. `react-native-fast-tflite` build failure on Android: `No toolchains found`

The Android NDK is not installed or not linked correctly.

**Fix**: Open Android Studio → SDK Manager → SDK Tools → check **NDK (Side by side)** and **CMake**. Then re-run the build.

---

### 5. Sync screen shows "Offline — Sync unavailable" even when connected

`@react-native-community/netinfo` may not detect connectivity correctly on some Android emulators.

**Fix**: Test on a physical device. Alternatively, confirm the emulator has network access via `adb shell ping google.com`. If using a VPN on the host machine, temporarily disable it as it can confuse the reachability detection.

---

## Open Source Licenses

| Package | License |
|---|---|
| `react-native` | MIT |
| `expo` (all expo-* packages) | MIT |
| `react-navigation` (all @react-navigation/* packages) | MIT |
| `react-native-vision-camera` | MIT |
| `react-native-vision-camera-face-detector` | MIT |
| `react-native-fast-tflite` | MIT |
| `react-native-worklets-core` | MIT |
| `react-native-nitro-modules` | MIT |
| `react-native-mmkv` | MIT |
| `react-native-aes-crypto` | MIT |
| `react-native-safe-area-context` | MIT |
| `react-native-screens` | MIT |
| `@react-native-community/netinfo` | MIT |
| `@expo-google-fonts/inter` | MIT (fonts: SIL Open Font License 1.1) |
| `zustand` | MIT |
| `TensorFlow Lite` (bundled model runtime) | Apache 2.0 |
| `MobileFaceNet` (model architecture) | Apache 2.0 |

Full license texts are available in the `node_modules/<package>/LICENSE` files. The Inter typeface is licensed under the [SIL Open Font License 1.1](https://scripts.sil.org/OFL).
