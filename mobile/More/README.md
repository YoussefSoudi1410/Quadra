# Numerical Solver Mobile

Flutter application for the Numerical Solver project.

## Features

- Material 3 light and dark themes
- Root finding methods
- Interpolation methods
- Numerical integration methods
- Ordinary differential equation methods
- FastAPI integration layer

## Run

```powershell
flutter pub get
flutter run
```

The Android emulator API host is configured as `http://10.0.2.2:8000` in `lib/core/api/api_client.dart`.

## Analysis

```powershell
flutter analyze
flutter test
```

## Build APK in GitHub Actions

No Android Studio or Android SDK is required on the local Windows computer.

1. Create a GitHub repository from this project.
2. Push the project to the `main` or `master` branch.
3. Open **Actions** in GitHub.
4. Run **Build Android APK** from **Run workflow**.
5. Download `numerical-solver-debug-apk` from the completed workflow.
6. Copy `app-debug.apk` to the phone and install it.

The APK can also be downloaded automatically after every push to `main` or `master`.
