#define AppName "Nazmli"
#define AppVersion "1.0.4"
#define AppExeName "nazmli-desktop.exe"
#define AppUserModelID "AbdelmalekHany.Nazmli"

[Setup]
AppId={{E5617B49-014A-4DBA-9123-78D0C4F07131}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=Nazmli
DefaultDirName={localappdata}\Programs\Nazmli
DefaultGroupName={#AppName}
OutputDir=build\installer
OutputBaseFilename=Nazmli-Setup-{#AppVersion}
SetupIconFile=build\windows\icon.ico
UninstallDisplayIcon={app}\{#AppExeName}
ArchitecturesAllowed=x64
ArchitecturesInstallIn64BitMode=x64
PrivilegesRequired=lowest
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional shortcuts:"

[Files]
Source: "build\bin\{#AppExeName}"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#AppName}"; Filename: "{app}\{#AppExeName}"; AppUserModelID: "{#AppUserModelID}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; AppUserModelID: "{#AppUserModelID}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "Launch {#AppName}"; Flags: nowait postinstall skipifsilent
