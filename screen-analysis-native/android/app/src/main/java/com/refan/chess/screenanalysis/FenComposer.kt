package com.refan.chess.screenanalysis

/**
 * Builds a best-effort FEN from a screenshot-derived piece placement.
 * A screenshot cannot reveal castling history, en-passant state, or move counters.
 */
object FenComposer {
    private const val PIECES = "KQRBNPkqrbnp"

    fun compose(placement: String, blackToMove: Boolean): String {
        val ranks = placement.split("/")
        require(ranks.size == 8) { "Susunan papan tidak memiliki 8 baris." }

        ranks.forEach { rank ->
            var files = 0
            rank.forEach { symbol ->
                if (symbol in '1'..'8') files += symbol.digitToInt()
                else {
                    require(symbol in PIECES) { "Simbol bidak tidak dikenal." }
                    files++
                }
            }
            require(files == 8) { "Salah satu baris papan tidak berisi 8 kotak." }
        }

        require(placement.count { it == 'K' } == 1) { "Raja putih harus tepat satu." }
        require(placement.count { it == 'k' } == 1) { "Raja hitam harus tepat satu." }

        val whiteHome = expand(ranks[7])
        val blackHome = expand(ranks[0])
        var castling = ""
        if (whiteHome[4] == 'K') {
            if (whiteHome[7] == 'R') castling += "K"
            if (whiteHome[0] == 'R') castling += "Q"
        }
        if (blackHome[4] == 'k') {
            if (blackHome[7] == 'r') castling += "k"
            if (blackHome[0] == 'r') castling += "q"
        }

        return placement + " " + (if (blackToMove) "b" else "w") +
            " " + (castling.ifEmpty { "-" }) + " - 0 1"
    }

    private fun expand(rank: String): String = buildString {
        rank.forEach { symbol ->
            if (symbol in '1'..'8') repeat(symbol.digitToInt()) { append('.') }
            else append(symbol)
        }
    }
}
