package main

import (
	"path/filepath"
	"strings"
)

type FileAssociation struct {
	Extension, Name, Executable, Error string
	Problem                            *nativeProblem `json:",omitempty"`
	Current                            bool
}
type FileAssociationState struct {
	Supported          bool
	CanRegisterMachine bool
	Types              []FileAssociation
}
type fileTypeSpec struct{ ext, progID, name string }

var fileTypeSpecs = []fileTypeSpec{
	{".chemdoc", "StructureStudio.Document", "OpenDraw 文档"},
	{".mol", "OpenDraw.Molfile", "MOL 结构"},
	{".sdf", "OpenDraw.SDfile", "SDF 结构集"},
	{".sd", "OpenDraw.SDfile", "SDF 结构集"},
	{".smi", "OpenDraw.SMILES", "SMILES 结构"},
	{".smiles", "OpenDraw.SMILES", "SMILES 结构"},
}

type fileAssociationEntry struct{ Path, Name, Value string }

// Register capabilities/Open With only. Never write extension defaults,
// Explorer UserChoice or the unrelated Office OLE class. The default route
// applies this plan to HKCU; the explicit all-users fallback also uses HKLM.
func fileAssociationPlan(exe string, extensions []string) ([]fileAssociationEntry, error) {
	if !filepath.IsAbs(exe) || strings.ContainsAny(exe, "\x00\"\r\n") {
		return nil, pageErrorf("app.path", "程序路径无效")
	}
	if len(extensions) == 0 || len(extensions) > len(fileTypeSpecs) {
		return nil, pageErrorf("fileType.select", "请选择支持的文件类型")
	}
	selected := map[string]bool{}
	for _, ext := range extensions {
		found := false
		for _, t := range fileTypeSpecs {
			if ext == t.ext {
				found = true
				break
			}
		}
		if !found {
			return nil, pageErrorf("fileType.unsupported", "不能关联文件类型 %q", ext)
		}
		selected[ext] = true
	}
	const caps = `Software\OpenDraw\FileAssociations\Capabilities`
	plan := []fileAssociationEntry{
		{caps, "ApplicationName", "OpenDraw"},
		{caps, "ApplicationDescription", "绘制、编辑和命名化学结构"},
		{caps, "ApplicationIcon", `"` + exe + `",0`},
		{`Software\RegisteredApplications`, "OpenDraw", caps},
	}
	seen := map[string]bool{}
	for _, t := range fileTypeSpecs {
		if selected[t.ext] {
			if !seen[t.progID] {
				p := `Software\Classes\` + t.progID
				plan = append(plan, fileAssociationEntry{p, "", t.name}, fileAssociationEntry{p + `\DefaultIcon`, "", `"` + exe + `",0`}, fileAssociationEntry{p + `\shell\open\command`, "", `"` + exe + `" "%1"`})
				seen[t.progID] = true
			}
			plan = append(plan, fileAssociationEntry{caps + `\FileAssociations`, t.ext, t.progID}, fileAssociationEntry{`Software\Classes\` + t.ext + `\OpenWithProgids`, t.progID, ""})
		}
	}
	return plan, nil
}

func (a *App) FileAssociationStatus() (FileAssociationState, error) {
	return a.pageFileTypes(fileAssociationStatus())
}
func (a *App) ConfigureFileAssociations(extensions []string, allUsers bool) (FileAssociationState, error) {
	if a.embedded {
		return FileAssociationState{}, pageErrorf("fileType.standalone", "请在独立的 OpenDraw 窗口设置默认应用")
	}
	var err error
	if allUsers {
		err = configureFileAssociationsAllUsers(extensions)
	} else {
		err = configureFileAssociations(extensions)
	}
	if err != nil {
		return FileAssociationState{}, err
	}
	return a.pageFileTypes(fileAssociationStatus())
}
func (a *App) OpenFileAssociationSettings(allUsers bool) error {
	if a.embedded {
		return pageErrorf("fileType.standalone", "请在独立的 OpenDraw 窗口设置默认应用")
	}
	return openFileAssociationSettings(allUsers)
}
