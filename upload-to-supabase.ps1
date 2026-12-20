# RightPath NGO - Upload Assets to Supabase Storage
param(
    [string]$BucketName = "website-assets",
    [string]$SupabaseUrl = $env:SUPABASE_URL,
    [string]$ApiKey = $(if ($env:SUPABASE_SERVICE_ROLE_KEY) { $env:SUPABASE_SERVICE_ROLE_KEY } else { $env:SUPABASE_ANON_KEY })
)

if ($BucketName -notmatch '^[a-zA-Z0-9_-]+$') {
    Write-Error "Invalid BucketName. Only letters, numbers, hyphens, and underscores are allowed."
    exit 1
}

if (-not $SupabaseUrl -or -not $SupabaseUrl.StartsWith("https://")) {
    Write-Error "Set SUPABASE_URL environment variable (must start with https://) or pass -SupabaseUrl."
    exit 1
}

if (-not $ApiKey) {
    Write-Error "Set SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY environment variable, or pass -ApiKey."
    exit 1
}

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
        "apikey" = $ApiKey
        "Authorization" = "Bearer $ApiKey"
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
