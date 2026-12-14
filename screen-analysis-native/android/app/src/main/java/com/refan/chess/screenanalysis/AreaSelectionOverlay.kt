package com.refan.chess.screenanalysis

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Lets the user mark the chessboard rectangle on the captured screen.
 * The saved rectangle is normalized to the display dimensions.
 */
object AreaSelectionOverlay {
    fun show(context: Context, windowManager: WindowManager, onSaved: () -> Unit) {
        val metrics = DisplayMetrics()
        @Suppress("DEPRECATION")
        windowManager.defaultDisplay.getRealMetrics(metrics)

        val root = FrameLayout(context)
        val selector = SelectionView(context)
        root.addView(selector, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.MATCH_PARENT
        ))

        val hint = TextView(context).apply {
            text = "Tarik untuk menandai seluruh papan catur"
            textSize = 14f
            setTextColor(android.graphics.Color.WHITE)
            setPadding(18, 14, 18, 14)
            setBackgroundColor(0xDD211B24.toInt())
        }
        root.addView(hint, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.TOP
        ))

        val actions = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(12, 10, 12, 10)
            setBackgroundColor(0xEE211B24.toInt())
        }
        val cancel = Button(context).apply {
            text = "Batal"
            setOnClickListener { remove() }
        }
        val save = Button(context).apply {
            text = "Gunakan area"
            setOnClickListener {
                val rect = selector.selection()
                if (rect.width() < 40f || rect.height() < 40f) {
                    hint.text = "Area terlalu kecil. Tandai papan catur lebih luas."
                    return@setOnClickListener
                }
                context.getSharedPreferences(MainActivity.PREFERENCES_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putFloat(KEY_LEFT, rect.left / metrics.widthPixels.toFloat())
                    .putFloat(KEY_TOP, rect.top / metrics.heightPixels.toFloat())
                    .putFloat(KEY_RIGHT, rect.right / metrics.widthPixels.toFloat())
                    .putFloat(KEY_BOTTOM, rect.bottom / metrics.heightPixels.toFloat())
                    .putInt(KEY_SCREEN_WIDTH, metrics.widthPixels)
                    .putInt(KEY_SCREEN_HEIGHT, metrics.heightPixels)
                    .putBoolean(KEY_AREA_SET, true)
                    .apply()
                remove()
                onSaved()
            }
        }
        actions.addView(cancel, LinearLayout.LayoutParams(0, 52, 1f))
        actions.addView(save, LinearLayout.LayoutParams(0, 52, 1f))
        root.addView(actions, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.MATCH_PARENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        ))

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            android.graphics.PixelFormat.TRANSLUCENT
        )
        windowManager.addView(root, params)

        fun cleanup() {
            runCatching { windowManager.removeView(root) }
        }
        cancel.setOnClickListener { cleanup() }
        root.tag = cleanup
    }

    private class SelectionView(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private val rect = RectF()
        private var startX = 0f
        private var startY = 0f
        private var hasSelection = false

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            canvas.drawColor(0x88000000.toInt())
            if (hasSelection) {
                paint.style = Paint.Style.FILL
                paint.color = 0x3328A8FF
                canvas.drawRect(rect, paint)
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 4f
                paint.color = 0xFF35B8FF.toInt()
                canvas.drawRect(rect, paint)
            }
        }

        override fun onTouchEvent(event: MotionEvent): Boolean {
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = event.x.coerceIn(0f, width.toFloat())
                    startY = event.y.coerceIn(0f, height.toFloat())
                    rect.set(startX, startY, startX, startY)
                    hasSelection = true
                    invalidate()
                    return true
                }
                MotionEvent.ACTION_MOVE, MotionEvent.ACTION_UP -> {
                    rect.set(
                        minOf(startX, event.x).coerceIn(0f, width.toFloat()),
                        minOf(startY, event.y).coerceIn(0f, height.toFloat()),
                        maxOf(startX, event.x).coerceIn(0f, width.toFloat()),
                        maxOf(startY, event.y).coerceIn(0f, height.toFloat())
                    )
                    invalidate()
                    return true
                }
            }
            return true
        }

        fun selection(): RectF = RectF(rect)
    }

    private const val KEY_LEFT = "board_area_left"
    private const val KEY_TOP = "board_area_top"
    private const val KEY_RIGHT = "board_area_right"
    private const val KEY_BOTTOM = "board_area_bottom"
    private const val KEY_SCREEN_WIDTH = "board_area_screen_width"
    private const val KEY_SCREEN_HEIGHT = "board_area_screen_height"
    private const val KEY_AREA_SET = "board_area_set"
}
