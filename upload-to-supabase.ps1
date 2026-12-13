# RightPath NGO - Upload Assets to Supabase Storage
param(
    [string]$BucketName = "website-assets"
)

$supabaseUrl = "https://dmzvozhodrwnkzhozaxo.supabase.co"
$anonKey = "sb_publishable_AozZd9UnXpP3KpvL1XDDGQ_izvAUe7x"
$assetsDir = "D:\rightpath web\assets\images"

Write-Host "🚀 Starting image upload to Supabase Storage bucket: $BucketName" -ForegroundColor Cyan

$images = Get-ChildItem -Path "$assetsDir\*" -File -Include *.png, *.jpg, *.jpeg, *.webp, *.svg

foreach ($img in $images) {
    $fileName = $img.Name
    $filePath = $img.FullName
    $uploadUri = "$supabaseUrl/storage/v1/object/$BucketName/$fileName"

    $contentType = switch ($img.Extension.ToLower()) {
        ".png"  { "image/png" }
        ".jpg"  { "image/jpeg" }
        ".jpeg" { "image/jpeg" }
        ".webp" { "image/webp" }
        ".svg"  { "image/svg+xml" }
        default { "application/octet-stream" }
    }

    $headers = @{
        "apikey" = $anonKey
        "Authorization" = "Bearer $anonKey"
        "x-upsert" = "true"
    }

    try {
        Write-Host "Uploading $fileName ($([math]::Round($img.Length / 1KB, 1)) KB)..." -NoNewline
        $bytes = [System.IO.File]::ReadAllBytes($filePath)
        $response = Invoke-RestMethod -Uri $uploadUri -Headers $headers -Method Post -Body $bytes -ContentType $contentType
        $publicUrl = "$supabaseUrl/storage/v1/object/public/$BucketName/$fileName"
        Write-Host " Done! ✅" -ForegroundColor Green
        Write-Host "   Public URL: $publicUrl" -ForegroundColor DarkGray
    } catch {
        Write-Host " Failed! ❌" -ForegroundColor Red
        Write-Host "   $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

Write-Host "`n✨ Upload process completed." -ForegroundColor Cyan
