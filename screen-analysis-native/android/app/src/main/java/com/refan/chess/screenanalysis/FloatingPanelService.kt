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
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject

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
    private var engineWebView: WebView? = null
    private var engineReady = false
    private var panelStatus: TextView? = null
    private var engineResult: TextView? = null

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

    private inner class EngineBridge {
        @JavascriptInterface
        fun onEngineMessage(line: String) {
            mainHandler.post { handleEngineLine(line) }
        }

        @JavascriptInterface
        fun onEngineReady() {
            mainHandler.post {
                engineReady = true
                panelStatus?.text = "Stockfish siap. Posisi dapat dianalisis."
            }
        }

        @JavascriptInterface
        fun onEngineError(message: String) {
            mainHandler.post {
                engineReady = false
                panelStatus?.text = "Stockfish gagal dimuat: " + message.take(140)
            }
        }
    }

    private fun startEngineHost(root: LinearLayout) {
        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", object : WebViewAssetLoader.PathHandler {
                override fun handle(path: String): WebResourceResponse? {
                    val mimeType = when {
                        path.endsWith(".wasm") -> "application/wasm"
                        path.endsWith(".js") -> "text/javascript"
                        path.endsWith(".html") -> "text/html"
                        else -> return null
                    }
                    val stream = runCatching { assets.open(path) }.getOrNull()
                        ?: return WebResourceResponse(null, null, null)
                    val encoding = if (mimeType == "application/wasm") null else "UTF-8"
                    return WebResourceResponse(mimeType, encoding, stream)
                }
            })
            .build()
        val webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            setBackgroundColor(Color.TRANSPARENT)
            alpha = 0.01f
            isClickable = false
            isFocusable = false
            addJavascriptInterface(EngineBridge(), "AndroidBridge")
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    return request?.url?.let { assetLoader.shouldInterceptRequest(it) }
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    view?.evaluateJavascript("window.startEngine()", null)
                }
            }
        }
        engineWebView = webView
        root.addView(webView, LinearLayout.LayoutParams(dp(1), dp(1)))
        webView.loadUrl("https://appassets.androidplatform.net/assets/engine.html")
    }

    private fun sendUci(command: String) {
        val quoted = JSONObject.quote(command)
        engineWebView?.evaluateJavascript("window.sendUci($quoted)", null)
    }

    private fun handleEngineLine(line: String) {
        if (line.startsWith("info ")) {
            val depth = Regex("""\bdepth (\d+)""").find(line)?.groupValues?.get(1)
            val score = Regex("""\bscore (cp|mate) (-?\d+)""").find(line)
            val pv = Regex("""\bpv (.+)$""").find(line)?.groupValues?.get(1)
            if (depth != null || score != null) {
                val summary = buildString {
                    append("Stockfish")
                    if (depth != null) append(" depth ").append(depth)
                    if (score != null) {
                        val value = score.groupValues[2].toIntOrNull() ?: 0
                        if (score.groupValues[1] == "mate") {
                            append(" · mate ").append(value)
                        } else {
                            append(" · evaluasi ")
                                .append(if (value > 0) "+" else "")
                                .append(String.format(java.util.Locale.US, "%.2f", value / 100.0))
                        }
                    }
                    if (pv != null) append(" · ").append(pv.split(" ").take(4).joinToString(" "))
                }
                engineResult?.text = summary
            }
        } else if (line.startsWith("bestmove ")) {
            val move = line.substringAfter("bestmove ").substringBefore(" ")
            engineResult?.text = if (move == "(none)") {
                "Stockfish: tidak menemukan langkah legal."
            } else {
                "Langkah terbaik: $move"
            }
            panelStatus?.text = "Analisis Stockfish selesai."
        }
    }

    private fun searchDepth(category: String): Int = when (category) {
        "Cepat" -> 12
        "Seimbang" -> 16
        "Lebih Teliti" -> 22
        "Checkmate Cepat" -> 14
        else -> 16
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
        panelStatus = status

        val fenOutput = TextView(this).apply {
            text = "FEN placement: —"
            textSize = 11f
            setTextColor(Color.WHITE)
            setTextIsSelectable(true)
            setPadding(0, 0, 0, dp(8))
        }
        body.addView(fenOutput)

        val engineOutput = TextView(this).apply {
            text = "Stockfish: memuat engine..."
            textSize = 11f
            setTextColor(Color.WHITE)
            setPadding(0, 0, 0, dp(8))
        }
        body.addView(engineOutput)
        engineResult = engineOutput

        var blackAtBottom = false
        var selectedElo = 2600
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
            text = "Engine Elo: 2600"
            textSize = 13f
            setTextColor(Color.WHITE)
        }
        body.addView(eloLabel)
        body.addView(SeekBar(this).apply {
            min = 1350
            max = 2850
            progress = 2600
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(seekBar: SeekBar?, value: Int, fromUser: Boolean) {
                    selectedElo = value
                    eloLabel.text = "Engine Elo: $value"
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
                    fenOutput.text = "FEN sementara: membaca..."
                    engineOutput.text = "Stockfish: menunggu posisi..."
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
                                engineOutput.text = "Stockfish: belum menerima posisi."
                            } else {
                                val result = scan ?: return@post
                                if (!result.reliable) {
                                    fenOutput.text = "FEN placement (belum pasti): " + result.placement
                                    status.text = "Posisi belum cukup pasti: " + result.reason +
                                        " Tidak ada rekomendasi langkah yang dibuat."
                                    engineOutput.text = "Stockfish: dilewati karena posisi belum pasti."
                                } else {
                                    val fen = FenComposer.compose(result.placement, selectedTurn)
                                    val category = preferences.getString(
                                        MainActivity.KEY_ANALYSIS_CATEGORY,
                                        "Checkmate Cepat"
                                    ) ?: "Checkmate Cepat"
                                    fenOutput.text = "FEN sementara: $fen"
                                    if (!engineReady) {
                                        status.text = "Papan terbaca, tetapi Stockfish masih dimuat. Tunggu sampai siap lalu tekan Analyze now."
                                        engineOutput.text = "Stockfish: memuat engine..."
                                    } else {
                                        sendUci("stop")
                                        sendUci("ucinewgame")
                                        sendUci("setoption name UCI_LimitStrength value true")
                                        sendUci("setoption name UCI_Elo value $selectedElo")
                                        sendUci("position fen $fen")
                                        sendUci("go depth ${searchDepth(category)}")
                                        status.text = "Stockfish sedang menganalisis posisi."
                                        engineOutput.text = "Stockfish: pencarian dimulai..."
                                    }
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
                            fenOutput.text = "FEN sementara: —"
                            engineOutput.text = "Stockfish: siap menunggu posisi."
                            sendUci("stop")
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
                sendUci("stop")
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
        startEngineHost(root)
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
        engineWebView?.let { web ->
            runCatching { web.evaluateJavascript("window.stopEngine()", null) }
            runCatching { web.stopLoading() }
            runCatching { web.removeJavascriptInterface("AndroidBridge") }
            runCatching { web.destroy() }
        }
        engineWebView = null
        engineReady = false
        stopForeground(STOP_FOREGROUND_REMOVE)
        super.onDestroy()
    }
}
