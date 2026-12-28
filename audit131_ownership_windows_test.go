//go:build windows
package main

import("context";"encoding/json";"os";"os/exec";"path/filepath";"testing";"time")

// Peer is only this test binary waiting on a temporary file. No Office,
// registry, clipboard, COM activation, windows or desktop input.
func TestAudit131SyntheticPeerOwner(t *testing.T){
 if dir:=os.Getenv("OPENDRAW_AUDIT131_PEER");dir!=""{
  until:=time.Now().Add(8*time.Second)
  for time.Now().Before(until){if _,e:=os.Stat(filepath.Join(dir,"peer-release"));e==nil{os.Exit(0)};time.Sleep(10*time.Millisecond)}
  os.Exit(0)
 }
}

func TestAudit131UnclaimedShutdownPreservesOtherRunMode(t *testing.T){
 dir:=t.TempDir();t.Setenv("LOCALAPPDATA",dir)
 peer:=exec.Command(os.Args[0],"-test.run=^TestAudit131SyntheticPeerOwner$")
 peer.Env=append(os.Environ(),"OPENDRAW_AUDIT131_PEER="+dir)
 if e:=peer.Start();e!=nil{t.Fatal(e)}
 defer func(){_ =os.WriteFile(filepath.Join(dir,"peer-release"),[]byte("release"),0600);_ =peer.Wait()}()
 pid:=uint32(peer.Process.Pid);created,ok:=processCreated(pid);if !ok{t.Fatal("peer identity unavailable")}
 rec:=diagRecord{Controller:pid,Created:created,Dir:filepath.Join(dir,"peer-owned-report"),TestMode:true}
 writeDiagRecord(rec)
 if e:=setOleTestMode(true);e!=nil{t.Fatal(e)}
 before,err:=os.ReadFile(testModePath());if err!=nil{t.Fatal(err)}
 diagCtl.mu.Lock();diagCtl.st=DiagState{};diagCtl.cancel=nil;diagCtl.done=nil;diagCtl.mu.Unlock()
 diagCleanMu.Lock()
 unlocked:=false
 defer func(){if !unlocked{diagCleanMu.Unlock()};_ =setOleTestMode(false)}()
 // Normal control: closing a window with no locally running diagnosis does
 // not remove another controller's file.
 diagShutdown(time.Second)
 control:=oleTestModeActive()
 if !control{t.Fatal("idle control removed foreign mode")}
 st,e:=prepareDiagnosticOnly(t);if e!=nil||!st.Running{t.Fatalf("prepare did not start: %+v %v",st,e)}
 // Claim cannot have been acquired: the lock is held and the foreign owner
 // record is unchanged/alive. Cancellation must not clean that owner's mode.
 diagShutdown(2*time.Second)
 after,readErr:=os.ReadFile(testModePath())
 remaining,hasRecord:=readDiagRecord()
 diagCleanMu.Unlock();unlocked=true
 result:=map[string]any{"idleControlModePreserved":control,"peerAlive":procAlive(pid,created),"claimWasBlocked":true,"peerRecordPreserved":hasRecord&&remaining.Controller==pid&&remaining.Created==created&&remaining.Dir==rec.Dir,"beforeMode":string(before),"afterMode":string(after),"afterReadError":readErrString(readErr),"state":diagSnapshot()}
 if out:=os.Getenv("OPENDRAW_AUDIT131_OUTPUT");out!=""{b,_:=json.MarshalIndent(result,"","  ");_ =os.WriteFile(filepath.Join(out,"unclaimed-shutdown-result.json"),b,0600)}
 if readErr!=nil||string(after)!=string(before){t.Errorf("unclaimed local diagnosis shutdown removed another still-live controller's test mode: %v",result)}
}
func readErrString(e error)string{if e==nil{return ""};return e.Error()}

// Static compile-time reference only: no probe is called by these tests.
var _ = context.Background
