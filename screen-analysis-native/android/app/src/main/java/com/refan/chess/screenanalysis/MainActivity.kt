package com.refan.chess.screenanalysis

import android.app.Activity
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView

class MainActivity : Activity() {
    private val captureRequestCode = 4102
    private var waitingForOverlayPermission = false
    private lateinit var categorySpinner: Spinner
    private val analysisCategories = arrayOf("Cepat", "Seimbang", "Lebih Teliti", "Checkmate Cepat")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val preferences = getSharedPreferences(PREFERENCES_NAME, MODE_PRIVATE)
        val status = TextView(this).apply {
            text = "Analisis Layar"
            textSize = 22f
            setPadding(24, 32, 24, 12)
        }
        val instruction = TextView(this).apply {
            text = "Atur kategori analisis, lalu mulai berbagi layar."
            textSize = 14f
            setPadding(24, 0, 24, 16)
        }
        val categoryLabel = TextView(this).apply {
            text = "KATEGORI ANALISIS"
            textSize = 12f
            setPadding(24, 12, 24, 6)
        }
        categorySpinner = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_item,
                analysisCategories
            ).also { it.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item) }
            val savedCategory = preferences.getString(KEY_ANALYSIS_CATEGORY, "Checkmate Cepat")
            setSelection(analysisCategories.indexOf(savedCategory).takeIf { it >= 0 } ?: 3)
        }

        val start = Button(this).apply {
            text = "Mulai Analisis Layar"
            setOnClickListener {
                preferences.edit()
                    .putString(KEY_ANALYSIS_CATEGORY, categorySpinner.selectedItem.toString())
                    .apply()
                if (!Settings.canDrawOverlays(this@MainActivity)) {
                    waitingForOverlayPermission = true
                    val intent = Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:$packageName")
                    )
                    startActivity(intent)
                } else {
                    requestCapturePermission()
                }
            }
        }
        val stop = Button(this).apply {
            text = "Hentikan"
            setOnClickListener {
                stopService(Intent(this@MainActivity, ScreenCaptureService::class.java))
                stopService(Intent(this@MainActivity, FloatingPanelService::class.java))
                status.text = "Analisis layar dihentikan."
            }
        }
        setContentView(LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20, 12, 20, 20)
            addView(status)
            addView(instruction)
            addView(categoryLabel)
            addView(categorySpinner)
            addView(start)
            addView(stop)
        })
    }

    override fun onResume() {
        super.onResume()
        if (waitingForOverlayPermission) {
            waitingForOverlayPermission = false
            if (Settings.canDrawOverlays(this)) requestCapturePermission()
        }
    }

    private fun requestCapturePermission() {
        val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        startActivityForResult(manager.createScreenCaptureIntent(), captureRequestCode)
    }

    @Deprecated("Deprecated by Android API; retained for broad device compatibility in this scaffold")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != captureRequestCode) return
        if (resultCode != RESULT_OK || data == null) return

        startForegroundService(Intent(this, FloatingPanelService::class.java))
        val service = Intent(this, ScreenCaptureService::class.java).apply {
            action = ScreenCaptureService.ACTION_START
            putExtra(ScreenCaptureService.EXTRA_RESULT_CODE, resultCode)
            putExtra(ScreenCaptureService.EXTRA_RESULT_DATA, data)
        }
        startForegroundService(service)
        finish()
    }

    companion object {
        const val PREFERENCES_NAME = "screen_analysis_settings"
        const val KEY_ANALYSIS_CATEGORY = "analysis_category"
    }
}
