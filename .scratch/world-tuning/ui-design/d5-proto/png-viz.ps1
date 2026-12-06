# D5 proto v1.0.1 (design tool, throwaway, NOT a deliverable).
# Changes visualisation for the fin-* re-render.
#   -Mode viz  : for every fin-*.png in -New, write <name> to -VizOut = new image dimmed to 30%
#                with every changed pixel painted magenta (locates changes at a glance).
#   -Mode pair : crop the same rectangle out of <Old>/<Name> and <New>/<Name>, upscale -Scale x
#                (nearest neighbour), stack old over new with a white gap -> -VizOut/<Name>.<x>.<y>.png
# Pure ASCII on purpose: PowerShell 5.1 reads BOM-less .ps1 as ANSI.
param(
  [string]$Mode = 'viz', [string]$Old, [string]$New, [string]$VizOut, [string]$Name = '',
  [int]$X = 0, [int]$Y = 0, [int]$W = 64, [int]$H = 64, [int]$Scale = 4
)
Add-Type -AssemblyName System.Drawing
$code = @'
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class PngViz {
  public static byte[] Bytes(string p, out int w, out int h) {
    using (Bitmap x = new Bitmap(p)) {
      w = x.Width; h = x.Height;
      BitmapData dx = x.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      byte[] px = new byte[w * h * 4]; Marshal.Copy(dx.Scan0, px, 0, px.Length); x.UnlockBits(dx); return px;
    }
  }
  public static void Viz(string a, string b, string o) {
    int w; int h; byte[] px = Bytes(a, out w, out h); byte[] py = Bytes(b, out w, out h);
    Bitmap z = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    BitmapData dz = z.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
    byte[] pz = new byte[w * h * 4];
    for (int i = 0; i < w * h; i++) {
      int o4 = i * 4; int d = Math.Max(Math.Abs(px[o4 + 2] - py[o4 + 2]), Math.Max(Math.Abs(px[o4 + 1] - py[o4 + 1]), Math.Abs(px[o4] - py[o4])));
      if (d > 0) { pz[o4] = 255; pz[o4 + 1] = 0; pz[o4 + 2] = 255; }
      else { pz[o4] = (byte)(py[o4] * 30 / 100); pz[o4 + 1] = (byte)(py[o4 + 1] * 30 / 100); pz[o4 + 2] = (byte)(py[o4 + 2] * 30 / 100); }
      pz[o4 + 3] = 255;
    }
    Marshal.Copy(pz, 0, dz.Scan0, pz.Length); z.UnlockBits(dz);
    z.Save(o, ImageFormat.Png); z.Dispose();
  }
  public static void Crop(string a, string b, string o, int x, int y, int w, int h, int s) {
    int aw; int ah; byte[] pa = Bytes(a, out aw, out ah); int bw; int bh; byte[] pb = Bytes(b, out bw, out bh);
    int cw = w * s; int ch = h * s; int gap = 12;
    Bitmap z = new Bitmap(cw, ch * 2 + gap, PixelFormat.Format32bppArgb);
    using (Graphics g = Graphics.FromImage(z)) {
      g.Clear(Color.White);
      BitmapData dz = z.LockBits(new Rectangle(0, 0, cw, ch * 2 + gap), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
      byte[] pz = new byte[cw * (ch * 2 + gap) * 4];
      for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
        int sa = (j * s) * cw + i * s; int ca = ((y + j) * aw + (x + i)) * 4;
        int cb = ((y + j) * bw + (x + i)) * 4; int sb = ((j * s) + ch + gap) * cw + i * s;
        for (int v = 0; v < s; v++) for (int u = 0; u < s; u++) {
          int oa = (sa + v * cw + u) * 4; pz[oa] = pa[ca]; pz[oa + 1] = pa[ca + 1]; pz[oa + 2] = pa[ca + 2]; pz[oa + 3] = 255;
          int ob = (sb + v * cw + u) * 4; pz[ob] = pb[cb]; pz[ob + 1] = pb[cb + 1]; pz[ob + 2] = pb[cb + 2]; pz[ob + 3] = 255;
        }
      }
      Marshal.Copy(pz, 0, dz.Scan0, pz.Length); z.UnlockBits(dz);
    }
    z.Save(o, ImageFormat.Png); z.Dispose();
  }
}
'@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
if (-not (Test-Path $VizOut)) { New-Item -ItemType Directory -Force -Path $VizOut | Out-Null }
if ($Mode -eq 'viz') {
  Get-ChildItem -Path $New -Filter 'fin-*.png' | Sort-Object Name | ForEach-Object {
    $o = Join-Path $Old $_.Name
    if (Test-Path $o) { [PngViz]::Viz($o, $_.FullName, (Join-Path $VizOut ('viz-' + $_.Name))); 'viz-' + $_.Name }
  }
} elseif ($Mode -eq 'pair') {
  $tag = $Name.Replace('.png', '') + '.' + $X + '.' + $Y + '.' + $W + 'x' + $H
  $o = Join-Path $VizOut ('pair-' + $tag + '.png')
  [PngViz]::Crop((Join-Path $Old $Name), (Join-Path $New $Name), $o, $X, $Y, $W, $H, $Scale)
  $o
} else { 'unknown mode ' + $Mode }
