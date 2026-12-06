# D5 proto v1.0.1 re-render check (design tool, throwaway, NOT a deliverable).
# Pixel-diff every fin-*.png in -New against the same name in -Old.
# Reports: differing pixel count, bounding box, max channel delta, and a coarse
# 64px-bucket map (digits = log2(count)+1, '.' = identical) so changes can be located.
# Pure ASCII on purpose: PowerShell 5.1 reads BOM-less .ps1 as ANSI.
param([string]$Old, [string]$New)
Add-Type -AssemblyName System.Drawing
$code = @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class PngDiff {
  public static string Run(string a, string b) {
    using (Bitmap x = new Bitmap(a)) using (Bitmap y = new Bitmap(b)) {
      int w = x.Width, h = x.Height;
      if (w != y.Width || h != y.Height) return "SIZE " + w + "x" + h + " vs " + y.Width + "x" + y.Height;
      BitmapData dx = x.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      BitmapData dy = y.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
      byte[] px = new byte[w * h * 4]; byte[] py = new byte[w * h * 4];
      Marshal.Copy(dx.Scan0, px, 0, px.Length); Marshal.Copy(dy.Scan0, py, 0, py.Length);
      x.UnlockBits(dx); y.UnlockBits(dy);
      long n = 0; int minx = w, miny = h, maxx = -1, maxy = -1, maxd = 0;
      int tw = (w + 63) / 64, th = (h + 63) / 64; long[] grid = new long[tw * th];
      for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
        int o = (j * w + i) * 4;
        int d = Math.Max(Math.Abs(px[o + 2] - py[o + 2]), Math.Max(Math.Abs(px[o + 1] - py[o + 1]), Math.Abs(px[o] - py[o])));
        if (d > 0) { n++; if (d > maxd) maxd = d; if (i < minx) minx = i; if (i > maxx) maxx = i; if (j < miny) miny = j; if (j > maxy) maxy = j; grid[(j / 64) * tw + i / 64]++; }
      }
      if (n == 0) return "IDENTICAL " + w + "x" + h;
      System.Text.StringBuilder sb = new System.Text.StringBuilder();
      sb.Append(w + "x" + h + " diff=" + n + " bbox=[" + minx + "," + miny + ".." + maxx + "," + maxy + "] maxd=" + maxd);
      sb.Append("\n    map 64px buckets (digit = differ count in bucket, capped at 9):");
      for (int t = 0; t < th; t++) { sb.Append("\n    "); for (int s = 0; s < tw; s++) { long c = grid[t * tw + s]; sb.Append(c == 0 ? "." : (c > 9 ? "9" : c.ToString())); } }
      return sb.ToString();
    }
  }
}
'@
Add-Type -TypeDefinition $code -ReferencedAssemblies System.Drawing
Get-ChildItem -Path $New -Filter 'fin-*.png' | Sort-Object Name | ForEach-Object {
  $o = Join-Path $Old $_.Name
  if (-not (Test-Path $o)) { 'NOOLD  ' + $_.Name } else { $_.Name + ' : ' + [PngDiff]::Run($o, $_.FullName) }
}
