import ReplayKit
import SwiftUI

/// Add this view to the iOS app target.
/// iOS presents and controls the system broadcast picker; the app cannot silently start capture.
struct BroadcastPickerView: UIViewRepresentable {
    func makeUIView(context: Context) -> RPSystemBroadcastPickerView {
        let picker = RPSystemBroadcastPickerView(frame: .zero)
        picker.preferredExtension = "com.refan.chess.screenanalysis.broadcast"
        picker.showsMicrophoneButton = false
        return picker
    }

    func updateUIView(_ uiView: RPSystemBroadcastPickerView, context: Context) {}
}
