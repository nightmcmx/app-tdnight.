import Foundation
import Capacitor
import WidgetKit

// Plugin local de Capacitor (no hace falta instalar nada con npm).
// JS: registerPlugin("WidgetBridge").setNotes({ json }) -> escribe el resumen de
// notas en el contenedor compartido y le pide a iOS que refresque los widgets.
@objc(WidgetBridgePlugin)
public class WidgetBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "WidgetBridgePlugin"
    public let jsName = "WidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setNotes", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getStatus", returnType: CAPPluginReturnPromise)
    ]

    @objc func setNotes(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{\"total\":0,\"notes\":[]}"
        let result = SharedStore.write(json: json)
        if result.ok {
            WidgetCenter.shared.reloadAllTimelines()
            call.resolve(["ok": true, "group": SharedStore.groupID()])
        } else {
            call.resolve(["ok": false, "reason": result.reason ?? "unknown", "group": SharedStore.groupID()])
        }
    }

    @objc func getStatus(_ call: CAPPluginCall) {
        let hasGroup = SharedStore.containerURL() != nil
        call.resolve(["hasAppGroup": hasGroup, "group": SharedStore.groupID()])
    }
}
