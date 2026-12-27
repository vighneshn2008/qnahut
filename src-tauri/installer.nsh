; The Electron version, up to 2.2.6, goes away before the first Tauri version goes in. Its own
; uninstaller does that. The quizzes and settings stay, and carry.rs brings them over.

!define BEFORE_KEY "Software\ce031da3-584b-5239-9836-ca39cccf83d8"

!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R7 HKCU "${BEFORE_KEY}" "InstallLocation"
  ${If} $R7 != ""
  ${AndIf} ${FileExists} "$R7\resources\app.asar"
  ${AndIf} ${FileExists} "$R7\Uninstall ${PRODUCTNAME}.exe"
    ; Asks first if it is open.
    !insertmacro CheckIfAppIsRunning "$R7\${PRODUCTNAME}.exe" "${PRODUCTNAME}"
    InitPluginsDir
    CopyFiles /SILENT "$R7\Uninstall ${PRODUCTNAME}.exe" "$PLUGINSDIR\before.exe"
    ExecWait '"$PLUGINSDIR\before.exe" /S /currentuser _?=$R7' $R8
    DetailPrint "The version before: $R8"
    SetOutPath $INSTDIR
  ${EndIf}
!macroend
