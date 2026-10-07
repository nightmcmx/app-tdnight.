import UIKit
import WebKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = makeRootViewController()
        window?.makeKeyAndVisible()

        // Quick Action o enlace de widget que abrió la app desde CERO (estaba cerrada).
        // dispatchWhenReady espera a que el JavaScript de la app avise que ya está
        // listo (window.__tdnightReady) antes de mandar el evento.
        if let shortcutItem = connectionOptions.shortcutItem {
            dispatchWhenReady(keyFromShortcut(shortcutItem.type))
        }
        if let url = connectionOptions.urlContexts.first?.url, let key = keyFromURL(url) {
            dispatchWhenReady(key)
        }
    }

    // Quick Action tocado mientras la app YA estaba abierta (activa o en segundo plano).
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        dispatchWhenReady(keyFromShortcut(shortcutItem.type))
        completionHandler(true)
    }

    // Enlace tdnight://… (widgets) con la app ya abierta o en segundo plano.
    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        guard let url = URLContexts.first?.url, let key = keyFromURL(url) else { return }
        dispatchWhenReady(key)
    }

    // Usa TDNightViewController (registra el plugin de widgets) si está en el
    // proyecto; si no, el controlador normal de Capacitor. Así la app compila igual.
    private func makeRootViewController() -> UIViewController {
        if let cls = NSClassFromString("TDNightViewController") as? NSObject.Type,
           let vc = cls.init() as? UIViewController {
            return vc
        }
        return CAPBridgeViewController()
    }

    private func keyFromShortcut(_ type: String) -> String {
        return type.components(separatedBy: ".").last ?? type
    }

    // tdnight://juegos · notas · nueva-nota · nota/<id> · captura · enfoque · salud · inicio
    private func keyFromURL(_ url: URL) -> String? {
        guard url.scheme == "tdnight" else { return nil }
        let host = url.host ?? ""
        switch host {
        case "juegos": return "juegos"
        case "notas": return "notas"
        case "nueva-nota": return "nuevaNota"
        case "captura", "enfoque", "salud", "inicio": return host
        case "nota":
            let id = url.pathComponents.dropFirst().first ?? ""
            return id.isEmpty ? "notas" : "nota:\(id)"
        default: return nil
        }
    }

    private func webView() -> WKWebView? {
        guard let bridgeVC = window?.rootViewController as? CAPBridgeViewController else { return nil }
        return bridgeVC.bridge?.webView
    }

    private func dispatchWhenReady(_ key: String, tries: Int = 24) {
        let retry = { [weak self] in
            guard tries > 0 else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                self?.dispatchWhenReady(key, tries: tries - 1)
            }
        }
        guard let web = webView() else { retry(); return }
        web.evaluateJavaScript("window.__tdnightReady === true") { [weak self] result, _ in
            if (result as? Bool) == true {
                self?.dispatchKey(key)
            } else {
                retry()
            }
        }
    }

    // Manda el evento "tdnight-shortcut" al JavaScript de la app.
    private func dispatchKey(_ key: String) {
        let safe = key.filter { $0.isLetter || $0.isNumber || $0 == ":" || $0 == "_" || $0 == "-" }
        guard !safe.isEmpty, let web = webView() else { return }
        let js = "window.dispatchEvent(new CustomEvent('tdnight-shortcut', { detail: '\(safe)' }));"
        web.evaluateJavaScript(js, completionHandler: nil)
    }
}
