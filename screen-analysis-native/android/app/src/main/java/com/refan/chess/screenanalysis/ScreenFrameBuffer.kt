package com.refan.chess.screenanalysis

import android.graphics.Bitmap
import android.graphics.Rect

/**
 * Bounded in-memory handoff between screen capture and the board recognizer.
 * Only the latest frame is retained; callers receive independent bitmap copies.
 */
object ScreenFrameBuffer {
    private var latestFrame: Bitmap? = null
    private var capturedAtElapsedRealtime: Long = 0L

    @Synchronized
    fun publish(frame: Bitmap) {
        val previous = latestFrame
        latestFrame = frame
        capturedAtElapsedRealtime = android.os.SystemClock.elapsedRealtime()
        if (previous !== frame && previous?.isRecycled == false) previous.recycle()
    }

    @Synchronized
    fun latestCopy(): Bitmap? {
        val frame = latestFrame ?: return null
        if (frame.isRecycled) return null
        return frame.copy(Bitmap.Config.ARGB_8888, false)
    }

    /**
     * Returns a copy cropped to the user's saved normalized board rectangle.
     * Returns null when no area is saved or the saved region is invalid.
     */
    @Synchronized
    fun latestBoardCopy(preferences: android.content.SharedPreferences): Bitmap? {
        val frame = latestFrame ?: return null
        if (frame.isRecycled || !preferences.getBoolean(KEY_AREA_SET, false)) return null

        val left = preferences.getFloat(KEY_LEFT, 0f)
        val top = preferences.getFloat(KEY_TOP, 0f)
        val right = preferences.getFloat(KEY_RIGHT, 1f)
        val bottom = preferences.getFloat(KEY_BOTTOM, 1f)

        if (!left.isFinite() || !top.isFinite() || !right.isFinite() || !bottom.isFinite()) return null
        val crop = Rect(
            (left.coerceIn(0f, 1f) * frame.width).toInt(),
            (top.coerceIn(0f, 1f) * frame.height).toInt(),
            (right.coerceIn(0f, 1f) * frame.width).toInt(),
            (bottom.coerceIn(0f, 1f) * frame.height).toInt()
        )
        crop.intersect(0, 0, frame.width, frame.height)
        if (crop.width() < MIN_CROP_SIZE || crop.height() < MIN_CROP_SIZE) return null
        return Bitmap.createBitmap(frame, crop.left, crop.top, crop.width(), crop.height())
    }

    @Synchronized
    fun capturedAt(): Long = capturedAtElapsedRealtime

    @Synchronized
    fun clear() {
        latestFrame?.let { if (!it.isRecycled) it.recycle() }
        latestFrame = null
        capturedAtElapsedRealtime = 0L
    }

    private const val KEY_LEFT = "board_area_left"
    private const val KEY_TOP = "board_area_top"
    private const val KEY_RIGHT = "board_area_right"
    private const val KEY_BOTTOM = "board_area_bottom"
    private const val KEY_AREA_SET = "board_area_set"
    private const val MIN_CROP_SIZE = 64
}
