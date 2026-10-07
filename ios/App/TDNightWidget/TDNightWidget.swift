import WidgetKit
import SwiftUI

// ===================================================================
// TDNight — widgets (pantalla de inicio y pantalla de bloqueo)
//   • Mis notas      : tus notas recientes + botón "Nuevo"  (small, medium, large, bloqueo rectangular)
//   • Juegos         : atajo a los minijuegos               (small, bloqueo circular, bloqueo en línea)
//   • Nueva nota     : atajo para escribir una nota         (small, bloqueo circular, bloqueo en línea)
//   • Atajos         : Juegos · Notas · Nueva · Captura     (medium)
// Los toques abren la app con enlaces tdnight://… que maneja SceneDelegate.swift
// ===================================================================

// MARK: - Estilo

extension Color {
    init(hex: UInt32) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xFF) / 255.0,
                  green: Double((hex >> 8) & 0xFF) / 255.0,
                  blue: Double(hex & 0xFF) / 255.0,
                  opacity: 1.0)
    }
}

enum TD {
    static let bgTop = Color(hex: 0x14172E)
    static let bgBottom = Color(hex: 0x241E4A)
    static let mint = Color(hex: 0x2FE3B0)
    static let ink = Color(hex: 0x0D0F26)
    static let soft = Color.white.opacity(0.65)

    static var background: LinearGradient {
        LinearGradient(colors: [bgTop, bgBottom], startPoint: .topLeading, endPoint: .bottomTrailing)
    }

    static func url(_ text: String) -> URL {
        return URL(string: text) ?? URL(string: "tdnight://notas")!
    }
}

extension View {
    // Fondo de los widgets de la pantalla de inicio (iOS 17 exige containerBackground).
    @ViewBuilder
    func tdWidgetBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { TD.background }
        } else {
            self.background(TD.background)
        }
    }

    // Widgets de la pantalla de bloqueo: fondo transparente.
    @ViewBuilder
    func tdAccessoryBackground() -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(for: .widget) { Color.clear }
        } else {
            self
        }
    }
}

extension WidgetNote {
    var accent: Color {
        switch color {
        case "sage": return Color(hex: 0x7FB59B)
        case "coral": return Color(hex: 0xE8825F)
        case "amber": return Color(hex: 0xE5B547)
        case "mist": return Color(hex: 0x9A9DD0)
        case "rose": return Color(hex: 0xD9809F)
        case "sky": return Color(hex: 0x7DB4DB)
        default: return Color.white.opacity(0.35)
        }
    }

    var displayTitle: String {
        if !title.isEmpty { return title }
        if !body.isEmpty { return String(body.prefix(40)) }
        return "Nota sin título"
    }

    var preview: String {
        return title.isEmpty ? "" : body
    }
}

// MARK: - Widget "Mis notas"

struct NotesEntry: TimelineEntry {
    let date: Date
    let snapshot: NotesSnapshot
    let state: SharedLoadState
}

struct NotesProvider: TimelineProvider {
    func placeholder(in context: Context) -> NotesEntry {
        return NotesEntry(date: Date(), snapshot: sample, state: SharedLoadState.ok)
    }

    func getSnapshot(in context: Context, completion: @escaping (NotesEntry) -> Void) {
        if context.isPreview {
            completion(placeholder(in: context))
        } else {
            completion(current())
        }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NotesEntry>) -> Void) {
        let next = Date().addingTimeInterval(30 * 60)
        completion(Timeline(entries: [current()], policy: .after(next)))
    }

    private func current() -> NotesEntry {
        let result = SharedStore.load()
        return NotesEntry(date: Date(), snapshot: result.snapshot, state: result.state)
    }

    private var sample: NotesSnapshot {
        return NotesSnapshot(total: 3, notes: [
            WidgetNote(id: "1", title: "Letra nueva", body: "Primer verso del beat de anoche", color: "sage", pinned: true, label: "Canciones", updatedAt: 0, checklist: false),
            WidgetNote(id: "2", title: "Pendientes de la uni", body: "☐ Entregar tarea  ☐ Estudiar", color: "amber", pinned: false, label: "Escuela", updatedAt: 0, checklist: true),
            WidgetNote(id: "3", title: "Idea para un TikTok", body: "Mostrar el proceso paso a paso", color: "coral", pinned: false, label: "Tiktoks", updatedAt: 0, checklist: false)
        ])
    }
}

struct NoteRow: View {
    let note: WidgetNote
    let showBody: Bool

    var body: some View {
        Link(destination: TD.url("tdnight://nota/\(note.id)")) {
            HStack(alignment: .top, spacing: 8) {
                Circle()
                    .fill(note.accent)
                    .frame(width: 8, height: 8)
                    .padding(.top, 4)
                VStack(alignment: .leading, spacing: 1) {
                    Text(note.displayTitle)
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(.white)
                        .lineLimit(1)
                    if showBody && !note.preview.isEmpty {
                        Text(note.preview)
                            .font(.system(size: 11))
                            .foregroundColor(TD.soft)
                            .lineLimit(1)
                    }
                }
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

struct NotesWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NotesEntry

    var body: some View {
        switch family {
        case .accessoryRectangular:
            accessoryRect
                .widgetURL(TD.url("tdnight://notas"))
                .tdAccessoryBackground()
        case .systemSmall:
            small
                .widgetURL(TD.url("tdnight://notas"))
                .tdWidgetBackground()
        case .systemMedium:
            listView(maxRows: 3, showBody: false)
                .widgetURL(TD.url("tdnight://notas"))
                .tdWidgetBackground()
        default:
            listView(maxRows: 6, showBody: true)
                .widgetURL(TD.url("tdnight://notas"))
                .tdWidgetBackground()
        }
    }

    private func hint(_ text: String) -> some View {
        Text(text)
            .font(.system(size: 12))
            .foregroundColor(TD.soft)
            .lineLimit(4)
    }

    private var statusMessage: String {
        switch entry.state {
        case .noGroup: return "Sin acceso compartido (App Group). Los atajos funcionan; para ver notas aquí, mira la guía."
        case .noFile: return "Abre TDNight una vez para sincronizar tus notas."
        case .ok: return "Aún no tienes notas. Toca \"Nuevo\" para escribir una."
        }
    }

    private var hasNotes: Bool {
        return entry.state == SharedLoadState.ok && !entry.snapshot.notes.isEmpty
    }

    private var small: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                Image(systemName: "note.text").foregroundColor(TD.mint)
                Text("Mis notas")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(.white)
                Spacer(minLength: 0)
            }
            if hasNotes, let first = entry.snapshot.notes.first {
                Text(first.displayTitle)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.white)
                    .lineLimit(2)
                if !first.preview.isEmpty {
                    Text(first.preview)
                        .font(.system(size: 11))
                        .foregroundColor(TD.soft)
                        .lineLimit(3)
                }
                Spacer(minLength: 0)
                Text("\(entry.snapshot.total) \(entry.snapshot.total == 1 ? "nota" : "notas")")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundColor(TD.mint)
            } else {
                hint(statusMessage)
                Spacer(minLength: 0)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func listView(maxRows: Int, showBody: Bool) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Image(systemName: "note.text").foregroundColor(TD.mint)
                Text("Mis notas")
                    .font(.system(size: 14, weight: .bold))
                    .foregroundColor(.white)
                Spacer(minLength: 0)
                Link(destination: TD.url("tdnight://nueva-nota")) {
                    HStack(spacing: 4) {
                        Image(systemName: "plus")
                        Text("Nuevo")
                    }
                    .font(.system(size: 12, weight: .bold))
                    .foregroundColor(TD.ink)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 5)
                    .background(TD.mint)
                    .clipShape(Capsule())
                }
            }
            if hasNotes {
                ForEach(Array(entry.snapshot.notes.prefix(maxRows))) { note in
                    NoteRow(note: note, showBody: showBody)
                }
                Spacer(minLength: 0)
            } else {
                hint(statusMessage)
                Spacer(minLength: 0)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var accessoryRect: some View {
        VStack(alignment: .leading, spacing: 2) {
            Label("Mis notas", systemImage: "note.text")
                .font(.system(size: 12, weight: .bold))
            if hasNotes {
                ForEach(Array(entry.snapshot.notes.prefix(2))) { note in
                    Text("• " + note.displayTitle)
                        .font(.system(size: 11))
                        .lineLimit(1)
                }
            } else {
                Text(entry.state == SharedLoadState.ok ? "Sin notas aún" : "Abre TDNight para sincronizar")
                    .font(.system(size: 11))
                    .lineLimit(2)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct NotesWidget: Widget {
    let kind = "TDNightNotesWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: NotesProvider()) { entry in
            NotesWidgetView(entry: entry)
        }
        .configurationDisplayName("Mis notas")
        .description("Tus notas recientes y un botón para escribir una nueva.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}

// MARK: - Atajos (Juegos, Nueva nota)

struct ShortcutEntry: TimelineEntry {
    let date: Date
}

struct ShortcutProvider: TimelineProvider {
    func placeholder(in context: Context) -> ShortcutEntry {
        return ShortcutEntry(date: Date())
    }

    func getSnapshot(in context: Context, completion: @escaping (ShortcutEntry) -> Void) {
        completion(ShortcutEntry(date: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ShortcutEntry>) -> Void) {
        completion(Timeline(entries: [ShortcutEntry(date: Date())], policy: .never))
    }
}

struct ShortcutTileView: View {
    @Environment(\.widgetFamily) private var family
    let symbol: String
    let title: String
    let subtitle: String
    let link: String

    var body: some View {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: symbol)
                    .font(.system(size: 22, weight: .semibold))
            }
            .widgetURL(TD.url(link))
            .tdAccessoryBackground()
        case .accessoryInline:
            Label(title, systemImage: symbol)
                .widgetURL(TD.url(link))
                .tdAccessoryBackground()
        default:
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundColor(TD.mint)
                Spacer(minLength: 0)
                Text(title)
                    .font(.system(size: 17, weight: .bold))
                    .foregroundColor(.white)
                Text(subtitle)
                    .font(.system(size: 11))
                    .foregroundColor(TD.soft)
                    .lineLimit(2)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .widgetURL(TD.url(link))
            .tdWidgetBackground()
        }
    }
}

struct GamesShortcutWidget: Widget {
    let kind = "TDNightGamesWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ShortcutProvider()) { _ in
            ShortcutTileView(symbol: "gamecontroller.fill", title: "Juegos", subtitle: "Minijuegos para tu mente", link: "tdnight://juegos")
        }
        .configurationDisplayName("Juegos")
        .description("Atajo directo a los minijuegos de TDNight.")
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryInline])
    }
}

struct NewNoteShortcutWidget: Widget {
    let kind = "TDNightNewNoteWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ShortcutProvider()) { _ in
            ShortcutTileView(symbol: "square.and.pencil", title: "Nueva nota", subtitle: "Escribe una idea ahora", link: "tdnight://nueva-nota")
        }
        .configurationDisplayName("Nueva nota")
        .description("Abre TDNight listo para escribir una nota nueva.")
        .supportedFamilies([.systemSmall, .accessoryCircular, .accessoryInline])
    }
}

// MARK: - Widget "Atajos" (mediano)

struct QuickLinksView: View {
    var body: some View {
        HStack(spacing: 10) {
            tile(symbol: "gamecontroller.fill", title: "Juegos", link: "tdnight://juegos")
            tile(symbol: "note.text", title: "Notas", link: "tdnight://notas")
            tile(symbol: "square.and.pencil", title: "Nueva", link: "tdnight://nueva-nota")
            tile(symbol: "mic.fill", title: "Captura", link: "tdnight://captura")
        }
        .tdWidgetBackground()
    }

    private func tile(symbol: String, title: String, link: String) -> some View {
        Link(destination: TD.url(link)) {
            VStack(spacing: 6) {
                Image(systemName: symbol)
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundColor(TD.mint)
                Text(title)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundColor(.white)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Color.white.opacity(0.08))
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        }
    }
}

struct QuickLinksWidget: Widget {
    let kind = "TDNightQuickLinksWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: ShortcutProvider()) { _ in
            QuickLinksView()
        }
        .configurationDisplayName("Atajos")
        .description("Juegos, Notas, Nueva nota y Captura en un toque.")
        .supportedFamilies([.systemMedium])
    }
}

// MARK: - Paquete

@main
struct TDNightWidgetBundle: WidgetBundle {
    var body: some Widget {
        NotesWidget()
        GamesShortcutWidget()
        NewNoteShortcutWidget()
        QuickLinksWidget()
    }
}
