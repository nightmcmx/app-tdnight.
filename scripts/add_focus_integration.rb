#!/usr/bin/env ruby
# frozen_string_literal: true

# TDNight — integra "Foco" (puente nativo + widget "Mi foco") SIN abrir Xcode. Va DESPUÉS de scripts/add_widget_target.rb
# y ANTES de `pod install` en .github/workflows/build-ios.yml. Es idempotente (correrlo dos veces no duplica nada) y nunca
# rompe la compilación: si algo no se puede, lo dice en la pestaña Summary y la app se compila como antes.
#
# Qué hace:
#   1. Agrega ios/App/TDNightApp/TDNightBridgePlugin.swift al target "App".
#   2. Agrega ios/App/TDNightWidget/TDNightFocusWidget.swift al target "TDNightWidget" (si ese target existe).
#   3. Registra el plugin en el TDNightViewController (línea registerPluginInstance) y suma TDNightFocusWidget() al WidgetBundle.
#      Los pasos 3 SOLO se hacen si el paso 1/2 correspondiente salió bien (así nunca queda una referencia sin su archivo).
# Requiere la gema `xcodeproj` (la misma que usa add_widget_target.rb).

ROOT      = File.expand_path('..', __dir__)
IOS       = File.join(ROOT, 'ios', 'App')
XCODEPROJ = File.join(IOS, 'App.xcodeproj')
PLUGIN_REL = 'TDNightApp/TDNightBridgePlugin.swift'
WIDGET_REL = 'TDNightWidget/TDNightFocusWidget.swift'
REG_LINE    = 'bridge?.registerPluginInstance(TDNightBridgePlugin())'
BUNDLE_LINE = 'TDNightFocusWidget()'

$resumen = []
def avisa(msg)
  puts msg
  $resumen << msg
end

# ---- parches de texto (puros; no tocan el proyecto) ----
def parche_registro(texto)
  return [texto, :ya] if texto.include?('TDNightBridgePlugin()')

  re_wb = /^([ \t]*)[^\n]*registerPluginInstance\(\s*WidgetBridgePlugin\(\s*\)\s*\)[^\n]*$/
  if texto =~ re_wb
    return [texto.sub(re_wb) { |m| "#{m}\n#{Regexp.last_match(1)}#{REG_LINE}" }, :ok]
  end

  re_load = /(override\s+func\s+capacitorDidLoad\s*\(\s*\)\s*\{)/
  return [texto.sub(re_load) { "#{Regexp.last_match(1)}\n        #{REG_LINE}" }, :ok] if texto =~ re_load

  [texto, :no_encontrado]
end

def parche_bundle(texto)
  return [texto, :ya] if texto.include?(BUNDLE_LINE)

  re = /(struct\s+\w+\s*:\s*WidgetBundle\s*\{[^{}]*?var\s+body\s*:\s*some\s+Widget\s*\{)/m
  return [texto, :no_encontrado] unless texto =~ re

  [texto.sub(re) { "#{Regexp.last_match(1)}\n        #{BUNDLE_LINE}" }, :ok]
end

# ---- proyecto ----
def agregar(proj, target, rel)
  abs = File.join(IOS, rel)
  unless File.exist?(abs)
    avisa("⚠️ Foco: no encuentro #{rel} en el repositorio (¿se subió la carpeta ios/?).")
    return false
  end
  ref = proj.files.find do |f|
    begin
      File.expand_path(f.real_path.to_s) == File.expand_path(abs)
    rescue StandardError
      false
    end
  end
  ref ||= proj.main_group.new_reference(rel)
  target.add_file_references([ref]) unless target.source_build_phase.files_references.include?(ref)
  true
end

def swift_sin_pods
  Dir.glob(File.join(IOS, '**', '*.swift')).reject { |f| f.include?('/Pods/') || f.end_with?('TDNightBridgePlugin.swift') || f.end_with?('TDNightFocusWidget.swift') } # sin mis propios archivos
end

def aplicar_parche(archivos, patron, funcion, etiqueta)
  archivo = archivos.find { |f| File.read(f) =~ patron }
  if archivo.nil?
    avisa("⚠️ Foco: no encontré dónde agregar #{etiqueta}. Hazlo a mano (ver guía).")
    return
  end
  nuevo, estado = send(funcion, File.read(archivo))
  case estado
  when :ya then avisa("✅ Foco: #{etiqueta} ya estaba en #{File.basename(archivo)}.")
  when :ok
    File.write(archivo, nuevo)
    avisa("✅ Foco: #{etiqueta} agregado en #{File.basename(archivo)}.")
  else
    avisa("⚠️ Foco: #{File.basename(archivo)} no tiene la forma esperada para agregar #{etiqueta}. Hazlo a mano (ver guía).")
  end
end

def principal
  unless File.directory?(XCODEPROJ)
    avisa("⚠️ Foco: no existe #{XCODEPROJ}; se omite.")
    return
  end
  require 'xcodeproj'
  proj   = Xcodeproj::Project.open(XCODEPROJ)
  app    = proj.targets.find { |t| t.name == 'App' }
  widget = proj.targets.find { |t| t.name == 'TDNightWidget' }
  avisa('ℹ️ Foco: no hay target "TDNightWidget" (la compilación va sin widgets); solo se integra el puente.') if widget.nil?

  plugin_ok = app ? agregar(proj, app, PLUGIN_REL) : false
  widget_ok = widget ? agregar(proj, widget, WIDGET_REL) : false
  proj.save if plugin_ok || widget_ok
  avisa('✅ Foco: TDNightBridgePlugin.swift está en el target App.') if plugin_ok
  avisa('✅ Foco: TDNightFocusWidget.swift está en el target TDNightWidget.') if widget_ok

  swifts = swift_sin_pods
  aplicar_parche(swifts, /registerPluginInstance|func\s+capacitorDidLoad/, :parche_registro, 'el registro del plugin TDNightBridge') if plugin_ok
  aplicar_parche(swifts.select { |f| f.include?('TDNightWidget') }, /:\s*WidgetBundle\b/, :parche_bundle, 'el widget "Mi foco" al WidgetBundle') if widget_ok
end

begin
  principal
rescue LoadError => e
  avisa("⚠️ Foco: falta la gema xcodeproj (#{e.message}); no se integró. La app se compila igual.")
rescue StandardError => e
  avisa("⚠️ Foco: no se pudo integrar (#{e.class}: #{e.message}). La app se compila igual.")
end

if ENV['GITHUB_STEP_SUMMARY'] && !ENV['GITHUB_STEP_SUMMARY'].empty?
  File.open(ENV['GITHUB_STEP_SUMMARY'], 'a') do |f|
    f.puts('### Foco (puente nativo + widget "Mi foco")')
    $resumen.each { |l| f.puts("- #{l}") }
  end
end
exit 0
