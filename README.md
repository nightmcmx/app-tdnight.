# TDNight (iOS)

**TDNight** is an open-source, local-first personal organization, task management, and productivity app for iOS built with **React**, **TypeScript**, and **Capacitor**. 

Designed for low cognitive load and offline-first reliability, TDNight pairs a native-feeling iOS interface with an automated cloud CI/CD pipeline that compiles sideloadable `.ipa` builds without requiring local macOS hardware.

## Key Features

- **Mac-Free iOS CI/CD Pipeline:** Automated GitHub Actions + CocoaPods workflow that builds unsigned `.ipa` artifacts in the cloud, ready for installation via **SideStore**, **AltStore**, or **TrollStore**.
- **Privacy & Local-First Storage:** Offline task and note persistence backed by iOS Keychain security—no mandatory cloud accounts or paywalls.
- **Native iOS Integrations:** Support for home-screen widgets, voice-note capture, and Google Calendar synchronization.
- **Unified Productivity Hub:** Combines daily task tracking, scheduling, and multi-chat AI assistant workflows in one workspace.
- **Cross-Platform Ecosystem:** Designed alongside its desktop companion, [`tdnight-desk`](https://github.com/nightmcmx/tdnight-desk).

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Native Bridge & Runtime:** Capacitor, Swift (iOS Widgets & Keychain extensions), CocoaPods
- **CI/CD:** GitHub Actions (macOS runners for headless Xcode builds)

## Building & Sideloading

### Automated Cloud Build (No Mac Required)
1. Fork this repository.
2. Navigate to the **Actions** tab and trigger the **Build iOS App** workflow.
3. Download the generated unsigned `.ipa` artifact once the build completes.
4. Sign and install the `.ipa` on your device using **SideStore**, **AltStore**, or **TrollStore**.

### Local Web Development
```bash
npm install
npm run dev
