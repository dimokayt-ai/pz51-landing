Add-Type -AssemblyName System.Drawing
$dir = Split-Path -Parent $PSScriptRoot
$src = Join-Path $dir "images\avatar.jpg"
$tmp = Join-Path $dir "images\avatar-small.jpg"
$img = [System.Drawing.Image]::FromFile($src)
$bmp = New-Object System.Drawing.Bitmap 256, 256
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($img, 0, 0, 256, 256)
$g.Dispose()
$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq "image/jpeg" }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, 85L)
$bmp.Save($tmp, $codec, $ep)
$bmp.Dispose()
$img.Dispose()
Move-Item $tmp $src -Force
$fi = Get-Item $src
Write-Output "avatar: $([math]::Round($fi.Length/1KB)) KB"
