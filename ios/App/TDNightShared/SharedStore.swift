import Foundation

// Archivo COMPARTIDO: lo compilan la app (target App) y el widget (target TDNightWidget).
// Guarda y lee el resumen de notas en el contenedor compartido (App Group).

struct WidgetNote: Codable, Identifiable {
    let id: String
    let title: String
    let body: String
    let color: String
    let pinned: Bool
    let label: String
    let updatedAt: Double
    let checklist: Bool
}

struct NotesSnapshot: Codable {
    let total: Int
    let notes: [WidgetNote]
    static let empty = NotesSnapshot(total: 0, notes: [])
}

enum SharedLoadState {
    case ok       // se leyeron las notas
    case noGroup  // iOS no dio acceso compartido (App Group)
    case noFile   // hay acceso, pero la app aún no ha sincronizado
}

enum SharedStore {
    static let fallbackGroup = "group.com.tdnight"
    static let fileName = "notes.json"

    // Al instalar con Sideloadly/AltStore, el identificador del grupo puede cambiar.
    // Por eso se lee el que realmente trae el perfil de aprovisionamiento firmado
    // (embedded.mobileprovision); si no se encuentra, se usa el de respaldo.
    static func groupID() -> String {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url),
           let text = String(data: data, encoding: .isoLatin1),
           let start = text.range(of: "<?xml"),
           let end = text.range(of: "</plist>") {
            let xml = String(text[start.lowerBound..<end.upperBound])
            if let xmlData = xml.data(using: .utf8),
               let plist = try? PropertyListSerialization.propertyList(from: xmlData, options: [], format: nil) as? [String: Any],
               let entitlements = plist["Entitlements"] as? [String: Any],
               let groups = entitlements["com.apple.security.application-groups"] as? [String],
               let first = groups.first {
                return first
            }
        }
        return fallbackGroup
    }

    static func containerURL() -> URL? {
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: groupID())
    }

    static func fileURL() -> URL? {
        return containerURL()?.appendingPathComponent(fileName)
    }

    static func write(json: String) -> (ok: Bool, reason: String?) {
        guard let url = fileURL() else { return (false, "no_app_group") }
        do {
            try Data(json.utf8).write(to: url, options: .atomic)
            return (true, nil)
        } catch {
            return (false, "write_failed: \(error.localizedDescription)")
        }
    }

    static func load() -> (snapshot: NotesSnapshot, state: SharedLoadState) {
        guard let url = fileURL() else { return (NotesSnapshot.empty, SharedLoadState.noGroup) }
        guard let data = try? Data(contentsOf: url) else { return (NotesSnapshot.empty, SharedLoadState.noFile) }
        guard let snapshot = try? JSONDecoder().decode(NotesSnapshot.self, from: data) else {
            return (NotesSnapshot.empty, SharedLoadState.noFile)
        }
        return (snapshot, SharedLoadState.ok)
    }
}
