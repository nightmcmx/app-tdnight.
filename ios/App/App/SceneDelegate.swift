import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = CAPBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        // Quick Action que abrió la app desde CERO (la app estaba totalmente cerrada).
        // Se espera un momento a que el WebView termine de cargar y el listener de
        // JS (window.addEventListener("tdnight-shortcut", ...)) ya esté registrado
        // antes de mandarle el evento — si se manda de inmediato, se pierde.
        if let shortcutItem = connectionOptions.shortcutItem {
            let type = shortcutItem.type
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                self?.dispatchShortcut(type)
            }
        }
    }

    // Quick Action tocado mientras la app YA estaba abierta (activa o en segundo plano).
    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
        dispatchShortcut(shortcutItem.type)
        completionHandler(true)
    }

    // Manda el evento "tdnight-shortcut" al JavaScript de la app, con la clave de
    // pestaña como detail (ej. "captura", "notas", "enfoque", "salud").
    private func dispatchShortcut(_ type: String) {
        guard let bridgeVC = window?.rootViewController as? CAPBridgeViewController,
              let webView = bridgeVC.bridge?.webView else { return }
        let key = type.components(separatedBy: ".").last ?? type
        let js = "window.dispatchEvent(new CustomEvent('tdnight-shortcut', { detail: '\(key)' }));"
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
