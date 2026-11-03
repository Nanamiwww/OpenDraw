param([Parameter(Mandatory=$true)][string]$Source,[Parameter(Mandatory=$true)][string]$OutputPrefix,[double]$PixelsPerPoint=2)
# Native Windows in-memory playback, no UI, Office, clipboard or registration.
# Use Windows PowerShell 5.1. OutputPrefix is a path to NEW PNG files.
$ErrorActionPreference='Stop'
$Source=(Resolve-Path -LiteralPath $Source).Path
$OutputPrefix=[IO.Path]::GetFullPath($OutputPrefix)
foreach($suffix in @('-gdi.png','-gdiplus.png')){if(Test-Path -LiteralPath ($OutputPrefix+$suffix)){throw 'Output exists; choose a new prefix.'}}
$raw=[IO.File]::ReadAllBytes($Source)
if($raw.Length -lt 108 -or [BitConverter]::ToUInt32($raw,40) -ne 0x464d4520){throw 'Expected a complete EMF.'}
$width=[Math]::Ceiling(([BitConverter]::ToInt32($raw,32)-[BitConverter]::ToInt32($raw,24))*72.0/2540*$PixelsPerPoint)
$height=[Math]::Ceiling(([BitConverter]::ToInt32($raw,36)-[BitConverter]::ToInt32($raw,28))*72.0/2540*$PixelsPerPoint)
if($width -le 0 -or $height -le 0 -or $width*$height -gt 30000000){throw 'Invalid or excessive offscreen dimensions.'}
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class OpenDrawOffscreen128 {
 [DllImport("gdi32.dll")] static extern bool PlayEnhMetaFile(IntPtr dc,IntPtr emf,ref RECT r);
 [DllImport("gdi32.dll",CharSet=CharSet.Unicode)] static extern IntPtr GetEnhMetaFile(string path);
 [DllImport("gdi32.dll")] static extern bool DeleteEnhMetaFile(IntPtr emf);
 public struct RECT {public int left,top,right,bottom;}
 public static void Render(string source,string path,int width,int height,bool classic) {
  using(var b=new Bitmap(width,height,PixelFormat.Format32bppArgb)) using(var g=Graphics.FromImage(b)) {
   g.Clear(Color.White);
   if(classic){var emf=GetEnhMetaFile(source);if(emf==IntPtr.Zero)throw new Exception("GetEnhMetaFile");var dc=g.GetHdc();try{var r=new RECT{right=width,bottom=height};if(!PlayEnhMetaFile(dc,emf,ref r))throw new Exception("PlayEnhMetaFile");}finally{g.ReleaseHdc(dc);DeleteEnhMetaFile(emf);}}
   else{using(var im=Image.FromFile(source)){g.DrawImage(im,new Rectangle(0,0,width,height));}}
   b.Save(path,ImageFormat.Png);
  }
 }
}
'@
[IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($OutputPrefix))|Out-Null
[OpenDrawOffscreen128]::Render($Source,$OutputPrefix+'-gdi.png',$width,$height,$true)
[OpenDrawOffscreen128]::Render($Source,$OutputPrefix+'-gdiplus.png',$width,$height,$false)
[pscustomobject]@{Scope='Windows in-memory GDI/GDI+ playback, no Office/UI';Width=$width;Height=$height;PixelsPerPoint=$PixelsPerPoint;Source=$Source;OutputPrefix=$OutputPrefix}|ConvertTo-Json
