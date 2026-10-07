#!/usr/bin/env ruby
# frozen_string_literal: true

# TDNight — agrega los widgets al proyecto de Xcode SIN abrir Xcode.
# Lo corre GitHub Actions (main.yml) en cada build, justo antes de `pod install`.
#
#   ruby scripts/add_widget_target.rb ios/App/App.xcodeproj
#
# Hace dos cosas (es idempotente: si ya está hecho, no repite nada):
#   A) App: agrega al target "App" el plugin WidgetBridge, TDNightViewController
#      y SharedStore.swift, y le pone su archivo de entitlements (App Group).
#   B) Widget: crea el target "TDNightWidget" (extensión WidgetKit), lo incrusta
#      en la app (PlugIns) y le agrega TDNightWidget.swift + SharedStore.swift.
#
# Archivos que espera (relativos a ios/App):
#   TDNightShared/SharedStore.swift
#   TDNightApp/{WidgetBridgePlugin.swift, TDNightViewController.swift, App.entitlements}
#   TDNightWidget/{TDNightWidget.swift, Info.plist, TDNightWidget.entitlements}

require 'xcodeproj'

PROJECT_PATH = ARGV[0] || 'ios/App/App.xcodeproj'
WIDGET_NAME = 'TDNightWidget'

project = Xcodeproj::Project.open(PROJECT_PATH)
project_dir = File.dirname(PROJECT_PATH)

app = project.targets.find { |t| t.name == 'App' } ||
      project.native_targets.find { |t| t.product_type == 'com.apple.product-type.application' }
abort('ERROR: no encontré el target "App" en el proyecto') if app.nil?

# Verifica que los archivos existan antes de tocar nada.
required = %w[
  TDNightShared/SharedStore.swift
  TDNightApp/WidgetBridgePlugin.swift
  TDNightApp/TDNightViewController.swift
  TDNightApp/App.entitlements
  TDNightWidget/TDNightWidget.swift
  TDNightWidget/Info.plist
  TDNightWidget/TDNightWidget.entitlements
]
missing = required.reject { |f| File.exist?(File.join(project_dir, f)) }
abort("ERROR: faltan archivos en #{project_dir}: #{missing.join(', ')}") unless missing.empty?

def find_or_create_group(project, name)
  existing = project.main_group.children.find { |c| c.isa == 'PBXGroup' && (c.path == name || c.name == name) }
  existing || project.main_group.new_group(name, name)
end

def file_ref(group, filename)
  group.files.find { |f| f.path == filename } || group.new_file(filename)
end

def add_sources(target, group, filenames)
  refs = filenames.map { |f| file_ref(group, f) }
  have = target.source_build_phase.files_references.compact.map(&:path)
  fresh = refs.reject { |r| have.include?(r.path) }
  target.add_file_references(fresh) unless fresh.empty?
end

shared_group = find_or_create_group(project, 'TDNightShared')
app_group = find_or_create_group(project, 'TDNightApp')
widget_group = find_or_create_group(project, WIDGET_NAME)

# ---------- A) Lado de la app ----------
add_sources(app, shared_group, %w[SharedStore.swift])
add_sources(app, app_group, %w[WidgetBridgePlugin.swift TDNightViewController.swift])
file_ref(app_group, 'App.entitlements')
app.build_configurations.each do |config|
  current = config.build_settings['CODE_SIGN_ENTITLEMENTS']
  config.build_settings['CODE_SIGN_ENTITLEMENTS'] = 'TDNightApp/App.entitlements' if current.nil? || current.to_s.strip.empty?
end
puts 'OK  App: plugin WidgetBridge, TDNightViewController y SharedStore agregados'

# ---------- B) Extensión del widget ----------
if project.targets.any? { |t| t.name == WIDGET_NAME }
  puts "OK  El target #{WIDGET_NAME} ya existía; no se repite"
else
  widget = project.new_target(:app_extension, WIDGET_NAME, :ios, '16.0')

  add_sources(widget, widget_group, %w[TDNightWidget.swift])
  add_sources(widget, shared_group, %w[SharedStore.swift])
  file_ref(widget_group, 'Info.plist')
  file_ref(widget_group, 'TDNightWidget.entitlements')

  %w[WidgetKit SwiftUI].each do |framework|
    begin
      widget.add_system_framework(framework)
    rescue StandardError => e
      puts "AVISO: no se pudo enlazar #{framework} explícitamente (#{e.message}); Swift lo enlaza solo"
    end
  end

  app_bundle_id = app.build_configurations.first.build_settings['PRODUCT_BUNDLE_IDENTIFIER'].to_s
  app_bundle_id = 'com.tdnight' if app_bundle_id.empty? || app_bundle_id.include?('$')

  widget.build_configurations.each do |config|
    s = config.build_settings
    s['PRODUCT_BUNDLE_IDENTIFIER'] = "#{app_bundle_id}.widget"
    s['PRODUCT_NAME'] = '$(TARGET_NAME)'
    s['INFOPLIST_FILE'] = 'TDNightWidget/Info.plist'
    s['GENERATE_INFOPLIST_FILE'] = 'NO'
    s['CODE_SIGN_ENTITLEMENTS'] = 'TDNightWidget/TDNightWidget.entitlements'
    s['SWIFT_VERSION'] = '5.0'
    s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.0'
    s['TARGETED_DEVICE_FAMILY'] = '1,2'
    s['SDKROOT'] = 'iphoneos'
    s['SKIP_INSTALL'] = 'YES'
    s['CLANG_ENABLE_MODULES'] = 'YES'
    s['LD_RUNPATH_SEARCH_PATHS'] = ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks']
    s['SWIFT_OPTIMIZATION_LEVEL'] = config.name == 'Debug' ? '-Onone' : '-O'
  end

  # Incrustar la extensión dentro de la app (carpeta PlugIns).
  embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
  embed.symbol_dst_subfolder_spec = :plug_ins
  build_file = embed.add_file_reference(widget.product_reference)
  build_file.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
  app.add_dependency(widget)

  # La fase de incrustar va ANTES de los scripts (Pods, etc.) para evitar
  # el error "Cycle inside App" de Xcode.
  begin
    phases = app.build_phases
    script_index = phases.index { |p| p.isa == 'PBXShellScriptBuildPhase' }
    unless script_index.nil?
      phases.delete(embed)
      phases.insert(script_index, embed)
    end
  rescue StandardError => e
    puts "AVISO: no se pudo reordenar la fase de incrustado (#{e.message})"
  end

  puts "OK  Target #{WIDGET_NAME} creado (#{app_bundle_id}.widget) e incrustado en la app"
end

project.save
puts 'OK  Proyecto guardado'
