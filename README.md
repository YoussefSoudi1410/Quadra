<div align="center">

<img src="public/icon.svg" alt="QUADRA Logo" width="88" height="88" />

# QUADRA

**Cross-Platform Numerical Analysis Workbench**

Root finding, numerical integration, polynomial interpolation, and ordinary differential equation solvers — with live math preview, exact symbolic differentiation, step-by-step iteration tables, and interactive plotting.

![Web & PWA](https://img.shields.io/badge/Web%20%26%20PWA-React%2019%20%2B%20Vite-3b82f6?style=flat-square)
![Windows](https://img.shields.io/badge/Desktop-Electron%20Windows-0ea5e9?style=flat-square)
![Android](https://img.shields.io/badge/Android-Kotlin%20%2B%20Compose-7c3aed?style=flat-square)
![Methods](https://img.shields.io/badge/Solvers-14%20Methods-10b981?style=flat-square)
![Offline](https://img.shields.io/badge/Mode-Offline%20First-64748b?style=flat-square)
[![Build Android APK](https://github.com/YoussefSoudi1410/Quadra/actions/workflows/build-android-apk.yml/badge.svg)](https://github.com/YoussefSoudi1410/Quadra/actions/workflows/build-android-apk.yml)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg?style=flat-square)](LICENSE)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Supported Numerical Methods (14)](#supported-numerical-methods-14)
- [Math Expression Syntax](#math-expression-syntax)
- [Platforms & Quick Start](#platforms--quick-start)
  - [1. Web App & Offline PWA](#1-web-app--offline-pwa)
  - [2. Windows Desktop (Electron)](#2-windows-desktop-electron)
  - [3. Native Android (Kotlin + Jetpack Compose)](#3-native-android-kotlin--jetpack-compose)
  - [4. Android via Capacitor (Optional)](#4-android-via-capacitor-optional)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Scripts Reference](#scripts-reference)
- [Platform Guides](#platform-guides)
- [License](#license)
- [ملخص سريع بالعربية](#ملخص-سريع-بالعربية)

---

## Overview

**QUADRA** is a unified numerical analysis workspace available across **three targets** from a single repository:

| Platform | Implementation | Offline | Output |
| :--- | :--- | :---: | :--- |
| **Web & Mobile Browser (PWA)** | React 19 + TypeScript + Vite + KaTeX | Yes | Installable web app |
| **Windows Desktop** | Electron wrapper around the React workbench | Yes | `QUADRA.exe` & `QUADRA-Setup.exe` |
| **Android (Native)** | Standalone Kotlin + Jetpack Compose (`quadra-android/`) — **zero WebView** | Yes | `QUADRA-debug.apk` |

Every target implements the same **14 numerical method entry points** with matching validation rules, error handling, compensated summation, and exact symbolic differentiation.

---

## Key Features

- **14 Complete Numerical Solvers** across Root Finding, Integration, Interpolation, and ODEs.
- **Safe Expression Parser & Symbolic Differentiation** — supports implicit multiplication (`2x`, `pix`, `2(x+1)`), scientific notation (`1e-6`), automatic `f'(x)` derivation for Newton-Raphson, and contraction slope checking (`|g'(x₀)| < 1`) for Fixed-Point iteration.
- **Live Math Preview & Typesetting** — KaTeX-rendered formulas on web/desktop and clean formatted expressions on Android.
- **Interactive Plotting** — pan and pinch-to-zoom graphs displaying roots, cobweb diagrams, shaded integration strips, interpolating polynomials, data nodes, and ODE trajectories vs. exact solutions.
- **Step-by-Step Tables** — scrollable monospace iteration tables showing every intermediate value, slope, weight, and error metric.
- **Compensated Summation** — Neumaier `fsum` accumulation for high numerical stability in composite quadrature rules.
- **Built-in Formula Reference & Presets** — ready-to-run examples, variable definitions, algorithm steps, convergence conditions, advantages, and limitations for every method.
- **History, Favorites & Local Settings** — saved locally (`localStorage` on web, `%APPDATA%\QUADRA` on Windows, `SharedPreferences` on Android) with dark/light theme support.
- **Export & Share** — PDF report export on web/desktop (`jspdf`) and native Android share sheet (`ACTION_SEND`).

---

## Supported Numerical Methods (14)

### Root Finding (4)

| Method | ID | Formula | Convergence / Notes |
| :--- | :--- | :--- | :--- |
| **Bisection Method** | `bisection` | $c = \frac{a+b}{2}$ | Guaranteed linear convergence when $f(a)\cdot f(b) \le 0$ |
| **Newton-Raphson** | `newton_raphson` | $x_{n+1} = x_n - \frac{f(x_n)}{f'(x_n)}$ | Quadratic; computes exact symbolic $f'(x)$ automatically |
| **Secant Method** | `secant` | $x_{n+1} = x_n - f(x_n)\frac{x_n-x_{n-1}}{f(x_n)-f(x_{n-1})}$ | Superlinear ($\phi \approx 1.618$); derivative-free |
| **Fixed-Point Iteration** | `fixed_point` | $x_{n+1} = g(x_n)$ | Checks $|g'(x_0)| < 1$ symbolically; includes cobweb plot |

### Numerical Integration (5)

| Method | ID | Order | Notes |
| :--- | :--- | :--- | :--- |
| **Trapezoidal Rule** | `trapezoidal` | $O(h^2)$ | Works for any integer $n \ge 1$ |
| **Simpson's 1/3 Rule** | `simpson_13` | $O(h^4)$ | Requires even $n$ |
| **Simpson's 3/8 Rule** | `simpson_38` | $O(h^4)$ | Requires $n$ divisible by $3$ |
| **Simpson's Rule (Auto)** | `simpson` | $O(h^4)$ | Auto-selects 1/3, 3/8, or combined $(n-3)\cdot\frac{1}{3} + 3\cdot\frac{3}{8}$ for any $n \ge 2$ |
| **Simpson Diagnostic Report** | `simpson_report` | $O(h^4)$ | Tests eligibility of 1/3 and 3/8, explains verdicts, and compares results |

### Polynomial Interpolation (2)

| Method | ID | Notes |
| :--- | :--- | :--- |
| **Lagrange Interpolation** | `lagrange` | Builds explicit basis polynomials $L_i(x)$ and evaluates $P(x_{\text{eval}})$ |
| **Newton Divided Differences** | `newton_divided` | Triangular divided-difference table with nested Horner evaluation |

### Ordinary Differential Equations (3)

| Method | ID | Order | Notes |
| :--- | :--- | :--- | :--- |
| **Euler's Method** | `euler` | $O(h)$ | Explicit tangent stepping; optional exact solution error column |
| **Modified Euler (Heun)** | `modified_euler` | $O(h^2)$ | Predictor-corrector slope averaging |
| **Runge-Kutta 4th Order (RK4)** | `runge_kutta4` | $O(h^4)$ | Classic four-slope high-accuracy integrator |

---

## Math Expression Syntax

| Category | Examples |
| :--- | :--- |
| **Operators** | `+`, `-`, `*`, `/`, `^` (power) |
| **Implicit multiplication** | `2x`, `3sin(x)`, `x(x+1)`, `pix` |
| **Scientific notation** | `1e-6`, `2.5e3`, `1.0E-8` |
| **Constants** | `pi`, `e` |
| **Functions** | `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sinh`, `cosh`, `tanh`, `exp`, `ln`, `log`, `sqrt`, `abs` |
| **Variables** | `x` (root finding & integration), `x` and `y` (ODEs $y' = f(x, y)$) |

---

## Platforms & Quick Start

### 1. Web App & Offline PWA

**Requirements:** Node.js LTS (18+ recommended).

```bash
# Clone the repository
git clone https://github.com/YoussefSoudi1410/Quadra.git
cd Quadra

# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev

# Type-check
npm run lint

# Run the solver unit tests
npm test

# Build production bundle (with PWA service worker & manifest)
npm run build

# Preview production build locally
npm run preview
```

---

### 2. Windows Desktop (Electron)

Produces both a portable executable and an installer:
- `release\QUADRA.exe` — portable standalone app (no installation required).
- `release\QUADRA-Setup.exe` — Windows installer with desktop and Start Menu shortcuts.

**Quick build (Windows):**

1. Install **Node.js LTS** from [nodejs.org](https://nodejs.org).
2. Double-click **`build-windows.bat`** in the repository root.
3. Wait for the build to finish — the `release\` folder opens automatically.

To run the desktop app in development mode without building an `.exe`, double-click **`run-dev.bat`**.

User data, history, and settings are persisted in `%APPDATA%\QUADRA`.

> Detailed Arabic guide: [`README_WINDOWS.md`](README_WINDOWS.md)

---

### 3. Native Android (Kotlin + Jetpack Compose)

The `quadra-android/` directory is a **fully standalone native Android app** written in Kotlin and Jetpack Compose with Material 3 — **no WebView, no JavaScript, and no external math libraries**.

**Build Specifications:**
- **Gradle:** `8.10.2` · **AGP:** `8.7.3` · **Kotlin:** `2.1.0` · **JDK:** `17`
- **SDK:** `compileSdk 35` · `targetSdk 35` · `minSdk 26` (Android 8.0+)
- **UI:** Jetpack Compose BOM `2024.12.01` + Material 3

#### Option A — Cloud Build via GitHub Actions (No Android Studio Required)

This repository includes `.github/workflows/build-android-apk.yml`, which automatically builds the APK on GitHub servers (`ubuntu-24.04`) whenever `quadra-android/` changes or when triggered manually.

1. Open the [**Actions** tab](https://github.com/YoussefSoudi1410/Quadra/actions/workflows/build-android-apk.yml) on GitHub.
2. Select **Build QUADRA Android APK (Kotlin)** (or click **Run workflow**).
3. After the build completes (~3–5 minutes), scroll to **Artifacts** and download **`QUADRA-Android-Kotlin-APK`**.
4. Extract and install **`QUADRA-debug.apk`** on your Android device.

#### Option B — Local Build via Android Studio

1. Open **Android Studio** (Ladybug / 2024.2+ with JDK 17).
2. Choose **File → Open...** and select the **`quadra-android/`** folder (not the repo root).
3. Wait for **Gradle Sync** to finish.
4. Click **Run ▶** to deploy to a device/emulator, or choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Output path: `quadra-android/app/build/outputs/apk/debug/app-debug.apk`.

> Detailed Arabic guide: [`quadra-android/README_KOTLIN.md`](quadra-android/README_KOTLIN.md)

---

### 4. Android via Capacitor (Optional)

If you prefer packaging the **React web interface** as an offline APK instead of the native Kotlin UI, run **`build-android.bat`** on Windows (requires Node.js LTS and Android Studio).

> Detailed Arabic guide: [`README_ANDROID.md`](README_ANDROID.md)

---

## Project Structure

```text
.
├── .github/workflows/
│   ├── ci.yml                      # Lint + unit tests + web build on every push/PR
│   └── build-android-apk.yml       # Cloud CI workflow producing QUADRA-debug.apk
├── src/                            # Web & Electron React/TypeScript application
│   ├── engine/                     # 14 numerical solvers & unified registry (pure TypeScript; originally prototyped in Python)
│   │   ├── core/                   # Safe parser, symbolic derivatives, validators
│   │   ├── root_finding/           # Bisection, Newton-Raphson, Secant, Fixed-Point
│   │   ├── integration/            # Trapezoidal, Simpson 1/3, 3/8, Auto, Report
│   │   ├── interpolation/          # Lagrange, Newton Divided Differences
│   │   ├── ode/                    # Euler, Modified Euler, RK4
│   │   └── registry.ts             # Metadata, LaTeX formulas, presets, table schemas
│   ├── components/                 # InteractiveGraph, IterationTable, LiveMathInput, MathTex, ...
│   ├── views/                      # Dashboard, Workspace, EquationSolver, Formulas, History, Settings, About
│   ├── hooks/                      # Custom React hooks
│   └── services/                   # Storage, export, and helper services
├── electron/                       # Windows desktop wrapper (main.cjs, preload.cjs, icon.png)
├── scripts/                        # build-electron.mjs, build-mobile.mjs, generate-icon.mjs
├── public/                         # App icons, PWA assets, and logo SVGs
├── quadra-android/                 # Standalone Native Android app (Kotlin + Jetpack Compose)
│   ├── app/src/main/java/com/quadra/numerical/
│   │   ├── engine/                 # Pure Kotlin port of all 14 solvers + MathParser.kt
│   │   ├── data/                   # HistoryStore & SettingsStore (SharedPreferences)
│   │   ├── ui/                     # Compose screens, InteractiveGraph Canvas, Material 3 theme
│   │   └── MainActivity.kt
│   ├── gradle/libs.versions.toml   # Version catalog (AGP 8.7.3, Kotlin 2.1.0, Compose BOM)
│   └── README_KOTLIN.md
├── build-windows.bat               # One-click Windows EXE builder
├── build-android.bat               # Optional Capacitor APK builder
├── run-dev.bat                     # Launch Electron dev window
├── capacitor.config.json           # Capacitor configuration
├── electron-builder.yml            # Electron packaging configuration
├── LICENSE                         # Apache License 2.0
├── README_WINDOWS.md               # Arabic Windows guide
└── README_ANDROID.md               # Arabic Capacitor Android guide
```

---

## Tech Stack

| Layer | Web / PWA / Desktop | Native Android (`quadra-android/`) |
| :--- | :--- | :--- |
| **Language** | TypeScript | Kotlin `2.1.0` |
| **UI Framework** | React `19` + Tailwind CSS `4` | Jetpack Compose + Material 3 |
| **Math Rendering** | KaTeX `0.19` + `mathjs` `15` | Custom pure-Kotlin AST + symbolic differentiator |
| **Plotting** | Interactive HTML5 Canvas / SVG | Compose `Canvas` with pinch-zoom & pan |
| **Icons** | `lucide-react` | Material Icons Extended |
| **PDF / Sharing** | `jspdf` | Android `ACTION_SEND` share sheet |
| **Packaging / CI** | Vite `8`, `vite-plugin-pwa`, Electron Builder | Gradle `8.10.2`, AGP `8.7.3`, GitHub Actions |

---

## Scripts Reference

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run build` | Build production web & PWA bundle into `dist/` |
| `npm run preview` | Preview the built production app locally |
| `npm run lint` | Run TypeScript type-checking (`tsc --noEmit`) |
| `npm test` | Run engine unit tests (Vitest) |
| `npm run build:electron` | Prepare and build Windows Electron executables |
| `npm run build:mobile` | Build web assets configured for Capacitor Android |
| `npm run desktop:icon` | Regenerate desktop application icon assets |
| `npm run clean` | Remove `dist` and `release` folders |
| `build-windows.bat` | One-click Windows build for `QUADRA.exe` & `QUADRA-Setup.exe` |
| `run-dev.bat` | Launch Electron directly in development mode |
| `build-android.bat` | Optional Capacitor Android project sync/build helper |

---

## Platform Guides

- **Windows Desktop (العربية):** [`README_WINDOWS.md`](README_WINDOWS.md)
- **Native Android Kotlin (العربية):** [`quadra-android/README_KOTLIN.md`](quadra-android/README_KOTLIN.md)
- **Capacitor Android (العربية):** [`README_ANDROID.md`](README_ANDROID.md)

---

## License

This project is licensed under the **Apache License 2.0** — Copyright 2026 **Youssef Soudi**. See the [`LICENSE`](LICENSE) file for full details.

---

<div dir="rtl" align="right">

## ملخص سريع بالعربية

مشروع **QUADRA** هو بيئة عمل متكاملة للتحليل العددي تضم **14 طريقة حسابية** (إيجاد الجذور، التكامل العددي، الاستيفاء، والمعادلات التفاضلية) مع رسم بياني تفاعلي، تفاضل رمزي تلقائي، جداول خطوات مفصلة، وعمل كامل **بدون إنترنت**.

- **نسخة الويب / PWA:** شغّل `npm install` ثم `npm run dev` للتطوير أو `npm run build` للإنتاج.
- **نسخة ويندوز (`QUADRA.exe`):** اضغط نقرتين على `build-windows.bat` — راجع [`README_WINDOWS.md`](README_WINDOWS.md).
- **نسخة أندرويد الأصلية (Kotlin + Jetpack Compose):** موجودة بالكامل داخل `quadra-android/` بدون أي WebView. لاستخراج ملف **`QUADRA-debug.apk`** بدون Android Studio، افتح تبويب **Actions** على GitHub وشغّل **Build QUADRA Android APK (Kotlin)** ثم نزّل الملف من **Artifacts** — راجع [`quadra-android/README_KOTLIN.md`](quadra-android/README_KOTLIN.md).
- **نسخة أندرويد عبر Capacitor (اختيارية):** اضغط على `build-android.bat` — راجع [`README_ANDROID.md`](README_ANDROID.md).

</div>
