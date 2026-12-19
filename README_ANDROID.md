# بناء تطبيق أندرويد مستقل لـ QUADRA (`QUADRA.apk`)

يحتوي المشروع على إعدادات **Capacitor** جاهزة لتحويل **QUADRA** إلى تطبيق أندرويد حقيقي (`.apk`) يُثبَّت على الموبايل مباشرة ويعمل بالكامل **بدون إنترنت**.

## المتطلبات على جهازك (Windows)
1. **Node.js LTS** (مثبّت عندك بالفعل).
2. **Android Studio** (لتوفير Android SDK وبناء ملف الـ `.apk`):
   https://developer.android.com/studio

## خطوات استخراج `QUADRA.apk`
1. اضغط زر **GitHub** لمزامنة آخر التعديلات، ثم نزّل المجلد على جهازك.
2. اضغط نقرتين على:
   ```text
   build-android.bat
   ```
3. سيقوم السكربت تلقائياً بـ:
   - تثبيت حزم المشروع و**Capacitor** (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`).
   - بناء حزمة الموبايل بمسارات محلية متوافقة (`dist/`).
   - إنشاء ومزامنة مشروع الأندرويد الأصلي داخل مجلد `android/`.
   - إذا كان `ANDROID_HOME` وJava مضبوطَين، يبني تلقائياً **`release\QUADRA.apk`**.
   - وإلا سيفتح لك مشروع `android/` داخل **Android Studio** مباشرة — من القائمة العلوية اختر:
     ```text
     Build → Build Bundle(s) / APK(s) → Build APK(s)
     ```
     وستجد ملف الـ APK داخل `android\app\build\outputs\apk\debug\app-debug.apk` (انقله لموبايلك وثبّته مباشرة!).

## تغيير أيقونة التطبيق داخل Android Studio (اختياري)
استخدم الأيقونة الجاهزة `public/pwa-512x512.png` عبر:
`app → New → Image Asset` داخل Android Studio لاختيارها كـ Launcher Icon كاملة الدقة.

## ملاحظة مهمة حول التطبيق الأصلي (Pure Native Kotlin)
هذا المشروع مبني حالياً بـ **React/Vite** (بيئة الويب)، لذا **Capacitor** ينتج لك تطبيق أندرويد **`.apk` حقيقي** يحفظ نفس الـ 14 طريقة عددية والمعاينة والرسوم البيانية **100% بالضبط**. أما إذا كنت تريد تطبيق **Kotlin / Jetpack Compose أصلي من الصفر** بدون أي WebView، فيُبنى كمشروع Android مستقل جديد.
