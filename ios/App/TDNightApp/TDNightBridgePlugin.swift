// TDNight — plugin local de Capacitor "TDNightBridge" (target de la app).
//  • focusUpdate  → guarda la tarea activa ("Siguiente paso") y "Mi día en 3" en el App Group y recarga el widget "Mi foco".
//                   Acepta datos PARCIALES (tarea/paso desde Inicio; dia/dia3 desde Mi día en 3): lo que no llega se conserva.
//  • authSession  → abre el inicio de sesión de Google con ASWebAuthenticationSession (ventana del sistema) y devuelve la URL de
//                   regreso a JS. No necesita registrar esquemas de URL en Info.plist ni tocar SceneDelegate.
// JS: src/widgetBridge.js (focusUpdate) y src/gcal.js (authSession). Se registra con TDNightViewController.swift
// (scripts/add_focus_integration.rb agrega esa línea solo; ver la guía).
import Foundation
import UIKit
import Capacitor
import WidgetKit
import AuthenticationServices

// Mismo ID de App Group que usa el resto del proyecto: se lee del perfil de aprovisionamiento con el que se firmó la app
// (así coincide con lo que Sideloadly/SideStore hayan concedido); respaldo: group.com.tdnight.
enum FocusStoreApp {
    static let clave = "tdnight.focus.v1"
    static let kind = "TDNightFocusWidget"

    static func grupo() -> String {
        if let ruta = Bundle.main.path(forResource: "embedded", ofType: "mobileprovision"),
           let crudo = try? Data(contentsOf: URL(fileURLWithPath: ruta)),
           let texto = String(data: crudo, encoding: .isoLatin1),
           let ini = texto.range(of: "<?xml"),
           let fin = texto.range(of: "</plist>"),
           let datos = String(texto[ini.lowerBound..<fin.upperBound]).data(using: .isoLatin1),
           let obj = try? PropertyListSerialization.propertyList(from: datos, options: [], format: nil) as? [String: Any],
           let derechos = obj["Entitlements"] as? [String: Any],
           let grupos = derechos["com.apple.security.application-groups"] as? [String],
           let primero = grupos.first {
            return primero
        }
        return "group.com.tdnight"
    }

    static func hayContenedor() -> Bool {
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: grupo()) != nil
    }

    static func cargar() -> [String: Any] {
        guard let texto = UserDefaults(suiteName: grupo())?.string(forKey: clave),
              let datos = texto.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: datos) as? [String: Any] else { return [:] }
        return obj
    }

    static func guardar(_ obj: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(obj),
              let datos = try? JSONSerialization.data(withJSONObject: obj),
              let texto = String(data: datos, encoding: .utf8) else { return }
        UserDefaults(suiteName: grupo())?.set(texto, forKey: clave)
    }
}

// Ancla (ventana) sobre la que iOS presenta el inicio de sesión.
final class TDNightAuthAnchor: NSObject, ASWebAuthenticationPresentationContextProviding {
    weak var vc: UIViewController?
    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        if let ventana = vc?.view.window { return ventana }
        let escenas = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return escenas.flatMap { $0.windows }.first(where: { $0.isKeyWindow }) ?? ASPresentationAnchor()
    }
}

@objc(TDNightBridgePlugin)
public class TDNightBridgePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "TDNightBridgePlugin"
    public let jsName = "TDNightBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "focusUpdate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authSession", returnType: CAPPluginReturnPromise)
    ]

    private var sesionGoogle: ASWebAuthenticationSession?
    private let ancla = TDNightAuthAnchor()

    // ---------- Widget "Mi foco" ----------
    @objc func focusUpdate(_ call: CAPPluginCall) {
        var datos = FocusStoreApp.cargar()
        if let t = call.getString("tarea") { datos["tarea"] = String(t.prefix(80)) }
        if let p = call.getString("paso") { datos["paso"] = String(p.prefix(160)) }
        if let d = call.getString("dia") { datos["dia"] = String(d.prefix(10)) }
        if let lista = call.getArray("dia3", JSObject.self) {
            var items: [[String: Any]] = []
            for o in lista.prefix(3) {
                guard let texto = o["texto"] as? String else { continue }
                items.append([
                    "id": (o["id"] as? String) ?? texto,
                    "texto": String(texto.prefix(100)),
                    "hecho": (o["hecho"] as? Bool) ?? false
                ])
            }
            datos["dia3"] = items
        }
        datos["ts"] = Date().timeIntervalSince1970
        FocusStoreApp.guardar(datos)
        WidgetCenter.shared.reloadTimelines(ofKind: FocusStoreApp.kind)
        call.resolve(["ok": true, "shared": FocusStoreApp.hayContenedor()])
    }

    // ---------- Inicio de sesión de Google (OAuth) ----------
    @objc func authSession(_ call: CAPPluginCall) {
        guard let texto = call.getString("url"), let url = URL(string: texto), let esquema = call.getString("scheme") else {
            call.reject("Faltan url o scheme")
            return
        }
        DispatchQueue.main.async {
            let sesion = ASWebAuthenticationSession(url: url, callbackURLScheme: esquema) { [weak self] vuelta, error in
                self?.sesionGoogle = nil
                if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin {
                    call.reject("Cancelado", "CANCELLED")
                    return
                }
                if let error = error {
                    call.reject(error.localizedDescription)
                    return
                }
                guard let vuelta = vuelta else {
                    call.reject("Sin respuesta de Google")
                    return
                }
                call.resolve(["url": vuelta.absoluteString])
            }
            self.ancla.vc = self.bridge?.viewController
            sesion.presentationContextProvider = self.ancla
            sesion.prefersEphemeralWebBrowserSession = false
            self.sesionGoogle = sesion
            if !sesion.start() {
                self.sesionGoogle = nil
                call.reject("No se pudo abrir el inicio de sesión")
            }
        }
    }
}
