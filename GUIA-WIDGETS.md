# Guía — Widgets de TDNight (actualización 1, sin cambiar de versión)

La app sigue siendo **TDNight v. 1.0**. Esta actualización agrega widgets para la pantalla de inicio y la de bloqueo.

## Qué trae

| Widget | Dónde se puede poner | Qué hace |
|---|---|---|
| **Mis notas** | Inicio: chico, mediano y grande · Bloqueo: rectangular | Muestra tus notas recientes (las ancladas primero). En mediano y grande trae un botón **+ Nuevo**. Tocar una nota la abre directo en el editor. |
| **Juegos** | Inicio: chico · Bloqueo: circular y en línea | Atajo directo a los minijuegos. |
| **Nueva nota** | Inicio: chico · Bloqueo: circular y en línea | Abre la app lista para escribir una nota. |
| **Atajos** (agregado por mí) | Inicio: mediano | 4 botones: Juegos, Notas, Nueva, Captura. |

Los atajos abren la app con enlaces `tdnight://…`. Además, mejoré los accesos rápidos del ícono (mantener presionado): la app ahora espera a estar lista antes de abrir la pestaña, así ya no se pierde el toque cuando estaba cerrada.

## Importante: lo que NO pude probar
No tengo Xcode aquí, así que **no pude compilar el código de Swift ni correr el script que agrega el widget**. Lo escribí con cuidado y le puse redes de seguridad:
- Si agregar el widget falla, GitHub restaura el proyecto original y compila la app **sin widgets** (siempre te queda un `.ipa` que funciona como hasta ahora).
- Si compilar con widgets falla, hace una segunda compilación sin widgets.
- En ambos casos, la pestaña **Summary** de la ejecución te dice qué pasó, y se sube un archivo `build-logs` para que me lo pases.

## El punto delicado: ver tus notas en el widget
Para que el widget lea tus notas, iOS exige un permiso llamado **App Group**. Con una cuenta gratis de Apple, Apple a veces no lo concede a las apps instaladas con Sideloadly. Por eso:
- Los **atajos (Juegos, Nueva nota, Atajos) funcionan seguro**, no necesitan ese permiso.
- El widget **Mis notas** mostrará tus notas **solo si iOS concede el App Group**. Si no, verás en el widget el mensaje "Sin acceso compartido" y en la app saldrá **un aviso rojo (máximo una vez al día)** explicándolo. Los botones de abrir y de **+ Nuevo** siguen funcionando.
- Para aumentar las probabilidades, la compilación genera **dos .ipa**:
  - `App-unsigned-appgroup.ipa` → trae el permiso de App Group incrustado. **Prueba este primero.**
  - `App-unsigned.ipa` → el normal. Úsalo si el otro da error al instalar.
- Si de verdad no se logra con la cuenta gratis, las opciones son AltStore/SideStore (suelen manejar App Groups) o la cuenta de Apple Developer de pago ($99/año). Dime y lo vemos.

## Paso 1 — Subir los archivos a GitHub
1. Descarga y extrae `TDNight-widgets.zip` (clic derecho → Extraer todo). Adentro hay 4 carpetas: `.github`, `ios`, `scripts` y `src`.
2. Abre tu repositorio en GitHub → **Add file → Upload files**.
3. **Arrastra las 4 carpetas** (`.github`, `ios`, `scripts`, `src`) a la zona de subida. GitHub respeta las rutas y reemplaza los archivos que ya existen.
   - Si no ves la carpeta `.github`, en el Explorador de Windows activa **Ver → Mostrar → Elementos ocultos**.
4. Abajo, deja "Commit directly to the main branch" y toca **Commit changes**. Eso lanza la compilación.

Se **reemplazan**: `src/App.jsx`, `ios/App/App/SceneDelegate.swift`, `ios/App/App/Info.plist`, `.github/workflows/main.yml`. Son **nuevos**: `src/Minijuegos.jsx` (sin cambios si ya lo subiste), `scripts/add_widget_target.rb` y las carpetas `ios/App/TDNightShared`, `TDNightApp` y `TDNightWidget`.

## Paso 2 — Revisar la compilación
1. Pestaña **Actions** → entra a la ejecución más reciente. Tarda unos minutos.
2. Al terminar, baja a **Summary** y lee los mensajes:
   - ✅ "El widget quedó incrustado en la app" → todo bien.
   - ✅ "Se generó App-unsigned-appgroup.ipa" → tienes los dos .ipa.
   - ⚠️ "…se compila la app SIN widgets" → los widgets no entraron en esta build. Descarga el artefacto `build-logs` y pásamelo.
3. Descarga el artefacto **app-unsigned-ipa** (es un .zip; extráelo y verás los .ipa).

## Paso 3 — Instalar
1. En Sideloadly, arrastra `App-unsigned-appgroup.ipa`.
2. **NO actives** la opción "Remove app extensions" (si la activas, se quita el widget).
3. **No borres la app antes de instalar**: instalar encima conserva tus notas y datos. Si la borras, los pierdes.
4. Una cuenta gratis permite pocas apps activas y pocos identificadores de app por semana. El widget usa un identificador extra (`com.tdnight.widget`). Si Sideloadly marca "App ID limit", espera unos días o dime para buscar otra salida.
5. Si el .ipa con App Group falla al instalar, repite con `App-unsigned.ipa`.

## Paso 4 — Poner los widgets
- **Pantalla de inicio:** mantén presionado un espacio vacío → botón **+** (arriba a la izquierda) → busca **TDNight** → elige el widget y el tamaño → **Agregar widget**.
- **Pantalla de bloqueo:** mantén presionada la pantalla de bloqueo → **Personalizar** → **Pantalla de bloqueo** → toca el área de widgets (debajo de la hora, o encima) → busca **TDNight**.

## Qué probar y avisarme
1. ¿Aparece TDNight en la lista de widgets? (si no, el widget no entró en la build).
2. ¿El widget **Juegos** abre directo los minijuegos? ¿**Nueva nota** abre el editor? Pruébalos con la app cerrada y con la app abierta.
3. ¿El widget **Mis notas** muestra tus notas? Si no, ¿qué mensaje dice? ¿Salió el aviso rojo en la app?
4. En el widget mediano de notas: ¿el botón **+ Nuevo** abre una nota nueva? ¿Tocar una nota la abre?
5. En la pantalla de bloqueo: ¿se ven bien los widgets circulares y el rectangular?
6. ¿Siguen funcionando los accesos rápidos al mantener presionado el ícono?
