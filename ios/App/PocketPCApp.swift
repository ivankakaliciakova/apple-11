import SwiftUI
import WebKit

@main
struct PocketPCApp: App {
    var body: some Scene {
        WindowGroup {
            GameView()
                .ignoresSafeArea()
                .statusBarHidden()
                .persistentSystemOverlays(.hidden)
                .defersSystemGestures(on: .bottom)
        }
    }
}

struct GameView: UIViewRepresentable {
    func makeCoordinator() -> BatteryBridge { BatteryBridge() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "battery")

        let web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        web.backgroundColor = .black
        web.scrollView.isScrollEnabled = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        context.coordinator.web = web

        if let page = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "docs") {
            web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        }
        return web
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// Sends the phone's real battery level to the game, now and on every change.
final class BatteryBridge: NSObject, WKScriptMessageHandler {
    weak var web: WKWebView?

    override init() {
        super.init()
        UIDevice.current.isBatteryMonitoringEnabled = true
        for name in [UIDevice.batteryLevelDidChangeNotification,
                     UIDevice.batteryStateDidChangeNotification,
                     UIApplication.didBecomeActiveNotification] {
            NotificationCenter.default.addObserver(self, selector: #selector(send), name: name, object: nil)
        }
    }

    /// The page posts "ready" once it can receive a level.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        send()
        #if targetEnvironment(simulator)
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { [weak self] in
            self?.web?.evaluateJavaScript("document.querySelector('#tbat').textContent + ' ' + Battery.source") { value, error in
                NSLog("BATTERY_SHOWN %@", String(describing: value ?? error ?? "nothing"))
            }
        }
        #endif
    }

    @objc private func send() {
        let device = UIDevice.current
        var level = device.batteryLevel            // 0...1, or -1 when unknown
        #if targetEnvironment(simulator)
        // Simulators have no battery, so the build check supplies a level.
        if let test = ProcessInfo.processInfo.environment["TEST_BATTERY"], let value = Float(test) { level = value }
        #endif
        guard level >= 0 else { return }
        let charging = device.batteryState == .charging || device.batteryState == .full
        web?.evaluateJavaScript("window.NativeBattery && NativeBattery(\(Int((level * 100).rounded())), \(charging))")
    }
}
