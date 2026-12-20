Add-Type -AssemblyName System.Drawing

function Make-Icon {
  param([int]$Size, [string]$Path)

  $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(21, 24, 26))

  $fontSize = [int]($Size * 0.42)
  $font = New-Object System.Drawing.Font(
    'Consolas',
    $fontSize,
    [System.Drawing.FontStyle]::Bold,
    [System.Drawing.GraphicsUnit]::Pixel
  )
  $g.DrawString('27', $font, [System.Drawing.Brushes]::White, ($Size * 0.08), ($Size * 0.35))

  $accent = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(195, 74, 44))
  $g.FillRectangle($accent, ($Size * 0.74), ($Size * 0.2), ($Size * 0.12), ($Size * 0.12))

  $line = [Math]::Max(2, [int]($Size * 0.015))
  $g.FillRectangle([System.Drawing.Brushes]::White, ($Size * 0.08), ($Size * 0.78), ($Size * 0.84), $line)

  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

Make-Icon -Size 180 -Path 'public/apple-touch-icon.png'
Make-Icon -Size 192 -Path 'public/icon-192.png'
Make-Icon -Size 512 -Path 'public/icon-512.png'

Get-ChildItem public/*.png | Select-Object Name, Length
