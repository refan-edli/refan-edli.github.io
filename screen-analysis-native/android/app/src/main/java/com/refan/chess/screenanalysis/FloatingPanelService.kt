package com.refan.chess.screenanalysis

import android.app.Service
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.pm.ServiceInfo
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.IBinder
import java.util.concurrent.Executors
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.SeekBar
import android.widget.TextView

/**
 * Android-only floating controls shell. It deliberately reports recognition as pending;
 * it does not display fabricated board positions or engine recommendations.
 */
class FloatingPanelService : Service() {
    private var windowManager: WindowManager? = null
    private var panel: View? = null
    private var expanded = true
    private val mainHandler = Handler(Looper.getMainLooper())
    private val analysisExecutor = Executors.newSingleThreadExecutor()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        startPanelForeground()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        showPanel()
    }

    private fun startPanelForeground() {
        val channelId = "screen_analysis_overlay"
        val manager = getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(
                NotificationChannel(channelId, "Kontrol Analisis Layar", NotificationManager.IMPORTANCE_LOW)
            )
        }
        val notification = if (Build.VERSION.SDK_INT >= 26) {
            Notification.Builder(this, channelId)
                .setContentTitle("Kontrol Analisis Layar aktif")
                .setContentText("Panel analisis melayang sedang berjalan.")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setOngoing(true)
                .build()
        } else {
            @Suppress("DEPRECATION")
            Notification.Builder(this)
                .setContentTitle("Kontrol Analisis Layar aktif")
                .setContentText("Panel analisis melayang sedang berjalan.")
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setOngoing(true)
                .build()
        }
        if (Build.VERSION.SDK_INT >= 34) {
            startForeground(4104, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(4104, notification)
        }
    }

    private fun showPanel() {
        if (panel != null) return
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(14), dp(12), dp(14), dp(12))
            background = GradientDrawable().apply {
                setColor(Color.argb(238, 29, 25, 31))
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), Color.argb(100, 210, 190, 220))
            }
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        val name = TextView(this).apply {
            text = "♞  White Horse"
            textSize = 16f
            setTypeface(null, Typeface.BOLD)
            setTextColor(Color.WHITE)
        }
        val collapse = Button(this).apply {
            text = "−"
            setOnClickListener { toggleExpanded(root, this) }
        }
        header.addView(name, LinearLayout.LayoutParams(0, dp(42), 1f))
        header.addView(collapse, LinearLayout.LayoutParams(dp(48), dp(42)))
        root.addView(header)

        val body = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            tag = "panel_body"
        }
        val status = TextView(this).apply {
            text = "Menunggu tangkapan layar dan area papan yang dipilih."
            textSize = 12f
            setTextColor(Color.LTGRAY)
            setPadding(0, dp(4), 0, dp(8))
        }
        body.addView(status)

        val fenOutput = TextView(this).apply {
            text = "FEN placement: —"
            textSize = 11f
            setTextColor(Color.WHITE)
            setTextIsSelectable(true)
            setPadding(0, 0, 0, dp(8))
        }
        body.addView(fenOutput)

        var blackAtBottom = false
        var blackToMove = false

        val categoryLabel = TextView(this).apply {
            val category = getSharedPreferences(MainActivity.PREFERENCES_NAME, MODE_PRIVATE)
                .getString(MainActivity.KEY_ANALYSIS_CATEGORY, "Checkmate Cepat")
            text = "Kategori: $category"
            textSize = 12f
            setTextColor(Color.LTGRAY)
            setPadding(0, 0, 0, dp(6))
        }
        body.addView(categoryLabel)

        val eloLabel = TextView(this).apply {
            text = "Player level: Elo 2600"
            textSize = 13f
            setTextColor(Color.WHITE)
        }
        body.addView(eloLabel)
        body.addView(SeekBar(this).apply {
            max = 3000
            progress = 2600
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, value: Int, fromUser: Boolean) {
                    eloLabel.text = "Player level: Elo ${value.coerceAtLeast(400)}"
                }
                override fun onStartTrackingTouch(seekBar: SeekBar?) {}
                override fun onStopTrackingTouch(seekBar: SeekBar?) {}
            })
        })

        val side = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        val sideLabel = TextView(this).apply {
            text = "To move: White"
            textSize = 13f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER_VERTICAL
        }
        val sideButton = Button(this).apply {
            text = "White / Black"
            setOnClickListener {
                blackToMove = !blackToMove
                sideLabel.text = if (blackToMove) "To move: Black" else "To move: White"
            }
        }
        side.addView(sideLabel, LinearLayout.LayoutParams(0, dp(44), 1f))
        side.addView(sideButton)
        body.addView(side)

        val analyze = Button(this).apply {
            text = "Analyze now"
            setOnClickListener {
                val preferences = getSharedPreferences(MainActivity.PREFERENCES_NAME, MODE_PRIVATE)
                val boardFrame = ScreenFrameBuffer.latestBoardCopy(preferences)
                if (boardFrame == null) {
                    status.text = "Frame papan belum tersedia. Pilih area papan dan tunggu layar tertangkap."
                } else {
                    val selectedOrientation = blackAtBottom
                    val selectedTurn = blackToMove
                    isEnabled = false
                    status.text = "Membaca 64 kotak papan..."
                    fenOutput.text = "FEN placement: membaca..."
                    analysisExecutor.execute {
                        var scan: FenRecognizer.Result? = null
                        var failure: String? = null
                        try {
                            scan = FenRecognizer(applicationContext).use {
                                it.recognize(boardFrame, selectedOrientation)
                            }
                        } catch (error: Exception) {
                            failure = error.message ?: "Pengenalan papan gagal."
                        } finally {
                            if (!boardFrame.isRecycled) boardFrame.recycle()
                        }

                        mainHandler.post {
                            if (panel == null) return@post
                            isEnabled = true
                            if (failure != null) {
                                status.text = failure
                                fenOutput.text = "FEN sementara: —"
                            } else {
                                val result = scan ?: return@post
                                fenOutput.text = if (result.reliable) {
                                    "FEN sementara: " + FenComposer.compose(result.placement, selectedTurn)
                                } else {
                                    "FEN placement (belum pasti): " + result.placement
                                }
                                status.text = if (result.reliable) {
                                    "Papan terbaca. Keyakinan rata-rata: " +
                                        (result.meanConfidence * 100).toInt() +
                                        "%. Giliran dipilih manual. Hak rok dan riwayat langkah tidak terlihat di screenshot."
                                } else {
                                    "Posisi belum cukup pasti: " + result.reason +
                                        " Tidak ada rekomendasi langkah yang dibuat."
                                }
                            }
                        }
                    }
                }
            }
        }
        body.addView(analyze)

        val controls = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        listOf("Flip", "Clear", "Area", "Volume").forEach { label ->
            controls.addView(Button(this).apply {
                text = label
                setOnClickListener {
                    status.text = when (label) {
                        "Flip" -> {
                            blackAtBottom = !blackAtBottom
                            if (blackAtBottom) "Orientasi papan: Black di bawah."
                            else "Orientasi papan: White di bawah."
                        }
                        "Clear" -> {
                            fenOutput.text = "FEN placement: —"
                            "Hasil pembacaan papan dibersihkan."
                        }
                        "Area" -> {
                            AreaSelectionOverlay.show(this@FloatingPanelService, windowManager!!) {
                                status.text = "Area papan tersimpan. Tekan Analyze now untuk membaca posisi."
                            }
                            "Pilih area papan pada layar, lalu tekan Gunakan area."
                        }
                        else -> "Kontrol volume komentar belum tersedia."
                    }
                }
            }, LinearLayout.LayoutParams(0, dp(44), 1f))
        }
        body.addView(controls)
        body.addView(Button(this).apply {
            text = "Stop"
            setOnClickListener {
                stopService(Intent(this@FloatingPanelService, ScreenCaptureService::class.java))
                stopSelf()
            }
        })
        root.addView(body)

        val params = WindowManager.LayoutParams(
            dp(300),
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(48)
        }

        header.setOnTouchListener(object : View.OnTouchListener {
            private var startX = 0
            private var startY = 0
            private var touchX = 0f
            private var touchY = 0f
            override fun onTouch(v: View, event: MotionEvent): Boolean {
                when (event.action) {
                    MotionEvent.ACTION_DOWN -> {
                        startX = params.x; startY = params.y
                        touchX = event.rawX; touchY = event.rawY
                        return true
                    }
                    MotionEvent.ACTION_MOVE -> {
                        params.x = startX + (event.rawX - touchX).toInt()
                        params.y = startY + (event.rawY - touchY).toInt()
                        windowManager?.updateViewLayout(root, params)
                        return true
                    }
                }
                return false
            }
        })

        panel = root
        windowManager?.addView(root, params)
    }

    private fun toggleExpanded(root: LinearLayout, button: Button) {
        val body = root.findViewWithTag<View>("panel_body") ?: return
        expanded = !expanded
        body.visibility = if (expanded) View.VISIBLE else View.GONE
        button.text = if (expanded) "−" else "+"
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        panel?.let { view -> runCatching { windowManager?.removeView(view) } }
        panel = null
        analysisExecutor.shutdownNow()
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
