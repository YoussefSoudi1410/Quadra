#define MyAppName "Quadra"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "Quadra"
#define MyAppExeName "Quadra.exe"

[Setup]
AppId={{B7A6D48B-2D8B-4C64-9C9A-202612120001}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
DefaultDirName={autopf}\Quadra
DefaultGroupName=Quadra
DisableProgramGroupPage=yes
OutputDir=Release
OutputBaseFilename=Quadra-Setup
SetupIconFile=assets\quadra.ico
UninstallDisplayIcon={app}\Quadra.exe
ArchitecturesInstallIn64BitMode=x64
Compression=lzma2/fast
SolidCompression=no
WizardStyle=modern
PrivilegesRequired=admin

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Additional icons:"; Flags: unchecked

[Files]
Source: "dist\Quadra\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{autoprograms}\Quadra"; Filename: "{app}\Quadra.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\Quadra"; Filename: "{app}\Quadra.exe"; WorkingDir: "{app}"; Tasks: desktopicon

[Run]
Filename: "{app}\Quadra.exe"; Description: "Launch Quadra"; Flags: nowait postinstall skipifsilent
