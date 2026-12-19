package com.quadra.numerical.ui

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Functions
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.quadra.numerical.data.HistoryEntry
import com.quadra.numerical.data.HistoryStore
import com.quadra.numerical.data.SettingsStore
import com.quadra.numerical.engine.MethodId
import com.quadra.numerical.engine.XYPointInput
import com.quadra.numerical.ui.components.QuadraLogo
import com.quadra.numerical.ui.screens.FormulasScreen
import com.quadra.numerical.ui.screens.HistoryScreen
import com.quadra.numerical.ui.screens.HomeScreen
import com.quadra.numerical.ui.screens.SettingsScreen
import com.quadra.numerical.ui.screens.SolverScreen
import com.quadra.numerical.ui.theme.QuadraTheme

private enum class QuadraTab(val label: String, val icon: ImageVector) {
    HOME("Home", Icons.Default.Home),
    SOLVER("Solver", Icons.Default.Functions),
    HISTORY("History", Icons.Default.History),
    FORMULAS("Formulas", Icons.Default.MenuBook)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QuadraApp() {
    val context = LocalContext.current
    val historyStore = remember { HistoryStore(context) }
    val settingsStore = remember { SettingsStore(context) }

    var settings by remember { mutableStateOf(settingsStore.load()) }
    var history by remember { mutableStateOf(historyStore.loadAll()) }
    var activeTab by remember { mutableStateOf(QuadraTab.HOME) }
    var showSettings by remember { mutableStateOf(false) }

    var selectedMethod by remember { mutableStateOf(MethodId.BISECTION) }
    var restoreParams by remember { mutableStateOf<Map<String, String>?>(null) }
    var restorePoints by remember { mutableStateOf<List<XYPointInput>?>(null) }

    fun openMethod(id: MethodId, params: Map<String, String>? = null, pts: List<XYPointInput>? = null) {
        selectedMethod = id
        restoreParams = params
        restorePoints = pts
        showSettings = false
        activeTab = QuadraTab.SOLVER
    }

    QuadraTheme(darkTheme = settings.darkMode) {
        Scaffold(
            topBar = {
                TopAppBar(
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            QuadraLogo(size = 28.dp)
                            Spacer(Modifier.width(10.dp))
                            Text(
                                text = "QUADRA",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    },
                    actions = {
                        IconButton(onClick = { showSettings = !showSettings }) {
                            Icon(
                                imageVector = Icons.Default.Settings,
                                contentDescription = "Settings",
                                tint = if (showSettings) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurface
                            )
                        }
                    },
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    )
                )
            },
            bottomBar = {
                NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                    QuadraTab.entries.forEach { tab ->
                        NavigationBarItem(
                            selected = !showSettings && activeTab == tab,
                            onClick = {
                                showSettings = false
                                activeTab = tab
                            },
                            icon = { Icon(tab.icon, contentDescription = tab.label) },
                            label = { Text(tab.label) }
                        )
                    }
                }
            }
        ) { innerPadding ->
            Box(modifier = Modifier.padding(innerPadding)) {
                if (showSettings) {
                    SettingsScreen(
                        settings = settings,
                        onUpdateSettings = { updated ->
                            settings = updated
                            settingsStore.save(updated)
                        }
                    )
                } else {
                    when (activeTab) {
                        QuadraTab.HOME -> HomeScreen(
                            recentHistory = history,
                            onSelectMethod = { openMethod(it) },
                            onOpenHistoryEntry = { openMethod(it.methodId, it.params, it.points) }
                        )
                        QuadraTab.SOLVER -> SolverScreen(
                            methodId = selectedMethod,
                            initialParams = restoreParams,
                            initialPoints = restorePoints,
                            settings = settings,
                            onChangeMethod = { openMethod(it) },
                            onSaveHistory = { entry ->
                                val next = listOf(entry) + history
                                history = next
                                historyStore.saveAll(next)
                            }
                        )
                        QuadraTab.HISTORY -> HistoryScreen(
                            entries = history,
                            onOpenEntry = { openMethod(it.methodId, it.params, it.points) },
                            onDeleteEntry = { id ->
                                val next = history.filterNot { it.id == id }
                                history = next
                                historyStore.saveAll(next)
                            },
                            onClearAll = {
                                history = emptyList()
                                historyStore.saveAll(emptyList())
                            }
                        )
                        QuadraTab.FORMULAS -> FormulasScreen(
                            onOpenMethod = { openMethod(it) }
                        )
                    }
                }
            }
        }
    }
}
