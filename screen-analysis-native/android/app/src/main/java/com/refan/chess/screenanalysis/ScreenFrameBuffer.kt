package com.refan.chess.screenanalysis

import android.graphics.Bitmap

/**
 * Bounded in-memory handoff between screen capture and the future board recognizer.
 * Only the latest frame is retained; callers receive their own bitmap copy.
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

    @Synchronized
    fun capturedAt(): Long = capturedAtElapsedRealtime

    @Synchronized
    fun clear() {
        latestFrame?.let { if (!it.isRecycled) it.recycle() }
        latestFrame = null
        capturedAtElapsedRealtime = 0L
    }
}
