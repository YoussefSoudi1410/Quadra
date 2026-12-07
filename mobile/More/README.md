# Numerical Solver (Flutter app)

The mobile version of the BSE201 Numerical Solver. It runs **fully offline**:
the numerical methods are a Dart port of the Python engine, so there is no
server and no Python on the phone.

```
lib/
├── engine/          pure Dart, no Flutter imports (the port of ../../engine and backend/service.py)
│   ├── expression.dart     text -> function, with symbolic derivatives (Newton, Fixed Point)
│   ├── root_finding.dart   bisection, newton_raphson, secant, fixed_point
│   ├── interpolation.dart  newton_divided, lagrange
│   ├── integration.dart    trapezoidal, simpson_13, simpson_38, simpson
│   ├── ode.dart            euler, modified_euler, runge_kutta4
│   └── solver_service.dart solve(method, inputs): same inputs and values as backend/service.py (table as columns + rows)
└── features/        screens: home, one screen per family, result table, plot
```

## Run

```bash
cd mobile/More
flutter pub get
flutter run            # phone or emulator
flutter test           # engine golden tests + widget tests
```

The GitHub Action `Build Android APK` builds the release APKs from this folder (artifact `numerical-solver-release-apks`).

## Keeping it equal to the Python engine

`test/golden_cases.json` holds 58 cases produced by the Python engine
(`tool/gen_golden.py`). `flutter test` checks that the Dart engine returns the
same values, messages, table columns and rows. Without Flutter installed:

```bash
dart run tool/verify.dart
```

If you change a method in Python, run `python mobile/More/tool/gen_golden.py`
from the repository root and make the Dart side pass again.
