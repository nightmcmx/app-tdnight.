// TDNight — widget "Mi foco" (target TDNightWidget, iOS 16+).
// Muestra el SIGUIENTE PASO y "Mi día en 3". Los datos los escribe la app (TDNightBridgePlugin.focusUpdate) en el App Group;
// aquí solo se leen. Tamaños: chico, mediano y pantalla de bloqueo (rectangular). Tocarlo abre tdnight://inicio.
// Paleta: fondo #0D0914 · tarjeta #171222 · hero #7C3CF8 · crema #F4F1EA · texto secundario #9B92B0.
// IMPORTANTE: este archivo NO trae @main. Debe agregarse al WidgetBundle existente (scripts/add_focus_integration.rb lo hace solo):
//     TDNightFocusWidget()
import SwiftUI
import WidgetKit

private enum FocoPaleta {
    static let fondo = Color(red: 13.0 / 255.0, green: 9.0 / 255.0, blue: 20.0 / 255.0)
    static let tarjeta = Color(red: 23.0 / 255.0, green: 18.0 / 255.0, blue: 34.0 / 255.0)
    static let hero = Color(red: 124.0 / 255.0, green: 60.0 / 255.0, blue: 248.0 / 255.0)
    static let crema = Color(red: 244.0 / 255.0, green: 241.0 / 255.0, blue: 234.0 / 255.0)
    static let suave = Color(red: 155.0 / 255.0, green: 146.0 / 255.0, blue: 176.0 / 255.0)
}

// ---------- datos ----------
struct FocoItem: Identifiable {
    let id: String
    let texto: String
    let hecho: Bool
}

struct FocoDatos {
    var tarea: String = ""
    var paso: String = ""
    var dia3: [FocoItem] = []
    var compartido: Bool = true

    static let demo = FocoDatos(
        tarea: "Organizar el cuarto",
        paso: "Levántate y recoge 3 cosas del piso. Nada más.",
        dia3: [
            FocoItem(id: "1", texto: "Estudiar armonía", hecho: true),
            FocoItem(id: "2", texto: "Mezcla del single", hecho: false),
            FocoItem(id: "3", texto: "Tomar agua", hecho: false)
        ],
        compartido: true
    )
}

enum FocusStoreWidget {
    static let clave = "tdnight.focus.v1"

    // Mismo criterio que la app: el App Group sale del perfil con el que se firmó; respaldo group.com.tdnight.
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

    static func hoyISO() -> String {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = TimeZone.current
        f.dateFormat = "yyyy-MM-dd"
        return f.string(from: Date())
    }

    static func leer() -> FocoDatos {
        let g = grupo()
        guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: g) != nil else {
            var d = FocoDatos()
            d.compartido = false
            return d
        }
        guard let texto = UserDefaults(suiteName: g)?.string(forKey: clave),
              let datos = texto.data(using: .utf8),
              let obj = try? JSONSerialization.jsonObject(with: datos) as? [String: Any] else { return FocoDatos() }
        var d = FocoDatos()
        d.tarea = (obj["tarea"] as? String) ?? ""
        d.paso = (obj["paso"] as? String) ?? ""
        // "Mi día en 3" es de HOY: si lo guardado es de otro día, no se muestra.
        if (obj["dia"] as? String) == hoyISO(), let lista = obj["dia3"] as? [[String: Any]] {
            d.dia3 = lista.prefix(3).compactMap { (it: [String: Any]) -> FocoItem? in
                guard let t = it["texto"] as? String else { return nil }
                return FocoItem(id: (it["id"] as? String) ?? t, texto: t, hecho: (it["hecho"] as? Bool) ?? false)
            }
        }
        return d
    }
}

// ---------- línea de tiempo ----------
struct FocoEntry: TimelineEntry {
    let date: Date
    let datos: FocoDatos
}

struct FocoProvider: TimelineProvider {
    typealias Entry = FocoEntry

    func placeholder(in context: Context) -> FocoEntry {
        return FocoEntry(date: Date(), datos: FocoDatos.demo)
    }

    func getSnapshot(in context: Context, completion: @escaping (FocoEntry) -> Void) {
        completion(FocoEntry(date: Date(), datos: context.isPreview ? FocoDatos.demo : FocusStoreWidget.leer()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<FocoEntry>) -> Void) {
        let entrada = FocoEntry(date: Date(), datos: FocusStoreWidget.leer())
        // La app pide recargar al cambiar algo; esto solo cubre el cambio de día (Mi día en 3 es de hoy) y reintentos.
        let manana = Calendar.current.startOfDay(for: Date()).addingTimeInterval(86400 + 60)
        let pronto = Date().addingTimeInterval(30 * 60)
        completion(Timeline(entries: [entrada], policy: .after(min(manana, pronto))))
    }
}

// ---------- vistas ----------
private extension View {
    // iOS 17 exige containerBackground; en iOS 16 se dibuja el fondo a mano.
    @ViewBuilder
    func focoFondo(_ color: Color, relleno: Bool = true) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(color, for: .widget)
        } else {
            self.padding(relleno ? 12 : 0)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(color)
        }
    }
}

struct FocoWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: FocoEntry

    private var d: FocoDatos { return entry.datos }
    private var pasoTxt: String { return d.paso.isEmpty ? "Abre TDNight para elegir tu siguiente paso" : d.paso }
    private var hechos: Int { return d.dia3.filter { $0.hecho }.count }

    var body: some View {
        Group {
            switch family {
            case .accessoryRectangular:
                rectangular
            case .systemMedium:
                mediano
            default:
                chico
            }
        }
        .widgetURL(URL(string: "tdnight://inicio"))
    }

    // Widget chico: la tarjeta morada con el siguiente paso.
    private var chico: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(d.tarea.isEmpty ? "Siguiente paso" : d.tarea)
                .font(.caption2)
                .foregroundColor(FocoPaleta.crema.opacity(0.8))
                .lineLimit(1)
            Text(pasoTxt)
                .font(.system(size: 15, weight: .bold))
                .foregroundColor(FocoPaleta.crema)
                .lineLimit(5)
                .minimumScaleFactor(0.8)
            Spacer(minLength: 0)
            pie
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .focoFondo(FocoPaleta.hero)
    }

    private var pie: some View {
        Group {
            if !d.compartido {
                Text("Sin acceso compartido")
            } else if d.dia3.isEmpty {
                Text("Mi día en 3: vacío")
            } else {
                Text("Hoy \(hechos)/\(d.dia3.count) ✓")
            }
        }
        .font(.caption2)
        .foregroundColor(FocoPaleta.crema.opacity(0.85))
    }

    // Widget mediano: paso a la izquierda, Mi día en 3 a la derecha.
    private var mediano: some View {
        HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 4) {
                Text(d.tarea.isEmpty ? "Siguiente paso" : d.tarea)
                    .font(.caption2)
                    .foregroundColor(FocoPaleta.crema.opacity(0.8))
                    .lineLimit(1)
                Text(pasoTxt)
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(FocoPaleta.crema)
                    .lineLimit(5)
                    .minimumScaleFactor(0.8)
                Spacer(minLength: 0)
            }
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(FocoPaleta.hero))

            VStack(alignment: .leading, spacing: 6) {
                Text("MI DÍA EN 3")
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(FocoPaleta.suave)
                if !d.compartido {
                    Text("Sin acceso compartido")
                        .font(.caption)
                        .foregroundColor(FocoPaleta.suave)
                } else if d.dia3.isEmpty {
                    Text("Elige tus 3 cosas de hoy en la app")
                        .font(.caption)
                        .foregroundColor(FocoPaleta.suave)
                } else {
                    ForEach(d.dia3) { item in
                        HStack(spacing: 6) {
                            Image(systemName: item.hecho ? "checkmark.circle.fill" : "circle")
                                .foregroundColor(item.hecho ? FocoPaleta.hero : FocoPaleta.suave)
                            Text(item.texto)
                                .font(.caption)
                                .foregroundColor(FocoPaleta.crema)
                                .strikethrough(item.hecho)
                                .lineLimit(1)
                        }
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(12)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(RoundedRectangle(cornerRadius: 18, style: .continuous).fill(FocoPaleta.tarjeta))
        }
        .focoFondo(FocoPaleta.fondo, relleno: false)
    }

    // Pantalla de bloqueo (rectangular).
    private var rectangular: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("Siguiente paso")
                .font(.system(size: 11, weight: .semibold))
            Text(pasoTxt)
                .font(.system(size: 12))
                .lineLimit(2)
            if !d.dia3.isEmpty {
                Text("Hoy \(hechos)/\(d.dia3.count)")
                    .font(.system(size: 10))
                    .opacity(0.8)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .focoFondo(Color.clear, relleno: false)
    }
}

// ---------- el widget (se agrega al WidgetBundle existente) ----------
struct TDNightFocusWidget: Widget {
    let kind: String = "TDNightFocusWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: FocoProvider()) { entry in
            FocoWidgetView(entry: entry)
        }
        .configurationDisplayName("Mi foco")
        .description("Tu siguiente paso y Mi día en 3.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
    }
}
