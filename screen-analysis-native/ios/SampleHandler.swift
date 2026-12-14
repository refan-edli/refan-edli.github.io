import ReplayKit
import CoreImage
import ImageIO
import UniformTypeIdentifiers

/// Add this file to a Broadcast Upload Extension target in Xcode.
final class SampleHandler: RPBroadcastSampleHandler {
    private let appGroup = "group.com.refan.chess.screenanalysis"
    private var lastFrameWrite = Date.distantPast
    private let minimumFrameInterval: TimeInterval = 0.5
    private let ciContext = CIContext()

    override func broadcastStarted(withSetupInfo setupInfo: [String : NSObject]?) {
        lastFrameWrite = .distantPast
    }

    override func broadcastPaused() {}

    override func broadcastResumed() {}

    override func broadcastFinished() {
        removeLatestFrame()
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer,
                                     with sampleBufferType: RPSampleBufferType) {
        guard sampleBufferType == .video else { return }
        let now = Date()
        guard now.timeIntervalSince(lastFrameWrite) >= minimumFrameInterval else { return }
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        guard let destination = latestFrameURL() else { return }

        let image = CIImage(cvPixelBuffer: pixelBuffer)
        guard let cgImage = ciContext.createCGImage(image, from: image.extent) else { return }

        let temporaryURL = destination.appendingPathExtension("tmp")
        guard let destinationRef = CGImageDestinationCreateWithURL(
            temporaryURL as CFURL, UTType.jpeg.identifier as CFString, 1, nil
        ) else { return }

        CGImageDestinationAddImage(destinationRef, cgImage, [
            kCGImageDestinationLossyCompressionQuality: 0.65
        ] as CFDictionary)

        guard CGImageDestinationFinalize(destinationRef) else {
            try? FileManager.default.removeItem(at: temporaryURL)
            return
        }

        do {
            let manager = FileManager.default
            if manager.fileExists(atPath: destination.path) {
                _ = try manager.replaceItemAt(destination, withItemAt: temporaryURL)
            } else {
                try manager.moveItem(at: temporaryURL, to: destination)
            }
            lastFrameWrite = now
        } catch {
            try? FileManager.default.removeItem(at: temporaryURL)
        }
    }

    private func latestFrameURL() -> URL? {
        FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: appGroup)?
            .appendingPathComponent("latest-screen-frame.jpg")
    }

    private func removeLatestFrame() {
        guard let url = latestFrameURL() else { return }
        try? FileManager.default.removeItem(at: url)
    }
}
