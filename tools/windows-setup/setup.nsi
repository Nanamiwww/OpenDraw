Unicode true
RequestExecutionLevel user
ManifestDPIAware true
SetFont "Segoe UI" 8
SetFont /LANG=2052 "Microsoft YaHei UI" 8
SetFont /LANG=1028 "Microsoft JhengHei UI" 8
SetFont /LANG=1041 "Yu Gothic UI" 8
SetFont /LANG=1042 "Malgun Gothic" 8
ManifestDPIAwareness PerMonitorV2
ManifestSupportedOS Win10
SetCompressor /FINAL zlib
CRCCheck force
SetDateSave off
ShowInstDetails nevershow
ShowUninstDetails nevershow
!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define Product "OpenDraw 2.0.0"
!define AppPath "$LOCALAPPDATA\Programs\OpenDraw\2.0.0.2301"
!define MUI_ICON "app.ico"
!define MUI_UNICON "app.ico"
!define MUI_ABORTWARNING
!define MUI_UNABORTWARNING
!define MUI_LANGDLL_ALLLANGUAGES
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_FINISHPAGE_RUN "${AppPath}\OpenDraw.exe"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!define MUI_FINISHPAGE_TEXT "$(Done)"
Name "${Product}"
OutFile "OpenDraw-2.0.0-windows-x64-setup.exe"
InstallDir "${AppPath}"
BrandingText "OpenDraw"
VIProductVersion 2.0.0.2301
VIAddVersionKey /LANG=1033 "ProductName" "OpenDraw"
VIAddVersionKey /LANG=1033 "ProductVersion" "2.0.0"
VIAddVersionKey /LANG=1033 "FileVersion" "2.0.0.2301"
VIAddVersionKey /LANG=1033 "FileDescription" "OpenDraw desktop installer"
VIAddVersionKey /LANG=1033 "LegalCopyright" "OpenDraw contributors"
!define MUI_PAGE_HEADER_TEXT "$(Header)"
!define MUI_COMPONENTSPAGE_TEXT_TOP "$(Scope)$\r$\n%LOCALAPPDATA%\Programs\OpenDraw\2.0.0.2301"
!define MUI_PAGE_CUSTOMFUNCTION_SHOW OptionsLayout
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "$(RemoveNote)"
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!include "languages.nsh"

Var Verify
Var Choices

Function OptionsLayout
  ; Keep the full line available for localized option names at high DPI.
  ShowWindow $mui.ComponentsPage.ComponentsText ${SW_HIDE}
  StrCpy $0 $mui.ComponentsPage
  System::Alloc 16
  Pop $1
  System::Call 'user32::GetClientRect(p r0, p r1) i.r2'
  ${If} $2 != 0
    System::Call '*$1(i, i, i .r3, i .r4)'
    IntOp $5 $4 / 4
    IntOp $6 $4 * 57
    IntOp $6 $6 / 100
    IntOp $7 $4 * 87
    IntOp $7 $7 / 100
    IntOp $8 $4 - $7
    StrCpy $0 $mui.ComponentsPage.Components
    System::Call 'user32::MoveWindow(p r0, i 0, i r5, i r3, i r6, i 1)'
    StrCpy $0 $mui.ComponentsPage.SpaceRequired
    System::Call 'user32::MoveWindow(p r0, i 0, i r7, i r3, i r8, i 1)'
  ${EndIf}
  System::Free $1
FunctionEnd

Function .onInit
  SectionSetSize 0 ${RequiredKiB}
  StrCpy $INSTDIR "${AppPath}"
  StrCpy $Verify "0"
  ${GetParameters} $R1
  ${If} $R1 == "/S /CHECK"
  ${OrIf} $R1 == "/CHECK"
    StrCpy $Verify "1"
    SetSilent silent
  ${Else}
    IfSilent 0 normal
    SetErrorLevel 32
    Quit
    normal:
  ${EndIf}
  ${IfNot} ${AtLeastWin10}
  ${OrIfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "Windows 10 / 11 x64" /SD IDOK
    SetErrorLevel 33
    Quit
  ${EndIf}
FunctionEnd

Function un.onInit
  StrCpy $INSTDIR "${AppPath}"
  IfSilent 0 normal
    SetErrorLevel 32
    Quit
  normal:
FunctionEnd

!macro engineFiles
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File "engine.exe"
  File "files.json"
!macroend
!macro CheckExit
  ${If} $0 != 0
    ${If} $0 == 18
      MessageBox MB_OK|MB_ICONSTOP "$(Office)" /SD IDOK
    ${ElseIf} $0 == 19
      MessageBox MB_OK|MB_ICONSTOP "$(Busy)" /SD IDOK
    ${ElseIf} $0 == 16
      MessageBox MB_OK|MB_ICONSTOP "$(Elevated)" /SD IDOK
    ${Else}
      MessageBox MB_OK|MB_ICONSTOP "$(Problem) ($0)" /SD IDOK
    ${EndIf}
    SetErrorLevel $0
    Abort
  ${EndIf}
!macroend

!macro Selected sectionId
  SectionGetFlags ${sectionId} $1
  IntOp $1 $1 & 1
  StrCpy $Choices "$Choices$1"
!macroend

Section "OpenDraw 2.0.0 (x64)" Core
  SectionIn RO
  !insertmacro engineFiles
  SetCompress off
  File "OpenDraw-2.0.0-windows-x64.zip"
  SetCompress auto
  ClearErrors
  WriteUninstaller "$PLUGINSDIR\Remove OpenDraw.exe"
  CreateShortcut /NoWorkingDir "$PLUGINSDIR\OpenDraw.lnk" "${AppPath}\OpenDraw.exe" "" "${AppPath}\OpenDraw.exe" 0
  IfErrors fail ok
  fail:
    SetErrorLevel 34
    Abort
  ok:
SectionEnd
Section "$(MenuLink)" SM
SectionEnd
Section /o "$(DesktopLink)" DS
SectionEnd
Section /o "$(OpenChoice)" OW
SectionEnd
Section
  ${If} $Verify == 1
    StrCpy $Choices "verify"
  ${Else}
    StrCpy $Choices "install-"
    !insertmacro Selected ${SM}
    !insertmacro Selected ${DS}
    !insertmacro Selected ${OW}
  ${EndIf}
  StrCpy $0 "35"
  ClearErrors
  ExecWait '"$PLUGINSDIR\engine.exe" $Choices' $0
  IfErrors 0 +2
  StrCpy $0 35
  SetOutPath "$TEMP"
  !insertmacro CheckExit
  SetErrorLevel 0
SectionEnd
Section "Uninstall"
  !insertmacro engineFiles
  StrCpy $0 "35"
  ClearErrors
  ExecWait '"$PLUGINSDIR\engine.exe" remove' $0
  IfErrors 0 +2
  StrCpy $0 35
  SetOutPath "$TEMP"
  ${If} $0 == 21
    MessageBox MB_OK|MB_ICONINFORMATION "$(Preserved)"
    StrCpy $0 0
  ${EndIf}
  !insertmacro CheckExit
  SetErrorLevel 0
SectionEnd
