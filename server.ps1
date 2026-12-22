$port = 8080
$root = "D:\rightpath web"
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
$listener.Prefixes.Add("http://127.0.0.1:$port/")

try {
    $listener.Start()
    Write-Host "RightPath High-Performance Server running at http://localhost:$port/"
} catch {
    Write-Host "Failed to start on $port, trying 8081..."
    $port = 8081
    $listener = New-Object System.Net.HttpListener
    $listener.Prefixes.Add("http://localhost:$port/")
    $listener.Prefixes.Add("http://127.0.0.1:$port/")
    $listener.Start()
    Write-Host "RightPath High-Performance Server running at http://localhost:$port/"
}

$mimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".gif"  = "image/gif"
    ".svg"  = "image/svg+xml"
    ".ico"  = "image/x-icon"
    ".woff" = "font/woff"
    ".woff2"= "font/woff2"
    ".ttf"  = "font/ttf"
}

$compressible = @(".html", ".htm", ".css", ".js", ".json", ".svg")
$fileCache = [hashtable]::Synchronized(@{})

# Concurrent worker pool so parallel browser asset requests never block each other
$runspacePool = [runspacefactory]::CreateRunspacePool(1, 8)
$runspacePool.Open()

$handlerScript = {
    param($context, $root, $mimeTypes, $compressible, $fileCache)
    try {
        $request = $context.Request
        $response = $context.Response

        $urlPath = [System.Uri]::UnescapeDataString($request.Url.LocalPath)
        if ($urlPath -eq "/" -or $urlPath -eq "") {
            $urlPath = "/index.html"
        }

        $relativePath = $urlPath.TrimStart("/").Replace("/", [System.IO.Path]::DirectorySeparatorChar)
        $rootFull = [System.IO.Path]::GetFullPath($root).TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar
        $filePath = [System.IO.Path]::GetFullPath((Join-Path $rootFull $relativePath))
        $pathSegments = $relativePath.Split([char[]]@([System.IO.Path]::DirectorySeparatorChar, '/'), [System.StringSplitOptions]::RemoveEmptyEntries)
        $isBlockedDotPath = ($pathSegments | Where-Object { $_.StartsWith('.') }).Count -gt 0
        $isBlockedExt = [System.IO.Path]::GetExtension($filePath).ToLower() -in @(".ps1", ".md", ".example", ".env")

        $response.AddHeader("X-Content-Type-Options", "nosniff")
        $response.AddHeader("X-Frame-Options", "SAMEORIGIN")
        $response.AddHeader("Referrer-Policy", "strict-origin-when-cross-origin")
        $response.AddHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups")
        $response.AddHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")

        if ($filePath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase) -and ($isBlockedDotPath -or $isBlockedExt)) {
            $response.StatusCode = 403
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
            $response.ContentLength64 = $errBytes.Length
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        } elseif ($filePath.StartsWith($rootFull, [System.StringComparison]::OrdinalIgnoreCase) -and (Test-Path $filePath -PathType Leaf)) {
            $fileInfo = [System.IO.FileInfo]::new($filePath)
            $ext = $fileInfo.Extension.ToLower()
            $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { "application/octet-stream" }
            $response.ContentType = $contentType

            if ($ext -in @(".png", ".jpg", ".jpeg", ".webp", ".svg", ".woff", ".woff2", ".ttf", ".css", ".js")) {
                $response.AddHeader("Cache-Control", "public, max-age=604800")
            } else {
                $response.AddHeader("Cache-Control", "no-cache, must-revalidate")
            }

            $mtimeTicks = $fileInfo.LastWriteTimeUtc.Ticks
            $cached = $fileCache[$filePath]
            if (-not $cached -or $cached.Ticks -ne $mtimeTicks) {
                $rawBytes = [System.IO.File]::ReadAllBytes($filePath)
                $gzipBytes = $null
                if ($ext -in $compressible -and $rawBytes.Length -gt 256) {
                    $ms = New-Object System.IO.MemoryStream
                    $gzip = New-Object System.IO.Compression.GZipStream($ms, [System.IO.Compression.CompressionMode]::Compress)
                    $gzip.Write($rawBytes, 0, $rawBytes.Length)
                    $gzip.Close()
                    $gzipBytes = $ms.ToArray()
                    $ms.Dispose()
                }
                $cached = @{ Ticks = $mtimeTicks; Raw = $rawBytes; Gzip = $gzipBytes }
                $fileCache[$filePath] = $cached
            }

            $acceptEncoding = $request.Headers["Accept-Encoding"]
            if ($cached.Gzip -and $acceptEncoding -and $acceptEncoding.Contains("gzip")) {
                $response.AddHeader("Content-Encoding", "gzip")
                $response.AddHeader("Vary", "Accept-Encoding")
                $response.ContentLength64 = $cached.Gzip.Length
                $response.StatusCode = 200
                $response.OutputStream.Write($cached.Gzip, 0, $cached.Gzip.Length)
            } else {
                $response.ContentLength64 = $cached.Raw.Length
                $response.StatusCode = 200
                $response.OutputStream.Write($cached.Raw, 0, $cached.Raw.Length)
            }
        } else {
            $response.StatusCode = 404
            $errBytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $response.ContentLength64 = $errBytes.Length
            $response.OutputStream.Write($errBytes, 0, $errBytes.Length)
        }
        $response.Close()
    } catch {
        # ignore client disconnects
    }
}

$activeJobs = New-Object System.Collections.ArrayList

while ($listener.IsListening) {
    try {
        $context = $listener.GetContext()
        $ps = [powershell]::Create()
        $ps.RunspacePool = $runspacePool
        [void]$ps.AddScript($handlerScript).AddArgument($context).AddArgument($root).AddArgument($mimeTypes).AddArgument($compressible).AddArgument($fileCache)
        $handle = $ps.BeginInvoke()
        [void]$activeJobs.Add(@{ PS = $ps; Handle = $handle })

        # Reap completed jobs
        for ($i = $activeJobs.Count - 1; $i -ge 0; $i--) {
            if ($activeJobs[$i].Handle.IsCompleted) {
                $activeJobs[$i].PS.EndInvoke($activeJobs[$i].Handle)
                $activeJobs[$i].PS.Dispose()
                $activeJobs.RemoveAt($i)
            }
        }
    } catch {
        # ignore listener interruptions
    }
}
