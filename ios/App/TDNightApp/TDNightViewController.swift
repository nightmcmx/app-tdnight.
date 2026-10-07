import UIKit
import Capacitor

// Controlador principal de TDNight: igual que CAPBridgeViewController, pero
// registra el plugin local WidgetBridge. SceneDelegate lo busca por nombre
// (NSClassFromString), así que si este archivo no está en el proyecto, la app
// sigue compilando y funcionando con el controlador normal.
@objc(TDNightViewController)
class TDNightViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(WidgetBridgePlugin())
    }
}
