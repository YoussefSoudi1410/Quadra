package com.quadra.numerical.data

import android.content.Context
import com.quadra.numerical.engine.MethodId
import com.quadra.numerical.engine.XYPointInput
import org.json.JSONArray
import org.json.JSONObject

data class HistoryEntry(
    val id: String,
    val methodId: MethodId,
    val expressionLabel: String,
    val resultText: String,
    val message: String,
    val converged: Boolean,
    val timestamp: Long,
    val params: Map<String, String>,
    val points: List<XYPointInput> = emptyList()
)

class HistoryStore(context: Context) {
    private val prefs = context.getSharedPreferences("quadra_history", Context.MODE_PRIVATE)
    private val key = "entries"

    fun loadAll(): List<HistoryEntry> {
        val raw = prefs.getString(key, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            List(arr.length()) { idx ->
                val obj = arr.getJSONObject(idx)
                val paramsObj = obj.optJSONObject("params") ?: JSONObject()
                val params = mutableMapOf<String, String>()
                paramsObj.keys().forEach { k -> params[k] = paramsObj.optString(k, "") }

                val ptsArr = obj.optJSONArray("points") ?: JSONArray()
                val points = List(ptsArr.length()) { pIdx ->
                    val p = ptsArr.getJSONObject(pIdx)
                    XYPointInput(p.optString("x", ""), p.optString("y", ""))
                }

                HistoryEntry(
                    id = obj.getString("id"),
                    methodId = MethodId.valueOf(obj.getString("methodId")),
                    expressionLabel = obj.optString("expressionLabel", ""),
                    resultText = obj.optString("resultText", ""),
                    message = obj.optString("message", ""),
                    converged = obj.optBoolean("converged", false),
                    timestamp = obj.optLong("timestamp", 0L),
                    params = params,
                    points = points
                )
            }
        }.getOrDefault(emptyList())
    }

    fun saveAll(entries: List<HistoryEntry>) {
        val arr = JSONArray()
        entries.take(100).forEach { e ->
            val obj = JSONObject()
            obj.put("id", e.id)
            obj.put("methodId", e.methodId.name)
            obj.put("expressionLabel", e.expressionLabel)
            obj.put("resultText", e.resultText)
            obj.put("message", e.message)
            obj.put("converged", e.converged)
            obj.put("timestamp", e.timestamp)

            val paramsObj = JSONObject()
            e.params.forEach { (k, v) -> paramsObj.put(k, v) }
            obj.put("params", paramsObj)

            val ptsArr = JSONArray()
            e.points.forEach { pt ->
                ptsArr.put(JSONObject().put("x", pt.x).put("y", pt.y))
            }
            obj.put("points", ptsArr)
            arr.put(obj)
        }
        prefs.edit().putString(key, arr.toString()).apply()
    }
}
