; Lanceur d'OCTORAIL.exe : déballe le jeu dans %LOCALAPPDATA%\OCTORAIL-jeu et le lance. Le dossier reste : le déballage prend
; 6 à 9 secondes, il n'a donc lieu qu'au premier lancement de chaque version, ou si le jeu ne s'est pas fermé normalement.
; Remplace le « portable.nsi » d'electron-builder (tools/build-desktop.mjs le met en place), qui ne montrait rien pendant
; le déballage et laissait deux lancements rapprochés s'effacer leurs fichiers (« ffmpeg.dll was not found »).
!include "common.nsh"
!include "extractAppPackage.nsh"
!include "FileFunc.nsh"

CRCCheck off
WindowIcon Off
AutoCloseWindow True
RequestExecutionLevel ${REQUEST_EXECUTION_LEVEL}

!define /date PAQUET "${VERSION} %Y-%m-%d %H:%M:%S" ; change à chaque construction
!define PRET "$INSTDIR\pret.txt" ; contient PAQUET quand le dossier est complet et que le jeu s'est bien fermé

Var maj ; "1" : lancé par la version précédente, qui se ferme

Function .onInit
  SetSilent silent
  !insertmacro check64BitAndSetRegView
  InitPluginsDir

  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "--maj" $R1
  ${IfNot} ${Errors}
    StrCpy $maj "1"
    Banner::show /NOUNLOAD "OCTORAIL ${VERSION}…"
  ${EndIf}

  ; un seul lancement à la fois : le verrou est tenu jusqu'à la fermeture du jeu, et Windows le rend même après un plantage
  System::Call 'kernel32::CreateMutex(p 0, i 1, t "Local\${UNPACK_DIR_NAME}") p .r1 ?e'
  Pop $0
  ${If} $0 = 183 ; déjà lancé
    StrCpy $2 0
    ${Do}
      ${If} $maj != "1"
        ; le jeu est ouvert : on ramène sa fenêtre
        FindWindow $0 "Chrome_WidgetWin_1" "OCTORAIL"
        ${If} $0 <> 0
          System::Call 'user32::IsIconic(p r0) i .r3'
          ${If} $3 <> 0
            System::Call 'user32::ShowWindow(p r0, i 9)'
          ${EndIf}
          System::Call 'user32::SetForegroundWindow(p r0)'
          Quit
        ${EndIf}
      ${EndIf}
      ; il démarre ou se ferme : on attend l'un ou l'autre
      System::Call 'kernel32::WaitForSingleObject(p r1, i 250) i .r3'
      ${If} $3 = 0
      ${OrIf} $3 = 128
        ${Break}
      ${EndIf}
      IntOp $2 $2 + 1
      ${If} $2 > 240
        MessageBox MB_OK|MB_ICONEXCLAMATION "OCTORAIL est déjà lancé mais ne répond pas. Ferme-le dans le Gestionnaire des tâches (Ctrl+Maj+Échap), puis relance-le.$\r$\n$\r$\nOCTORAIL is already running but not responding. Close it in the Task Manager (Ctrl+Shift+Esc), then start it again."
        Quit
      ${EndIf}
    ${Loop}
  ${EndIf}
  ${If} $maj != "1"
    Banner::show /NOUNLOAD "OCTORAIL…"
  ${EndIf}
FunctionEnd

Section
  StrCpy $INSTDIR "$LOCALAPPDATA\${UNPACK_DIR_NAME}"
  ClearErrors
  FileOpen $6 "${PRET}" r
  FileRead $6 $5
  FileClose $6
  ${If} ${Errors}
  ${OrIf} $5 != "${PAQUET}"
  ${OrIfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${OrIfNot} ${FileExists} "$INSTDIR\ffmpeg.dll"
  ${OrIfNot} ${FileExists} "$INSTDIR\resources\app.asar"
    RMDir /r $INSTDIR
    SetOutPath $INSTDIR
    !ifdef COMPRESS
      SetCompress off
    !endif
    File "/oname=$PLUGINSDIR\jeu.7z" "${APP_64}"
    !ifdef COMPRESS
      SetCompress "${COMPRESS}"
    !endif
    Nsis7z::Extract "$PLUGINSDIR\jeu.7z"
    Delete "$PLUGINSDIR\jeu.7z"
  ${EndIf}
  Delete "${PRET}" ; remis à la fermeture
  SetOutPath $INSTDIR

  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${OrIfNot} ${FileExists} "$INSTDIR\ffmpeg.dll"
  ${OrIfNot} ${FileExists} "$INSTDIR\resources\app.asar"
    Banner::destroy
    MessageBox MB_OK|MB_ICONEXCLAMATION "OCTORAIL n'a pas pu se préparer. Il faut 600 Mo libres sur le disque, et que l'antivirus laisse passer le jeu.$\r$\n$\r$\nOCTORAIL could not unpack. It needs 600 MB of free disk space, and your antivirus must allow it."
    SetOutPath $EXEDIR
    RMDir /r $INSTDIR
    SetErrorLevel 1
    Quit
  ${EndIf}

  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_DIR", "$EXEDIR").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_FILE", "$EXEPATH").r0'
  System::Call 'Kernel32::SetEnvironmentVariable(t, t)i ("PORTABLE_EXECUTABLE_APP_FILENAME", "${APP_FILENAME}").r0'
  ${StdUtils.GetAllParameters} $R0 0

  ; le bandeau reste jusqu'à ce que la fenêtre du jeu soit visible (ou que le jeu s'arrête)
  ${StdUtils.ExecShellWaitEx} $0 $1 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "open" "$R0"
  ${If} $0 == "ok"
    StrCpy $6 $1 "" 6 ; « hProc:000001A4 »
    StrCpy $6 "0x$6"
    StrCpy $2 0
    ${Do}
      System::Call 'kernel32::WaitForSingleObject(p r6, i 100) i .r3'
      ${If} $3 = 0
        ${Break}
      ${EndIf}
      FindWindow $4 "Chrome_WidgetWin_1" "OCTORAIL"
      ${If} $4 <> 0
        System::Call 'user32::IsWindowVisible(p r4) i .r3'
        ${If} $3 <> 0
          ${Break}
        ${EndIf}
      ${EndIf}
      IntOp $2 $2 + 1
      ${If} $2 > 300
        ${Break}
      ${EndIf}
    ${Loop}
    Banner::destroy
    ${StdUtils.WaitForProcEx} $0 $1
  ${Else}
    Banner::destroy
    ExecWait '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" $R0' $0
  ${EndIf}
  SetErrorLevel $0

  ${If} $0 == 0
    FileOpen $6 "${PRET}" w
    FileWrite $6 "${PAQUET}"
    FileClose $6
  ${EndIf}
SectionEnd
