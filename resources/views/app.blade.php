<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{ config('app.name', 'نظام إدارة القضايا') }}</title>
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    @inertiaHead
</head>
<body class="antialiased bg-slate-50 font-arabic">
    @inertia
</body>
</html>
