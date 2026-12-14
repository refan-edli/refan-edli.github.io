package com.refan.chess.screenanalysis

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import java.nio.FloatBuffer
import kotlin.math.floor
import kotlin.math.max

/**
 * Reads a manually selected, square 2D chessboard crop.
 *
 * The model classifies 64 grayscale tiles. It does not infer the side to move
 * or game history, and low-confidence positions are never marked reliable.
 */
class FenRecognizer(context: Context) : AutoCloseable {
    private val environment = OrtEnvironment.getEnvironment()
    private val session: OrtSession

    init {
        val modelBytes = context.applicationContext.assets
            .open("chess-tiles-v2.onnx")
            .use { it.readBytes() }
        val options = OrtSession.SessionOptions()
        try {
            options.setIntraOpNumThreads(1)
            session = environment.createSession(modelBytes, options)
        } finally {
            options.close()
        }
    }

    data class Result(
        val placement: String,
        val meanConfidence: Float,
        val minConfidence: Float,
        val reliable: Boolean,
        val reason: String?
    )

    fun recognize(board: Bitmap, blackAtBottom: Boolean): Result {
        require(board.width >= 128 && board.height >= 128) {
            "Area papan terlalu kecil. Pilih seluruh papan."
        }
        val aspect = board.width.toDouble() / board.height.toDouble()
        require(aspect in 0.88..1.12) {
            "Area papan harus mendekati persegi dan mencakup 8×8 kotak."
        }

        val tiles = extractTiles(board, blackAtBottom)
        val inputName = session.inputNames.first()
        val inputTensor = OnnxTensor.createTensor(
            environment,
            FloatBuffer.wrap(tiles),
            longArrayOf(64, 1024)
        )

        val results = try {
            session.run(mapOf(inputName to inputTensor))
        } finally {
            inputTensor.close()
        }

        try {
            val outputTensor = results[0] as OnnxTensor
            val outputBuffer = outputTensor.floatBuffer
            outputBuffer.rewind()
            val probabilities = FloatArray(64 * 13)
            outputBuffer.get(probabilities)

            val labels = "1KQRBNPkqrbnp"
            val recognized = CharArray(64)
            val confidences = FloatArray(64)

            for (tile in 0 until 64) {
                var bestClass = 0
                var bestConfidence = Float.NEGATIVE_INFINITY
                for (classIndex in 0 until 13) {
                    val confidence = probabilities[tile * 13 + classIndex]
                    if (confidence > bestConfidence) {
                        bestConfidence = confidence
                        bestClass = classIndex
                    }
                }
                recognized[tile] = labels[bestClass]
                confidences[tile] = bestConfidence
            }

            // Model tiles are A1..H8. FEN placement is rank 8 down to rank 1.
            val placement = buildString {
                for (rank in 7 downTo 0) {
                    if (rank != 7) append('/')
                    var emptyCount = 0
                    for (file in 0 until 8) {
                        val piece = recognized[rank * 8 + file]
                        if (piece == '1') {
                            emptyCount++
                        } else {
                            if (emptyCount > 0) {
                                append(emptyCount)
                                emptyCount = 0
                            }
                            append(piece)
                        }
                    }
                    if (emptyCount > 0) append(emptyCount)
                }
            }

            val mean = confidences.average().toFloat()
            val minimum = confidences.minOrNull() ?: 0f
            val validKings = placement.count { it == 'K' } == 1 &&
                placement.count { it == 'k' } == 1
            val reliable = minimum >= CONFIDENCE_FLOOR && validKings
            val reason = when {
                minimum < CONFIDENCE_FLOOR -> "Ada kotak yang belum terbaca dengan yakin."
                !validKings -> "Raja putih/hitam tidak terbaca tepat satu."
                else -> null
            }

            return Result(placement, mean, minimum, reliable, reason)
        } finally {
            results.close()
        }
    }

    private fun extractTiles(bitmap: Bitmap, blackAtBottom: Boolean): FloatArray {
        val sourceWidth = bitmap.width
        val sourceHeight = bitmap.height
        val pixels = IntArray(sourceWidth * sourceHeight)
        bitmap.getPixels(pixels, 0, sourceWidth, 0, 0, sourceWidth, sourceHeight)

        val gray = FloatArray(pixels.size) { index ->
            val color = pixels[index]
            (0.299f * Color.red(color) +
                0.587f * Color.green(color) +
                0.114f * Color.blue(color)) / 255f
        }

        val resized = FloatArray(BOARD_SIZE * BOARD_SIZE)
        for (targetY in 0 until BOARD_SIZE) {
            val sourceY = ((targetY + 0.5) * sourceHeight / BOARD_SIZE) - 0.5
            val floorY = floor(sourceY).toInt()
            val weightY = (sourceY - floorY).toFloat()
            val y0 = floorY.coerceIn(0, sourceHeight - 1)
            val y1 = (floorY + 1).coerceIn(0, sourceHeight - 1)

            for (targetX in 0 until BOARD_SIZE) {
                val sourceX = ((targetX + 0.5) * sourceWidth / BOARD_SIZE) - 0.5
                val floorX = floor(sourceX).toInt()
                val weightX = (sourceX - floorX).toFloat()
                val x0 = floorX.coerceIn(0, sourceWidth - 1)
                val x1 = (floorX + 1).coerceIn(0, sourceWidth - 1)

                val top = gray[y0 * sourceWidth + x0] * (1f - weightX) +
                    gray[y0 * sourceWidth + x1] * weightX
                val bottom = gray[y1 * sourceWidth + x0] * (1f - weightX) +
                    gray[y1 * sourceWidth + x1] * weightX
                resized[targetY * BOARD_SIZE + targetX] =
                    top * (1f - weightY) + bottom * weightY
            }
        }

        val tiles = FloatArray(64 * 1024)
        for (rank in 0 until 8) {
            for (file in 0 until 8) {
                val tileIndex = rank * 8 + file
                val sourceTileX = if (blackAtBottom) (7 - file) else file
                val sourceTileY = if (blackAtBottom) rank else (7 - rank)
                for (y in 0 until TILE_SIZE) {
                    for (x in 0 until TILE_SIZE) {
                        val sourceX = sourceTileX * TILE_SIZE + x
                        val sourceY = sourceTileY * TILE_SIZE + y
                        tiles[tileIndex * 1024 + y * TILE_SIZE + x] =
                            resized[sourceY * BOARD_SIZE + sourceX]
                    }
                }
            }
        }
        return tiles
    }

    override fun close() {
        session.close()
    }

    companion object {
        private const val BOARD_SIZE = 256
        private const val TILE_SIZE = 32
        private const val CONFIDENCE_FLOOR = 0.70f
    }
}
