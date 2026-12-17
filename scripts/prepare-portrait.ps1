param(
  [string]$Source = 'public/portrait.png',
  [string]$Destination = 'public/portrait-cutout.png'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -TypeDefinition @'
using System;
public static class PortraitBackground {
  public static void Remove(byte[] pixels, int width, int height, int stride) {
    var seen = new bool[width * height];
    var queue = new int[width * height];
    int head = 0, tail = 0;
    Action<int, int> visit = (x, y) => {
      if (x < 0 || x >= width || y < 0 || y >= height) return;
      int n = y * width + x, p = y * stride + x * 4;
      if (seen[n]) return;
      seen[n] = true;
      int b = pixels[p], g = pixels[p + 1], r = pixels[p + 2];
      int min = Math.Min(r, Math.Min(g, b)), max = Math.Max(r, Math.Max(g, b));
      if (min > 210 && max - min < 35 || pixels[p + 3] < 12) {
        pixels[p + 3] = 0;
        queue[tail++] = n;
      }
    };
    for (int x = 0; x < width; x++) { visit(x, 0); visit(x, height - 1); }
    for (int y = 0; y < height; y++) { visit(0, y); visit(width - 1, y); }
    while (head < tail) {
      int n = queue[head++], x = n % width, y = n / width;
      visit(x - 1, y); visit(x + 1, y); visit(x, y - 1); visit(x, y + 1);
    }
  }
}
'@

$inputImage = [System.Drawing.Bitmap]::FromFile((Resolve-Path -LiteralPath $Source).Path)
$output = [System.Drawing.Bitmap]::new($inputImage.Width, $inputImage.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$graphics = [System.Drawing.Graphics]::FromImage($output)
$graphics.DrawImageUnscaled($inputImage, 0, 0)
$graphics.Dispose()
try {
  $area = [System.Drawing.Rectangle]::new(0, 0, $output.Width, $output.Height)
  $data = $output.LockBits($area, [System.Drawing.Imaging.ImageLockMode]::ReadWrite, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    $pixels = [byte[]]::new($data.Stride * $data.Height)
    [System.Runtime.InteropServices.Marshal]::Copy($data.Scan0, $pixels, 0, $pixels.Length)
    [PortraitBackground]::Remove($pixels, $data.Width, $data.Height, $data.Stride)
    [System.Runtime.InteropServices.Marshal]::Copy($pixels, 0, $data.Scan0, $pixels.Length)
  } finally {
    $output.UnlockBits($data)
  }
  $output.Save([System.IO.Path]::GetFullPath($Destination), [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $output.Dispose()
  $inputImage.Dispose()
}
