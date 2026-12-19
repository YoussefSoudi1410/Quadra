package com.quadra.numerical.data

import android.content.Context

data class QuadraSettings(
    val darkMode: Boolean = true,
    val precisionDigits: Int = 6,
    val defaultTolerance: String = "1e-6",
    val defaultMaxIterations: String = "100"
)

class SettingsStore(context: Context) {
    private val prefs = context.getSharedPreferences("quadra_settings", Context.MODE_PRIVATE)

    fun load(): QuadraSettings = QuadraSettings(
        darkMode = prefs.getBoolean("dark_mode", true),
        precisionDigits = prefs.getInt("precision_digits", 6).coerceIn(2, 12),
        defaultTolerance = prefs.getString("default_tolerance", "1e-6") ?: "1e-6",
        defaultMaxIterations = prefs.getString("default_max_iterations", "100") ?: "100"
    )

    fun save(settings: QuadraSettings) {
        prefs.edit()
            .putBoolean("dark_mode", settings.darkMode)
            .putInt("precision_digits", settings.precisionDigits.coerceIn(2, 12))
            .putString("default_tolerance", settings.defaultTolerance)
            .putString("default_max_iterations", settings.defaultMaxIterations)
            .apply()
    }
}
