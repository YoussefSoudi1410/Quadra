# مشروع QUADRA للأندرويد — Kotlin + Jetpack Compose (Native بالكامل)

هذا المجلد (`quadra-android/`) هو **مشروع أندرويد مستقل تماماً بلغة Kotlin وواجهة Jetpack Compose / Material 3** — بدون WebView وبدون أي كود ويب أو JavaScript.

---

## ماذا يحتوي المشروع؟

- **محرك حسابي كامل بلغة Kotlin** (بدون أي مكتبات خارجية قد تتعطل):
  - `MathParser.kt`: محلل معادلات AST آمن مع دعم الضرب الضمني (`2x`, `pix`, `2(x+1)`)، الصيغة العلمية (`1e-6`)، **والتفاضل الرمزي التلقائي** (`f'(x)` و`g'(x)`).
  - **جميع الـ 14 طريقة عددية** مطابقة تماماً للمحرك الأصلي:
    - **إيجاد الجذور**: Bisection, Newton-Raphson, Secant, Fixed-Point (مع فحص `|g'(x₀)| < 1`).
    - **التكامل العددي**: Trapezoidal, Simpson 1/3, Simpson 3/8, Simpson Auto, Simpson Report (مع جمع Neumaier الدقيق).
    - **الاستيفاء (Interpolation)**: Lagrange, Newton Divided Differences.
    - **المعادلات التفاضلية (ODEs)**: Euler, Modified Euler (Heun), Runge-Kutta 4 (RK4).
- **واجهة Jetpack Compose + Material 3**:
  - شريط تنقل سفلي مريح للموبايل: **Home · Solver · History · Formulas** + **Settings**.
  - رسم بياني تفاعلي عبر **Compose Canvas** يدعم **التكبير/التصغير بإصبعين (Pinch-to-Zoom)** والسحب مع رسم الجذور، المساحة المظللة للتكامل، نقاط الاستيفاء، ومسار المعادلات التفاضلية.
  - جدول خطوات/تكرارات قابل للتمرير أفقياً بخط ثابت (`Monospace`).
  - وضع داكن/فاتح (Dark / Light) محفوظ محلياً.
  - سجل حسابات محلي (`SharedPreferences`) مع إمكانية إعادة فتح أي مسألة.
  - مشاركة تقرير الحساب عبر زر Share في أندرويد.

---

## كيف تطلع ملف `QUADRA-release.apk`؟

### الطريقة 1 (الأسهل — بدون Android Studio نهائياً): عبر GitHub Actions
1. ارفع المشروع إلى GitHub (المشروع يحتوي بالفعل على ملف `.github/workflows/build-android-apk.yml`).
2. افتح المستودع على GitHub ثم تبويب **Actions**.
3. اختر **Build QUADRA Android APK (Kotlin)** (سيعمل تلقائياً عند رفع مجلد `quadra-android/` أو اضغط **Run workflow**).
4. بعد انتهاء البناء (حوالي 3–5 دقائق)، انزل لقسم **Artifacts** واضغط على **`QUADRA-Android-Kotlin-APK`** لتنزيل ملف **`QUADRA-release.apk`** وتثبيته مباشرة على موبايلك.

### الطريقة 2: عبر Android Studio على جهازك
1. افتح **Android Studio** (إصدار Ladybug / 2024.2 أو أحدث مع JDK 17).
2. اختر **File → Open...** وحدد مجلد **`quadra-android`** نفسه (وليس المجلد الرئيسي).
3. انتظر حتى ينتهي **Gradle Sync** تلقائياً لتحميل اعتماديات AndroidX وJetpack Compose.
4. لتشغيل التطبيق مباشرة:
   - وصّل موبايل أندرويد (مع تفعيل USB Debugging) أو شغّل محاكي، واضغط **Run ▶**.
5. لإخراج ملف التثبيت **APK**:
   - من القائمة العلوية: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - ستجد الملف جاهزاً في:
     `quadra-android/app/build/outputs/apk/debug/app-debug.apk`
