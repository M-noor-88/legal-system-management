@php
    /*
     * The public system guide — see App\Http\Controllers\GuideController.
     *
     * Self-contained on purpose: inline styles, no Vite entry, no React. It is
     * a document, it must print, and it must work on a server whose assets were
     * built before it existed.
     *
     * 🔴 Arabic only. Latin script appears ONLY inside the credential boxes
     * (`data-latin`) — e-mail addresses and passwords cannot be anything else.
     * GuidePageTest strips those boxes and fails on any other Latin letter.
     * 🔴 No role name is written here: role labels are read from `roles`, and
     * accounts are introduced by the person's name.
     */
    $icons = [
        'scale'     => '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
        'dashboard' => '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
        'users'     => '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
        'briefcase' => '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
        'calendar'  => '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
        'check'     => '<path d="m9 11 3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        'folder'    => '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
        'building'  => '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
        'inbox'     => '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
        'filecheck' => '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/>',
        'repeat'    => '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
        'filetext'  => '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4M10 9H8M16 13H8M16 17H8"/>',
        'receipt'   => '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11"/>',
        'wallet'    => '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
        'chart'     => '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
        'shield'    => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
        'database'  => '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>',
        'sliders'   => '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
        'bell'      => '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
        'history'   => '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
        'globe'     => '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
        'lock'      => '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
        'copy'      => '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
        'login'     => '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
        'arrow'     => '<path d="M19 12H5M12 19l-7-7 7-7"/>',
        'eye-off'   => '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
        'clock'     => '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
        'sparkles'  => '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    ];

    $icon = fn (string $name, int $size = 20): string =>
        '<svg xmlns="http://www.w3.org/2000/svg" width="'.$size.'" height="'.$size.'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$icons[$name].'</svg>';

    $n = fn ($value): string => number_format((float) $value);

    $levelLabels = ['full' => 'كامل', 'partial' => 'جزئي', 'read' => 'اطّلاع', 'own' => 'المُسنَد فقط', 'none' => '—'];

    /** Roles that can open a module, as chips: label + level. */
    $whoCan = fn (string $module): array => array_values(array_filter(
        array_map(fn (array $role) => ['label' => $role['label'], 'level' => $role['areas'][$module] ?? 'none'], $roles),
        fn (array $r) => $r['level'] !== 'none',
    ));

    $staffByKey = collect($staff)->keyBy('key');
    $who = fn (string $key): ?string => $staffByKey[$key]['name'] ?? null;

    $L = $labels;
    $list = fn (string $group): string => implode('، ', $lists[$group] ?? []);
@endphp
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>دليل النظام — {{ $office }}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
<style>
    :root {
        --navy-950: #0b1430; --navy: #111d3c; --navy-800: #16233f; --navy-700: #1e2f54; --navy-600: #27406f;
        --gold: #c9a227; --gold-soft: #e7cf7a; --gold-ink: #7a5c10; --gold-50: #fbf6e6;
        --ink: #0f172a; --text: #334155; --muted: #64748b; --faint: #94a3b8;
        --line: #e2e8f0; --line-strong: #cbd5e1; --bg: #f6f7fb; --card: #ffffff;
        --blue: #1d4ed8; --blue-50: #eff6ff; --green: #15803d; --green-50: #f0fdf4;
        --amber: #b45309; --amber-50: #fffbeb; --rose: #be123c; --rose-50: #fff1f2;
        --violet: #6d28d9; --violet-50: #f5f3ff; --slate-50: #f1f5f9;
        --radius: 14px; --shadow: 0 1px 2px rgba(15, 23, 42, .05), 0 6px 18px -8px rgba(15, 23, 42, .12);
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; scroll-padding-top: 76px; -webkit-text-size-adjust: 100%; }
    body {
        margin: 0; background: var(--bg); color: var(--text);
        font-family: 'Tajawal', 'Segoe UI', Tahoma, system-ui, sans-serif;
        font-size: 16px; line-height: 1.85;
    }
    a { color: var(--blue); text-decoration: none; }
    a:hover { text-decoration: underline; }
    :focus-visible { outline: 3px solid var(--gold); outline-offset: 2px; border-radius: 6px; }
    h1, h2, h3, h4 { color: var(--ink); line-height: 1.35; margin: 0; }
    p { margin: 0 0 .75rem; }
    .wrap { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 20px; }
    .ltr { direction: ltr; unicode-bidi: isolate; }

    /* ── Hero ───────────────────────────────────────────────────────── */
    .hero {
        position: relative; overflow: hidden; color: #fff;
        background:
            radial-gradient(900px 420px at 85% -10%, rgba(201, 162, 39, .22), transparent 60%),
            radial-gradient(700px 380px at 5% 110%, rgba(39, 64, 111, .9), transparent 60%),
            linear-gradient(160deg, var(--navy-950) 0%, var(--navy) 45%, var(--navy-700) 100%);
    }
    .hero::after {
        content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .07;
        background-image: linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px);
        background-size: 44px 44px; mask-image: linear-gradient(180deg, #000 0%, transparent 85%);
    }
    .hero .wrap { position: relative; z-index: 1; padding-top: 56px; padding-bottom: 64px; }
    .brand { display: flex; align-items: center; gap: 14px; margin-bottom: 36px; }
    .brand-mark {
        width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; flex: none;
        background: linear-gradient(135deg, var(--gold-soft), var(--gold)); color: var(--navy);
        box-shadow: 0 8px 22px -8px rgba(201, 162, 39, .7);
    }
    .brand-name { font-weight: 800; font-size: 17px; }
    .brand-sub { color: rgba(255,255,255,.62); font-size: 13.5px; }
    .hero-grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 48px; align-items: center; }
    .eyebrow {
        display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; font-weight: 700; color: var(--gold-soft);
        background: rgba(201, 162, 39, .12); border: 1px solid rgba(201, 162, 39, .3); padding: 4px 12px; border-radius: 999px;
    }
    .hero h1 { color: #fff; font-size: clamp(30px, 4.4vw, 46px); font-weight: 800; margin: 18px 0 14px; letter-spacing: -.3px; }
    .hero h1 span { color: var(--gold-soft); }
    .nowrap { white-space: nowrap; }
    .hero .lead { color: rgba(255,255,255,.8); font-size: 17.5px; max-width: 640px; margin-bottom: 26px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 30px; }
    .chip-dark {
        font-size: 13.5px; font-weight: 500; color: rgba(255,255,255,.88);
        background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.14); padding: 5px 12px; border-radius: 999px;
    }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
    .btn {
        display: inline-flex; align-items: center; gap: 8px; font: inherit; font-weight: 700; font-size: 15px;
        padding: 11px 18px; border-radius: 11px; border: 1px solid transparent; cursor: pointer; text-decoration: none !important;
        transition: transform .15s ease, background-color .15s ease, border-color .15s ease;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn-gold { background: var(--gold); color: var(--navy-950); }
    .btn-gold:hover { background: var(--gold-soft); }
    .btn-ghost { background: rgba(255,255,255,.06); color: #fff; border-color: rgba(255,255,255,.22); }
    .btn-ghost:hover { background: rgba(255,255,255,.12); }
    .btn-navy { background: var(--navy); color: #fff; }
    .btn-navy:hover { background: var(--navy-700); }
    .btn-line { background: #fff; color: var(--navy); border-color: var(--line-strong); }
    .btn-line:hover { border-color: var(--navy-600); }
    .stat-panel {
        background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.14); border-radius: 18px; padding: 22px;
    }
    .stat-panel h2 { color: rgba(255,255,255,.7); font-size: 14px; font-weight: 700; margin-bottom: 14px; }
    .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .stat { background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.1); border-radius: 12px; padding: 14px 16px; }
    .stat b { display: block; font-size: 28px; font-weight: 800; color: #fff; line-height: 1.2; }
    .stat span { font-size: 13.5px; color: rgba(255,255,255,.66); }
    .stat.gold b { color: var(--gold-soft); }

    /* ── Section navigation ─────────────────────────────────────────── */
    /* Opaque, no backdrop-filter: a blurred sticky bar is re-blurred over the
       content passing beneath it on every scroll frame. */
    .toc {
        position: sticky; top: 0; z-index: 20; background: #fff;
        border-bottom: 1px solid var(--line); box-shadow: 0 1px 0 rgba(15, 23, 42, .03);
    }
    .toc .wrap { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; padding-top: 10px; padding-bottom: 10px; }
    .toc .wrap::-webkit-scrollbar { display: none; }
    .toc a {
        flex: none; font-size: 14.5px; font-weight: 600; color: var(--muted); padding: 7px 13px; border-radius: 9px;
        text-decoration: none; white-space: nowrap;
    }
    .toc a:hover { color: var(--navy); background: var(--slate-50); }
    .toc a.is-active { color: var(--navy); background: var(--gold-50); box-shadow: inset 0 -2px 0 var(--gold); }

    /* ── Sections ───────────────────────────────────────────────────── */
    section { padding: 64px 0 8px; }
    .sec-head { display: flex; gap: 18px; align-items: flex-start; margin-bottom: 26px; }
    .sec-num {
        flex: none; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center;
        background: var(--navy); color: var(--gold-soft); font-weight: 800; font-size: 15px;
    }
    .sec-head h2 { font-size: clamp(23px, 2.6vw, 29px); font-weight: 800; }
    .sec-head p { color: var(--muted); margin: 6px 0 0; max-width: 780px; }
    .card {
        background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow);
    }
    .grid { display: grid; gap: 16px; }
    .grid.top { align-items: start; }
    .g2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .g3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .pillar { padding: 22px; }
    .pillar .ic {
        width: 42px; height: 42px; border-radius: 11px; display: grid; place-items: center; margin-bottom: 14px;
        background: var(--gold-50); color: var(--gold-ink); border: 1px solid #f1e2b3;
    }
    .pillar h3 { font-size: 17px; font-weight: 800; margin-bottom: 6px; }
    .pillar p { color: var(--text); font-size: 15px; margin: 0; }

    /* ── Callouts ───────────────────────────────────────────────────── */
    .note { border-radius: 12px; padding: 14px 18px; font-size: 15px; display: flex; gap: 12px; align-items: flex-start; }
    .note svg { flex: none; margin-top: 4px; }
    .note b { color: inherit; }
    .note-gold { background: var(--gold-50); border: 1px solid #f0dfa8; color: #5c4510; }
    .note-blue { background: var(--blue-50); border: 1px solid #c7d7fe; color: #1e3a8a; }
    .note-slate { background: var(--slate-50); border: 1px solid var(--line); color: var(--text); }
    .note ul { margin: 0; padding-inline-start: 18px; }
    .note li + li { margin-top: 2px; }

    /* ── Tables ─────────────────────────────────────────────────────── */
    .table-wrap { overflow-x: auto; border-radius: var(--radius); }
    table { width: 100%; border-collapse: collapse; font-size: 15px; }
    th {
        text-align: start; font-size: 13.5px; font-weight: 700; color: var(--muted); background: #f8fafc;
        padding: 11px 16px; border-bottom: 1px solid var(--line); white-space: nowrap;
    }
    td { padding: 14px 16px; border-bottom: 1px solid var(--line); vertical-align: top; }
    tr:last-child td { border-bottom: 0; }
    td .who { font-weight: 700; color: var(--ink); }
    td .sub { font-size: 13.5px; color: var(--muted); }
    .role-pill {
        display: inline-block; font-size: 13px; font-weight: 700; padding: 2px 10px; border-radius: 999px;
        background: var(--navy); color: #fff; white-space: nowrap;
    }
    .cred {
        display: inline-flex; align-items: center; gap: 6px; font-family: ui-monospace, Consolas, 'Courier New', monospace;
        font-size: 14px; background: var(--slate-50); border: 1px solid var(--line); border-radius: 8px; padding: 3px 4px 3px 10px;
        color: var(--ink); white-space: nowrap; direction: ltr;
    }
    .copy {
        display: inline-grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; border: 0;
        background: transparent; color: var(--muted); cursor: pointer;
    }
    .copy:hover { background: #e2e8f0; color: var(--navy); }
    .copy.done { color: var(--green); }
    .pw-row { display: flex; flex-wrap: wrap; gap: 10px 20px; align-items: center; padding: 16px 18px; border-bottom: 1px solid var(--line); }
    .pw-row .lbl { font-weight: 700; color: var(--ink); }
    .card-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; padding: 16px 18px; border-bottom: 1px solid var(--line); }
    .card-head h3 { font-size: 17px; font-weight: 800; display: flex; align-items: center; gap: 10px; }

    /* ── Tour ───────────────────────────────────────────────────────── */
    .tour { counter-reset: step; display: grid; gap: 14px; }
    .step { display: grid; grid-template-columns: 56px minmax(0, 1fr); gap: 0; overflow: hidden; }
    .step-num {
        background: linear-gradient(180deg, var(--navy), var(--navy-700)); color: var(--gold-soft);
        font-weight: 800; font-size: 20px; display: flex; justify-content: center; padding-top: 20px;
    }
    .step-body { padding: 18px 22px 20px; }
    .step-top { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 16px; align-items: center; margin-bottom: 8px; }
    .step h3 { font-size: 18px; font-weight: 800; }
    .as {
        display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; color: var(--gold-ink);
        background: var(--gold-50); border: 1px solid #f0dfa8; padding: 3px 11px; border-radius: 999px;
    }
    .step ul { margin: 0; padding-inline-start: 20px; }
    .step li { margin: 3px 0; }
    .try {
        margin-top: 12px; display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; font-size: 14.5px;
        background: var(--green-50); border: 1px dashed #86efac; color: #14532d; border-radius: 10px; padding: 10px 14px;
    }
    .try b { color: #14532d; }
    .example { font-size: 14.5px; margin-top: 10px; color: var(--muted); }
    .example a { font-weight: 700; }

    /* ── Modules ────────────────────────────────────────────────────── */
    .group-title { display: flex; align-items: center; gap: 12px; margin: 34px 0 14px; }
    .group-title h3 { font-size: 19px; font-weight: 800; }
    .group-title::after { content: ''; flex: 1; height: 1px; background: var(--line); }
    .badge-off { font-size: 12.5px; font-weight: 700; color: var(--amber); background: var(--amber-50); border: 1px solid #fde68a; padding: 2px 10px; border-radius: 999px; }
    .module { padding: 20px 22px; display: flex; flex-direction: column; gap: 10px; }
    .module-top { display: flex; align-items: center; gap: 12px; }
    .module-top .ic { width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; background: var(--navy); color: var(--gold-soft); flex: none; }
    .module-top h4 { font-size: 17px; font-weight: 800; }
    .module-top .count { margin-inline-start: auto; font-size: 13px; font-weight: 700; color: var(--navy-600); background: var(--blue-50); padding: 2px 10px; border-radius: 999px; white-space: nowrap; }
    .purpose { font-size: 15px; color: var(--ink); margin: 0; }
    .purpose b { color: var(--gold-ink); }
    .module ul { margin: 0; padding-inline-start: 18px; font-size: 14.5px; }
    .module li { margin: 2px 0; }
    .access { display: flex; flex-wrap: wrap; gap: 6px; padding-top: 10px; border-top: 1px dashed var(--line); margin-top: auto; }
    .access .k { font-size: 12.5px; color: var(--muted); font-weight: 700; margin-inline-end: 2px; align-self: center; }
    .lv { font-size: 12.5px; font-weight: 700; padding: 2px 9px; border-radius: 999px; border: 1px solid transparent; white-space: nowrap; }
    .lv-full { background: var(--navy); color: #fff; }
    .lv-partial { background: var(--blue-50); color: var(--blue); border-color: #c7d7fe; }
    .lv-read { background: var(--slate-50); color: var(--text); border-color: var(--line); }
    .lv-own { background: var(--gold-50); color: var(--gold-ink); border-color: #f0dfa8; }
    .lv-none { color: var(--faint); }
    .lv small { font-weight: 500; opacity: .85; }

    /* ── Workflows ──────────────────────────────────────────────────── */
    .flow { padding: 18px 20px; }
    .flow h4 { font-size: 16px; font-weight: 800; margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
    .flow-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .st { font-size: 13.5px; font-weight: 700; padding: 4px 11px; border-radius: 8px; border: 1px solid var(--line-strong); background: #fff; color: var(--ink); white-space: nowrap; }
    .st.start { background: var(--slate-50); }
    .st.end { background: var(--green-50); border-color: #bbf7d0; color: var(--green); }
    .st.bad { background: var(--rose-50); border-color: #fecdd3; color: var(--rose); }
    .st.wait { background: var(--amber-50); border-color: #fde68a; color: var(--amber); }
    .st.auto { background: var(--violet-50); border-color: #ddd6fe; color: var(--violet); }
    .to { color: var(--faint); display: inline-flex; }
    .flow .also { margin-top: 10px; font-size: 14px; color: var(--muted); display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .legend { display: flex; flex-wrap: wrap; gap: 10px 18px; font-size: 13.5px; color: var(--muted); margin-bottom: 16px; }
    .legend span { display: inline-flex; align-items: center; gap: 6px; }
    .journey { padding: 22px; }
    .journey h4 { font-size: 17px; font-weight: 800; margin-bottom: 14px; }
    .journey ol { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; counter-reset: j; }
    .journey li { counter-increment: j; display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 10px; font-size: 15px; }
    .journey li::before {
        content: counter(j); width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center;
        background: var(--gold-50); color: var(--gold-ink); font-weight: 800; font-size: 13px; border: 1px solid #f0dfa8; margin-top: 2px;
    }
    .journey li b { color: var(--ink); }

    /* ── Matrix ─────────────────────────────────────────────────────── */
    .matrix td, .matrix th { text-align: center; white-space: nowrap; padding: 12px 6px; }
    .matrix td:first-child, .matrix th:first-child { text-align: start; white-space: normal; min-width: 200px; padding-inline-start: 18px; }
    .matrix .rd { font-size: 13px; color: var(--muted); margin-top: 2px; max-width: 250px; line-height: 1.6; }
    .matrix .lv { font-size: 12px; padding: 2px 8px; }

    /* ── Misc ───────────────────────────────────────────────────────── */
    .kv { display: grid; gap: 10px; }
    .kv > div { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 14px; align-items: baseline; padding: 10px 0; border-bottom: 1px dashed var(--line); }
    .kv > div:last-child { border-bottom: 0; }
    .kv .t { font-weight: 800; color: var(--navy); font-variant-numeric: tabular-nums; direction: ltr; text-align: end; }
    .hidden-list { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .hidden-list li { display: flex; gap: 10px; align-items: flex-start; font-size: 15px; }
    .hidden-list svg { flex: none; color: var(--rose); margin-top: 5px; }
    .data-row td:first-child { font-weight: 800; color: var(--ink); white-space: nowrap; }
    .data-row .big { font-size: 20px; font-weight: 800; color: var(--navy); font-variant-numeric: tabular-nums; }
    footer { margin-top: 72px; background: var(--navy-950); color: rgba(255,255,255,.62); font-size: 14px; }
    footer .wrap { padding-top: 28px; padding-bottom: 28px; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
    footer b { color: #fff; }

    @media (max-width: 960px) {
        .hero-grid { grid-template-columns: 1fr; gap: 32px; }
        .g3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 640px) {
        body { font-size: 15.5px; }
        .wrap { padding: 0 16px; }
        .hero .wrap { padding-top: 32px; padding-bottom: 40px; }
        .g2, .g3 { grid-template-columns: 1fr; }
        .stats { grid-template-columns: 1fr 1fr; }
        .step { grid-template-columns: 1fr; }
        .step-num { padding: 8px 18px; justify-content: flex-start; }
        section { padding-top: 48px; }
        .sec-head { gap: 12px; }
        .kv > div { grid-template-columns: 70px minmax(0, 1fr); }
        table.stack thead { display: none; }
        table.stack, table.stack tbody, table.stack tr, table.stack td { display: block; width: 100%; }
        table.stack tr { padding: 12px 16px; border-bottom: 1px solid var(--line); }
        table.stack tr:last-child { border-bottom: 0; }
        table.stack td { padding: 3px 0; border: 0; min-width: 0 !important; }
        table.stack .cred { white-space: normal; word-break: break-all; }
    }
    @media print {
        .toc, .actions, .copy, .try { display: none !important; }
        body { background: #fff; }
        .card { box-shadow: none; break-inside: avoid; }
        section { padding-top: 28px; }
        .hero { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
    @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .btn { transition: none; } }
</style>
</head>
<body>

{{-- ═══ Hero ═══════════════════════════════════════════════════════════ --}}
<header class="hero">
    <div class="wrap">
        <div class="brand">
            <div class="brand-mark">{!! $icon('scale', 24) !!}</div>
            <div>
                <div class="brand-name">{{ $office }}</div>
                <div class="brand-sub">نظام إدارة القضايا لمكاتب المحاماة</div>
            </div>
        </div>

        <div class="hero-grid">
            <div>
                <span class="eyebrow">{!! $icon('sparkles', 15) !!} دليل التعريف بالنظام وعرضه</span>
                <h1>عمل المكتب كلّه <span class="nowrap">في منصة واحدة</span></h1>
                <p class="lead">
                    الموكّلون والقضايا والجلسات والمهام والمستندات، وعقود الأتعاب والفواتير الضريبية والتحصيل@if ($advisory)، والإدارة القانونية لملفات الشركات@endif
                    — مع بوابة خاصة لكل موكّل يتابع منها ما يخصّه وحده.
                </p>
                <div class="chips">
                    <span class="chip-dark">واجهة عربية بالكامل</span>
                    <span class="chip-dark">واجهة للمكتب وبوابة للعملاء</span>
                    <span class="chip-dark">صلاحيات تُركَّب حسب احتياج المكتب</span>
                    <span class="chip-dark">فاتورة ضريبية برمز الاستجابة السريعة</span>
                </div>
                <div class="actions">
                    <a class="btn btn-gold" href="{{ route('login') }}">{!! $icon('login', 18) !!} دخول فريق المكتب</a>
                    <a class="btn btn-ghost" href="{{ route('portal.login') }}">{!! $icon('globe', 18) !!} دخول بوابة العملاء</a>
                    <a class="btn btn-ghost" href="#tour">ابدأ جولة العرض</a>
                </div>
            </div>

            @if ($demoLoaded)
                <div class="stat-panel" aria-label="أرقام بيانات العرض">
                    <h2>في بيانات العرض الآن</h2>
                    <div class="stats">
                        <div class="stat"><b>{{ $n($counts['casesActive']) }}</b><span>القضايا النشطة — من أصل {{ $n($counts['cases']) }}</span></div>
                        <div class="stat"><b>{{ $n($counts['hearingsAhead']) }}</b><span>الجلسات القادمة</span></div>
                        <div class="stat"><b>{{ $n($counts['tasksOpen']) }}</b><span>المهام المفتوحة</span></div>
                        <div class="stat gold"><b>{{ $n($counts['collected']) }}</b><span>إجمالي التحصيل بالريال</span></div>
                        @if ($advisory)
                            <div class="stat"><b>{{ $n($counts['requests']) }}</b><span>الطلبات القانونية</span></div>
                            <div class="stat"><b>{{ $n($counts['obligations']) }}</b><span>الالتزامات المتابَعة</span></div>
                        @else
                            <div class="stat"><b>{{ $n($counts['clients']) }}</b><span>الموكّلون</span></div>
                            <div class="stat"><b>{{ $n($counts['documents']) }}</b><span>المستندات</span></div>
                        @endif
                    </div>
                </div>
            @else
                <div class="stat-panel">
                    <h2>عن هذه النسخة</h2>
                    <p style="color: rgba(255,255,255,.78); margin: 0;">
                        هذه النسخة لا تحتوي بيانات عرض جاهزة، لذلك لا يعرض الدليل حسابات تجريبية ولا أرقاماً.
                        بقية الدليل — الأقسام ودورات العمل والصلاحيات — تصف النظام كما هو.
                    </p>
                </div>
            @endif
        </div>
    </div>
</header>

{{-- ═══ Section navigation ═════════════════════════════════════════════ --}}
<nav class="toc" aria-label="أقسام الدليل">
    <div class="wrap">
        <a href="#overview">نظرة عامة</a>
        @if ($demoLoaded)<a href="#accounts">الحسابات</a>@endif
        <a href="#tour">جولة العرض</a>
        <a href="#modules">أقسام النظام</a>
        <a href="#workflows">دورات العمل</a>
        <a href="#permissions">الصلاحيات</a>
        <a href="#portal">بوابة العملاء</a>
        <a href="#automation">الإشعارات والتذكيرات</a>
        @if ($demoLoaded)<a href="#data">بيانات العرض</a>@endif
    </div>
</nav>

<main class="wrap">

{{-- ═══ 01 Overview ════════════════════════════════════════════════════ --}}
<section id="overview">
    <div class="sec-head">
        <div class="sec-num">01</div>
        <div>
            <h2>نظرة عامة</h2>
            <p>نظام متكامل لإدارة أعمال مكتب المحاماة: من تسجيل الموكّل وفتح القضية وجدولة جلساتها وتدوين محاضرها،
               إلى عقد الأتعاب والفاتورة وسند القبض والتقارير — وكل خطوة محفوظة في سجل يبيّن من فعلها ومتى.</p>
        </div>
    </div>

    <div class="grid g3">
        <div class="card pillar">
            <div class="ic">{!! $icon('briefcase') !!}</div>
            <h3>واجهة المكتب</h3>
            <p>مساحة عمل الفريق. يرى كل مستخدم في القائمة ما تسمح به صلاحياته فقط، ويمنع الخادم ما سواه حتى لو كُتب الرابط يدوياً.</p>
        </div>
        <div class="card pillar">
            <div class="ic">{!! $icon('globe') !!}</div>
            <h3>بوابة العملاء</h3>
            <p>دخول مستقل للموكّل يتابع منه قضاياه وجلساته وفواتيره ومستنداته، ويعتمد عقد الأتعاب أو يرفضه — دون أي اطّلاع على ما يدوّنه المكتب داخلياً.</p>
        </div>
        <div class="card pillar">
            <div class="ic">{!! $icon('shield') !!}</div>
            <h3>صلاحيات تُركَّب ولا تُفرض</h3>
            <p>الدور يُبنى من قائمة صلاحيات دقيقة، ولكل صلاحية نطاق: كل السجلات، أو ما أُسند إلى المستخدم فقط.</p>
        </div>
        <div class="card pillar">
            <div class="ic">{!! $icon('bell') !!}</div>
            <h3>متابعة لا تنتظر أحداً</h3>
            <p>جرس إشعارات داخل النظام، وتذكيرات يومية تلقائية بالجلسات والمهام والفواتير المتأخرة@if ($advisory) ومواعيد العقود والالتزامات@endif.</p>
        </div>
        <div class="card pillar">
            <div class="ic">{!! $icon('receipt') !!}</div>
            <h3>فوترة ضريبية</h3>
            <p>ضريبة القيمة المضافة تُحتسب تلقائياً، والفاتورة تُطبع برمز الاستجابة السريعة وفق المرحلة الأولى من الفوترة الإلكترونية.</p>
        </div>
        <div class="card pillar">
            <div class="ic">{!! $icon('lock') !!}</div>
            <h3>ملفات لا تتسرّب</h3>
            <p>المستندات في تخزين خاص لا يُوصل إليه برابط مباشر؛ كل تنزيل يمرّ عبر النظام وصلاحياته، ولا يرى الموكّل إلا ما شاركه المكتب معه.</p>
        </div>
        @if ($advisory)
            <div class="card pillar" style="grid-column: 1 / -1;">
                <div class="ic">{!! $icon('building') !!}</div>
                <h3>الإدارة القانونية للشركات</h3>
                <p>ملف قانوني لكل شركة: ممثلوها وفريقها القانوني وطلباتها وعقودها والتزاماتها الدورية — مع اعتماد داخلي قبل خروج العمل، واعتماد من الشركة نفسها عبر بوابتها، وتحويل الطلب إلى قضية بضغطة.</p>
            </div>
        @endif
    </div>
</section>

{{-- ═══ 02 Accounts ════════════════════════════════════════════════════ --}}
@if ($demoLoaded)
<section id="accounts">
    <div class="sec-head">
        <div class="sec-num">02</div>
        <div>
            <h2>حسابات العرض</h2>
            <p>حسابات جاهزة للتجربة بكلمة مرور واحدة لكل فئة. الدور الظاهر بجانب كل حساب يُقرأ من النظام نفسه، فإن عُدّلت الأدوار تغيّر هنا أيضاً.</p>
        </div>
    </div>

    <div class="card" style="margin-bottom: 18px;">
        <div class="card-head">
            <h3>{!! $icon('briefcase') !!} فريق المكتب</h3>
            <a class="btn btn-navy" href="{{ route('login') }}">{!! $icon('login', 17) !!} صفحة الدخول</a>
        </div>
        <div class="pw-row">
            <span class="lbl">كلمة المرور لجميع الحسابات:</span>
            <span class="cred" data-latin><span>{{ $passwords['staff'] }}</span><button type="button" class="copy" data-copy="{{ $passwords['staff'] }}" aria-label="نسخ كلمة المرور">{!! $icon('copy', 15) !!}</button></span>
        </div>
        <div class="table-wrap">
            <table class="stack">
                <thead><tr><th>الحساب</th><th>اسم الدخول</th><th>ما يُعرض به</th></tr></thead>
                <tbody>
                @foreach ($staff as $account)
                    <tr>
                        <td style="min-width: 220px;">
                            <div class="who">{{ $account['name'] }}</div>
                            <span class="role-pill">{{ $account['role'] }}</span>
                        </td>
                        <td><span class="cred" data-latin><span>{{ $account['email'] }}</span><button type="button" class="copy" data-copy="{{ $account['email'] }}" aria-label="نسخ اسم الدخول">{!! $icon('copy', 15) !!}</button></span></td>
                        <td style="min-width: 300px;">
                            @switch($account['key'])
                                @case('admin')
                                    إدارة المستخدمين والأدوار ومصفوفة الصلاحيات، والبيانات الرئيسية، وسجل النشاط — مع رؤية كل الأقسام.
                                    @break
                                @case('manager')
                                    العرض الأشمل لعمل المكتب: لوحة التحكم بمؤشراتها المالية، وكل القضايا والجلسات، والتقارير@if ($advisory)، وإسناد الطلبات القانونية واعتمادها@endif.
                                    @break
                                @case('secretary')
                                    تسجيل الموكّلين وفتح القضايا وجدولة الجلسات ورفع المستندات@if ($advisory)، وتسجيل الطلبات القانونية الواردة@endif.
                                    @break
                                @case('lawyer')
                                    العمل اليومي على ما أُسند إليه: قضاياه وجلساته ومهامه@if ($advisory) وطلباته@endif فقط — مثال حيّ على نطاق «المُسنَد فقط».
                                    @break
                                @case('accountant')
                                    الدورة المالية: عقود الأتعاب والفواتير وسندات القبض ومراجعة إثباتات السداد والتقرير المالي.
                                    @break
                            @endswitch
                            @if (! $account['active'])<div class="sub">الحساب معطّل حالياً.</div>@endif
                        </td>
                    </tr>
                @endforeach
                </tbody>
            </table>
        </div>
    </div>

    @if ($portal !== [])
    <div class="card" style="margin-bottom: 18px;">
        <div class="card-head">
            <h3>{!! $icon('globe') !!} بوابة العملاء</h3>
            <a class="btn btn-line" href="{{ route('portal.login') }}">{!! $icon('login', 17) !!} دخول البوابة</a>
        </div>
        <div class="pw-row">
            <span class="lbl">كلمة المرور لحسابات الموكّلين:</span>
            <span class="cred" data-latin><span>{{ $passwords['client'] }}</span><button type="button" class="copy" data-copy="{{ $passwords['client'] }}" aria-label="نسخ كلمة المرور">{!! $icon('copy', 15) !!}</button></span>
        </div>
        <div class="table-wrap">
            <table class="stack">
                <thead><tr><th>الموكّل</th><th>اسم الدخول</th><th>ما يُعرض به</th></tr></thead>
                <tbody>
                @foreach ($portal as $account)
                    <tr>
                        <td style="min-width: 220px;">
                            <div class="who">{{ $account['name'] }}</div>
                            <div class="sub">{{ $account['isCompany'] ? 'منشأة' : 'فرد' }}</div>
                        </td>
                        <td><span class="cred" data-latin><span>{{ $account['email'] }}</span><button type="button" class="copy" data-copy="{{ $account['email'] }}" aria-label="نسخ اسم الدخول">{!! $icon('copy', 15) !!}</button></span></td>
                        <td style="min-width: 300px;">
                            @if ($account['isCompany'])
                                عقد أتعاب سنوي بانتظار موافقة الشركة@if ($advisory)، وطلب قانوني بانتظار اعتمادها يمكن اعتماده أو إعادته بملاحظات، وتقديم طلب جديد ومتابعة عقودها والتزاماتها@endif، ورفع إثبات سداد على فاتورة مدفوعة جزئياً.
                            @else
                                قضية منتهية بحكم لصالحه وصورة الحكم، وعقد أتعاب معدّل بانتظار موافقته بعد أن رفض نسخته الأولى مع ذكر السبب.
                            @endif
                        </td>
                    </tr>
                @endforeach
                </tbody>
            </table>
        </div>
    </div>
    @endif

    <div class="note note-gold">
        {!! $icon('lock', 18) !!}
        <ul>
            <li>كلمات المرور حسّاسة لحالة الأحرف.</li>
            <li>بعد خمس محاولات دخول خاطئة خلال دقيقة يتوقف الدخول مؤقتاً — انتظر دقيقة ثم أعد المحاولة.</li>
            <li>لعرض المكتب والبوابة معاً، افتح البوابة في نافذة تصفّح خاصة حتى لا تتداخل الجلستان.</li>
            <li>هذه حسابات عرض فقط؛ تُحذف أو تُغيَّر كلمات مرورها قبل التشغيل الفعلي.</li>
        </ul>
    </div>
</section>
@endif

{{-- ═══ 03 Tour ════════════════════════════════════════════════════════ --}}
<section id="tour">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '03' : '02' }}</div>
        <div>
            <h2>جولة العرض المقترحة</h2>
            <p>مسار مرتّب يعرض النظام في نحو نصف ساعة: يبدأ بالصورة الكاملة، ثم يتبع القضية والمال@if ($advisory) والإدارة القانونية@endif، وينتهي بالصلاحيات. بجانب كل محطة الحسابُ الأنسب لها.</p>
        </div>
    </div>

    <div class="tour">
        {{-- 1 --}}
        <article class="card step">
            <div class="step-num">1</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>لوحة التحكم — المكتب في شاشة واحدة</h3>
                    @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                </div>
                <ul>
                    <li>مؤشرات القضايا النشطة والجلسات القادمة والمهام المعلّقة، ثم إيراد الشهر والفواتير المتأخرة والمبالغ المستحقة لمن يملك صلاحية المالية.</li>
                    <li>توزيع القضايا حسب النوع، والمهام المعلّقة حسب الأولوية، ومنحنى التحصيل خلال ستة أشهر.</li>
                    <li>أحدث القضايا والجلسات القادمة — ومن نطاقه «المُسنَد فقط» يرى أرقام عمله هو وحده.</li>
                </ul>
            </div>
        </article>

        {{-- 2 --}}
        <article class="card step">
            <div class="step-num">2</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>ملف القضية — كل ما يخصّ النزاع في مكان واحد</h3>
                    @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                </div>
                <ul>
                    <li>تبويبات: نظرة عامة، الأطراف، الملاحظات، الفريق، المستندات، والسجل الذي يحفظ كل تعديل ومن أجراه.</li>
                    <li>الموكّل يُضاف طرفاً تلقائياً عند فتح القضية، وإلى جانبه الخصوم والشهود والخبراء.</li>
                    <li>الجلسات بمحاضرها، وعند التأجيل يُسجَّل موعد الجلسة القادمة في المحضر نفسه.</li>
                    <li>إغلاق القضية بنتيجة — {{ implode(' أو ', $L['outcome']) }} — مع ملاحظة الإغلاق.</li>
                </ul>
                @if (! empty($examples['case']))
                    <div class="example">مثال جاهز: <a href="{{ $examples['case']['url'] }}">«{{ $examples['case']['title'] }}»</a></div>
                @endif
            </div>
        </article>

        {{-- 3 --}}
        <article class="card step">
            <div class="step-num">3</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>الجلسات والتقويم</h3>
                    @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                </div>
                <ul>
                    <li>تقويم شهري يلوّن الجلسات حسب نوعها، وقائمة قابلة للتصفية حسب الحالة والنوع والمسؤول عن الجلسة.</li>
                    <li>جلسة انعقدت ولم يُسجَّل محضرها بعد تبقى «{{ $L['hearing']['scheduled'] }}» حتى يُسجَّل — فلا تضيع جلسة بلا توثيق.</li>
                    <li>المحضر: النتيجة، حضور الموكّل، الوقائع، قرار المحكمة، الإجراء التالي، وموعد الجلسة القادمة.</li>
                    <li>إلغاء الجلسة يُبقي أثرها في السجل بحالة «{{ $L['hearing']['cancelled'] }}».</li>
                </ul>
                <div class="try">{!! $icon('check', 16) !!} <span><b>جرّب الآن:</b> افتح الجلسة المنعقدة التي لم يُسجَّل محضرها وسجّل المحضر، ولاحظ تحوّلها إلى «{{ $L['hearing']['completed'] }}».</span></div>
            </div>
        </article>

        {{-- 4 --}}
        <article class="card step">
            <div class="step-num">4</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>المهام — من يفعل ماذا، ومتى</h3>
                    @if ($who('lawyer'))<span class="as">{!! $icon('login', 14) !!} {{ $who('lawyer') }}</span>@endif
                </div>
                <ul>
                    <li>مؤشرات: إجمالي المهام، المتأخرة عن موعدها، ما يستحق اليوم، وذات الأولوية العالية المفتوحة.</li>
                    <li>مهمة مرتبطة بقضية@if ($advisory) أو بطلب قانوني@endif أو داخلية، بأولوية وموعد استحقاق ومسؤول وتذكير قبل الموعد.</li>
                    <li>«بدء التنفيذ» ثم «إنجاز المهمة»، وما يتجاوز موعده يصبح «{{ $L['task']['overdue'] }}» تلقائياً كل ليلة.</li>
                </ul>
            </div>
        </article>

        {{-- 5 --}}
        <article class="card step">
            <div class="step-num">5</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>المستندات وسرّية الملفات</h3>
                    @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                </div>
                <ul>
                    <li>مكتبة بمجلد لكل قضية، مع حجم الملفات وعدد ما شورك منها مع الموكّل وما رفعه الموكّل بنفسه.</li>
                    <li>مفتاح «مشاركة مع الموكّل»: قبل تفعيله لا يظهر المستند في البوابة إطلاقاً.</li>
                    <li>كل ملف في بيانات العرض حقيقي ويُنزَّل فعلاً — وعليه أنه مستند تجريبي.</li>
                </ul>
            </div>
        </article>

        {{-- 6 --}}
        <article class="card step">
            <div class="step-num">6</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>الدورة المالية كاملة — من العقد إلى التحصيل</h3>
                    @if ($who('accountant'))<span class="as">{!! $icon('login', 14) !!} {{ $who('accountant') }}</span>@endif
                </div>
                <ul>
                    <li>عقد أتعاب@if ($list('contract_type') !== '') ({{ $list('contract_type') }})@endif بجدول دفعات يُحسب تلقائياً، شاملاً الضريبة أو غير شامل لها.</li>
                    <li>فاتورة لكل دفعة، بضريبة محسوبة، وملف للطباعة يحمل بيانات المكتب ورمز الاستجابة السريعة.</li>
                    <li>إثبات سداد رفعه الموكّل من البوابة يصل بإشعار إلى فريق المالية لمراجعته.</li>
                    <li>تسجيل سند القبض يحدّث الفاتورة ثم الدفعة، وسداد آخر دفعة يجعل العقد «{{ $L['contract']['completed'] }}» تلقائياً.</li>
                </ul>
                @if (! empty($examples['invoice']))
                    <div class="try">{!! $icon('check', 16) !!} <span><b>جرّب الآن:</b> افتح <a href="{{ $examples['invoice']['url'] }}">الفاتورة المدفوعة جزئياً</a>، وراجع إثبات السداد المرفق، ثم سجّل سند قبض بالمبلغ المتبقي ولاحظ تحوّلها إلى «{{ $L['invoice']['paid'] }}».</span></div>
                @endif
                @if (! empty($examples['contract']))
                    <div class="example">ثم افتح <a href="{{ $examples['contract']['url'] }}">عقد الأتعاب نفسه</a> ولاحظ جدول دفعاته وقد تغيّرت حالة الدفعة.</div>
                @endif
            </div>
        </article>

        {{-- 7 --}}
        <article class="card step">
            <div class="step-num">7</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>بوابة العميل — تجربة الموكّل</h3>
                    <span class="as">{!! $icon('globe', 14) !!} حساب المنشأة في البوابة</span>
                </div>
                <ul>
                    <li>الرئيسية: القضايا النشطة، العقود بانتظار الموافقة، الفواتير غير المسددة وإجمالي المتبقي، والجلسة القادمة.</li>
                    <li>عقد الأتعاب: اعتماده بضغطة، أو رفضه مع كتابة السبب الذي يصل للمكتب.</li>
                    <li>الفواتير: تنزيلها، ورفع إثبات سداد التحويل البنكي.</li>
                    <li>المستندات: ما شاركه المكتب فقط، ورفع مستند من طرف الموكّل.</li>
                    @if ($advisory)
                        <li>الطلبات القانونية: تقديم طلب جديد، ومتابعة سجلّه، واعتماد ما ينتظر اعتماد الشركة أو إعادته بملاحظات.</li>
                        <li>عقود الشركة والتزاماتها ومواعيدها القادمة.</li>
                    @endif
                </ul>
                <div class="try">{!! $icon('check', 16) !!} <span><b>جرّب الآن:</b> اعتمد عقد الأتعاب المعلّق من البوابة، ثم ارجع إلى واجهة المكتب ولاحظ تحوّله إلى «{{ $L['contract']['active'] }}» ووصول إشعار بذلك.</span></div>
            </div>
        </article>

        @if ($advisory)
            {{-- 8 --}}
            <article class="card step">
                <div class="step-num">8</div>
                <div class="step-body">
                    <div class="step-top">
                        <h3>الإدارة القانونية — صندوق الطلبات</h3>
                        @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                    </div>
                    <ul>
                        <li>مؤشرات: غير المُسنَدة، قيد التنفيذ، المتأخرة عن الاستحقاق، وما ينتظر الاعتماد الداخلي.</li>
                        <li>طلب لم يُسند وتجاوز موعده — والنظام أرسل تنبيه تصعيد لمن يملك الإسناد.</li>
                        <li>سجلّ الطلب يفرّق بين ما تراه الشركة وما يبقى داخلياً، والمرفقات داخلية حتى يُقرَّر مشاركتها.</li>
                        <li>الاعتماد الداخلي أو الإعادة للتنفيذ بسبب مكتوب، ثم — إن لزم — إرسال الطلب لاعتماد الشركة.</li>
                        <li>تحويل الطلب إلى قضية: تنتقل المرفقات والمهام معه، ويبقى الطلب أصلاً للقضية يُشار إليه في ملفها.</li>
                    </ul>
                    @if (! empty($examples['review']))
                        <div class="try">{!! $icon('check', 16) !!} <span><b>جرّب الآن:</b> افتح <a href="{{ $examples['review']['url'] }}">«{{ $examples['review']['title'] }}»</a> واعتمده، أو أعده للتنفيذ مع ذكر السبب.</span></div>
                    @endif
                </div>
            </article>

            {{-- 9 --}}
            <article class="card step">
                <div class="step-num">9</div>
                <div class="step-body">
                    <div class="step-top">
                        <h3>ملف الشركة وعقودها والتزاماتها</h3>
                        @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                    </div>
                    <ul>
                        <li>ملف قانوني بتبويبات: الممثلون، الفريق القانوني، الطلبات، المستندات، عقود الشركة، والالتزامات.</li>
                        <li>مرحلتا «{{ $L['stage']['under_review'] }}» و«{{ $L['stage']['reviewed'] }}» تُحسبان من طلبات المراجعة نفسها، و«{{ $L['stage']['expired'] }}» تُضبط تلقائياً عند انقضاء العقد — لا يكتبها أحد يدوياً.</li>
                        <li>عقد اقترب موعد تجديده وانتهائه معاً، ولكلٍّ منهما تنبيه مستقل.</li>
                        <li>التزامات دورية: إغلاق الدورة يفتح التالية محسوبةً من تاريخ الاستحقاق لا من يوم الإغلاق، فلا ينزاح الموعد سنة بعد سنة.</li>
                    </ul>
                    @if (! empty($examples['company']))
                        <div class="example">مثال جاهز: <a href="{{ $examples['company']['url'] }}">الملف القانوني لـ«{{ $examples['company']['title'] }}»</a></div>
                    @endif
                </div>
            </article>
        @endif

        {{-- 10 --}}
        <article class="card step">
            <div class="step-num">{{ $advisory ? 10 : 8 }}</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>الصلاحيات من زاويتين</h3>
                    @if ($who('lawyer') && $who('admin'))<span class="as">{!! $icon('login', 14) !!} {{ $who('lawyer') }} ثم {{ $who('admin') }}</span>@endif
                </div>
                <ul>
                    <li>بالحساب الأول: لا يظهر القسم المالي في القائمة، ولا تظهر إلا قضاياه وجلساته ومهامه — والخادم يرفض فتح غيرها ولو بالرابط.</li>
                    <li>بالحساب الثاني: «الأدوار والصلاحيات» — أنشئ دوراً باسم يناسب المكتب، واختر صلاحياته من المصفوفة، وحدّد نطاق كل صلاحية.</li>
                    <li>أنشئ مستخدماً بالدور الجديد وادخل بحسابه؛ الفرق يظهر فوراً في القائمة والشاشات.</li>
                </ul>
            </div>
        </article>

        {{-- 11 --}}
        <article class="card step">
            <div class="step-num">{{ $advisory ? 11 : 9 }}</div>
            <div class="step-body">
                <div class="step-top">
                    <h3>التقارير وسجل النشاط</h3>
                    @if ($who('manager'))<span class="as">{!! $icon('login', 14) !!} {{ $who('manager') }}</span>@endif
                </div>
                <ul>
                    <li>التقرير المالي: إجمالي الفواتير والتحصيل والمستحقات، والتحصيل الشهري وحسب طريقة السداد، والفواتير حسب الحالة.</li>
                    <li>تقارير القضايا والجلسات والمهام وأداء المحامين@if ($advisory)، وتقرير الاستشارات بأداء الفريق والوضع الحالي للعقود والالتزامات@endif — كلها بفترة قابلة للتحديد وقابلة للتصدير.</li>
                    <li>سجل النشاط (لمن يملك صلاحيته): من أنشأ ماذا وعدّله ومتى، بقيمه قبل التعديل وبعده.</li>
                </ul>
            </div>
        </article>
    </div>
</section>

{{-- ═══ 04 Modules ═════════════════════════════════════════════════════ --}}
@php
    $access = function (string $module) use ($whoCan, $levelLabels, $roles): string {
        if ($roles === []) {
            return '';
        }
        $html = '<div class="access"><span class="k">متاح لـ</span>';
        foreach ($whoCan($module) as $role) {
            $suffix = in_array($role['level'], ['own', 'read', 'partial'], true) ? ' <small>· '.e($levelLabels[$role['level']]).'</small>' : '';
            $html .= '<span class="lv lv-'.e($role['level']).'">'.e($role['label']).$suffix.'</span>';
        }
        return $html.'</div>';
    };
    $count = fn (string $key): string => $demoLoaded && isset($counts[$key]) ? '<span class="count">في العرض: '.$n($counts[$key]).'</span>' : '';
@endphp
<section id="modules">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '04' : '03' }}</div>
        <div>
            <h2>أقسام النظام</h2>
            <p>كل قسم بهدفه وأبرز ما فيه، ومن يصل إليه بحسب الأدوار المعرّفة في النظام الآن. الأقسام مرتّبة كما تظهر في القائمة الجانبية.</p>
        </div>
    </div>

    {{-- Home --}}
    <div class="group-title"><h3>الرئيسية</h3></div>
    <div class="grid g2">
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('dashboard') !!}</div><h4>لوحة التحكم</h4></div>
            <p class="purpose"><b>الهدف:</b> صورة لحظية لعمل المكتب، يراها كل مستخدم بحدود صلاحياته.</p>
            <ul>
                <li>مؤشرات القضايا النشطة والجلسات القادمة والمهام المعلّقة.</li>
                <li>إيراد الشهر والفواتير المتأخرة والمبالغ المستحقة — لمن يملك صلاحية المالية.</li>
                <li>رسوم: توزيع القضايا، والمهام حسب الأولوية، والتحصيل خلال ستة أشهر.</li>
                <li>أحدث القضايا والجلسات القادمة بضغطة.</li>
            </ul>
            <div class="access"><span class="k">متاحة لكل مستخدمي المكتب</span></div>
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('bell') !!}</div><h4>الإشعارات</h4></div>
            <p class="purpose"><b>الهدف:</b> أن يعرف كل شخص ما يخصّه فور حدوثه، دون أن يبحث عنه.</p>
            <ul>
                <li>جرس بعدد غير المقروء يتحدّث تلقائياً دون إعادة تحميل الصفحة.</li>
                <li>كل إشعار يفتح السجل المعني مباشرة.</li>
                <li>لكل مستخدم اختيار قنواته: البريد الإلكتروني، وواتساب، والرسائل النصية.</li>
            </ul>
            <div class="access"><span class="k">متاحة لكل مستخدمي المكتب</span></div>
        </div>
    </div>

    {{-- Litigation --}}
    <div class="group-title"><h3>إدارة القضايا</h3></div>
    <div class="grid g3">
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('users') !!}</div><h4>العملاء</h4>{!! $count('clients') !!}</div>
            <p class="purpose"><b>الهدف:</b> سجلّ الموكّلين أفراداً ومنشآت، ومنه يُمنح الموكّل دخول البوابة.</p>
            <ul>
                <li>الهوية الوطنية، أو السجل التجاري والرقم الضريبي والمفوَّض بالتوقيع.</li>
                <li>حالة الحساب: نشط، غير نشط، موقوف.</li>
                <li>تفعيل البوابة بكلمة مرور، وعرض أجهزة الموكّل وإنهاء جلساته.</li>
                <li>ملف العميل يجمع قضاياه وبيانات تواصله وملاحظاته.</li>
            </ul>
            {!! $access('clients') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('scale') !!}</div><h4>القضايا</h4>{!! $count('cases') !!}</div>
            <p class="purpose"><b>الهدف:</b> ملف واحد لكل نزاع يجمع أطرافه وجلساته ومستنداته ومهامه وتاريخه.</p>
            <ul>
                <li>رقم قضية تلقائي متسلسل، والمحكمة والدائرة ورقم القضية في ناجز.</li>
                @if ($list('case_type') !== '')<li>الأنواع: {{ $list('case_type') }}.</li>@endif
                <li>الأطراف والملاحظات وفريق العمل والمستندات وسجل التعديلات.</li>
                <li>الإغلاق بنتيجة وملاحظة؛ بعدها تختفي أزرار التعديل وإضافة الجلسات والمهام، ويرفض النظام جدولة جلسة عليها.</li>
            </ul>
            {!! $access('cases') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('calendar') !!}</div><h4>الجلسات</h4>{!! $count('hearings') !!}</div>
            <p class="purpose"><b>الهدف:</b> ألّا تفوت جلسة، وأن تُوثَّق كل جلسة انعقدت.</p>
            <ul>
                @if ($list('hearing_type') !== '')<li>الأنواع: {{ $list('hearing_type') }}.</li>@endif
                <li>تذكير قبل الجلسة: في نفس اليوم، أو قبل يوم، أو يومين، أو أسبوع.</li>
                <li>تقويم شهري وقائمة بتصفية متعددة.</li>
                <li>محضر الجلسة بنتيجتها وقرارها وموعد ما بعدها.</li>
            </ul>
            {!! $access('hearings') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('check') !!}</div><h4>المهام</h4>{!! $count('tasks') !!}</div>
            <p class="purpose"><b>الهدف:</b> توزيع العمل الداخلي ومتابعته حتى إنجازه.</p>
            <ul>
                <li>مرتبطة بقضية@if ($advisory) أو بطلب قانوني@endif، أو مهمة داخلية مستقلة.</li>
                <li>أولوية وموعد استحقاق ومسؤول تنفيذ وتذكير.</li>
                <li>تتحوّل إلى «{{ $L['task']['overdue'] }}» تلقائياً عند تجاوز موعدها.</li>
                <li>مؤشرات وتبويبات حسب الحالة وعرض «مهامي».</li>
            </ul>
            {!! $access('tasks') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('folder') !!}</div><h4>المستندات</h4>{!! $count('documents') !!}</div>
            <p class="purpose"><b>الهدف:</b> مكتبة مستندات آمنة يُقرّر المكتب ما يخرج منها للموكّل.</p>
            <ul>
                <li>مجلد لكل قضية بعرض شبكي أو قائمة.</li>
                <li>تخزين خاص؛ التنزيل عبر النظام وصلاحياته فقط.</li>
                <li>مشاركة المستند مع الموكّل بمفتاح واحد.</li>
                <li>ما رفعه الموكّل من البوابة مميّز ومستقل.</li>
            </ul>
            {!! $access('documents') !!}
        </div>
    </div>

    {{-- Advisory --}}
    @if ($advisory)
        <div class="group-title"><h3>الإدارة القانونية للشركات</h3></div>
        <div class="grid g3">
            <div class="card module">
                <div class="module-top"><div class="ic">{!! $icon('building') !!}</div><h4>الشركات</h4></div>
                <p class="purpose"><b>الهدف:</b> ملف قانوني لكل شركة موكّلة، منفصل عن ملفها الإداري.</p>
                <ul>
                    <li>الممثلون الذين يتعامل معهم المكتب، وواحد منهم رئيسي.</li>
                    <li>الفريق القانوني — وهو من يحدّد من يرى ملف الشركة.</li>
                    <li>مؤشرات المخاطر: بلا فريق قانوني، بلا ممثلين، وعليها عمل متأخر.</li>
                    <li>تبويب مستندات يجمع مستندات القضايا ومرفقات الطلبات ونسخ العقود.</li>
                </ul>
                {!! $access('advisory.companies') !!}
            </div>
            <div class="card module">
                <div class="module-top"><div class="ic">{!! $icon('inbox') !!}</div><h4>الطلبات القانونية</h4>{!! $count('requests') !!}</div>
                <p class="purpose"><b>الهدف:</b> استقبال طلبات الشركات وتنفيذها واعتمادها قبل أن تخرج.</p>
                <ul>
                    @if ($list('legal_request_type') !== '')<li>الأنواع: {{ $list('legal_request_type') }}.</li>@endif
                    <li>تصل من المكتب أو من بوابة الشركة، بالممثل والجهة الطالبة.</li>
                    <li>اعتماد داخلي، واعتماد من الشركة عند الحاجة، وإعادة بسبب مكتوب.</li>
                    <li>تصعيد تلقائي لما تأخر إسناده، وتحويل إلى قضية عند الحاجة.</li>
                </ul>
                {!! $access('advisory.requests') !!}
            </div>
            <div class="card module">
                <div class="module-top"><div class="ic">{!! $icon('filecheck') !!}</div><h4>عقود الشركات</h4>{!! $count('companyContracts') !!}</div>
                <p class="purpose"><b>الهدف:</b> أرشيف حيّ لعقود الشركة يعرف متى تُجدَّد ومتى تنتهي.</p>
                <ul>
                    @if ($list('advisory_contract_type') !== '')<li>الأنواع: {{ $list('advisory_contract_type') }}.</li>@endif
                    <li>ست مراحل، ثلاث منها تُحسب تلقائياً من المراجعات وانقضاء المدة.</li>
                    <li>تنبيه للتجديد وآخر للانتهاء، كلٌّ في موعده.</li>
                    <li>نسخة العقد محفوظة بخصوصية، والشركة تطّلع عليها من بوابتها.</li>
                </ul>
                {!! $access('advisory.contracts') !!}
            </div>
            <div class="card module">
                <div class="module-top"><div class="ic">{!! $icon('repeat') !!}</div><h4>الالتزامات</h4>{!! $count('obligations') !!}</div>
                <p class="purpose"><b>الهدف:</b> ألّا يفوت الشركةَ موعدٌ نظامي.</p>
                <ul>
                    @if ($list('obligation_type') !== '')<li>الأنواع: {{ $list('obligation_type') }}.</li>@endif
                    <li>تكرار شهري أو ربع سنوي أو نصف سنوي أو سنوي.</li>
                    <li>إغلاق الدورة يفتح التالية من تاريخ الاستحقاق.</li>
                    <li>ملاحظات المكتب والمسؤول عن الالتزام لا تظهر للشركة.</li>
                </ul>
                {!! $access('advisory.obligations') !!}
            </div>
            <div class="card module">
                <div class="module-top"><div class="ic">{!! $icon('chart') !!}</div><h4>تقارير الاستشارات</h4></div>
                <p class="purpose"><b>الهدف:</b> قياس عمل الإدارة القانونية خلال فترة، ووضعها الحالي.</p>
                <ul>
                    <li>الطلبات الواردة والمنجزة والمتأخرة ومتوسط زمن الإنجاز.</li>
                    <li>الطلبات شهرياً وحسب النوع والحالة، وأداء كل عضو في الفريق.</li>
                    <li>الوضع الحالي لعقود الشركات وأقرب الالتزامات.</li>
                </ul>
                {!! $access('advisory.reports') !!}
            </div>
        </div>
    @endif

    {{-- Finance --}}
    <div class="group-title"><h3>المالية والتقارير</h3></div>
    <div class="grid g2">
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('filetext') !!}</div><h4>عقود الأتعاب</h4>{!! $count('contracts') !!}</div>
            <p class="purpose"><b>الهدف:</b> اتفاق أتعاب واضح يعتمده الموكّل ويُبنى عليه التحصيل.</p>
            <ul>
                @if ($list('contract_type') !== '')<li>الأنواع: {{ $list('contract_type') }}.</li>@endif
                <li>جدول دفعات يُولَّد تلقائياً، شاملاً الضريبة أو غير شامل لها، ولكل دفعة شرطها وموعدها.</li>
                <li>اعتماد الموكّل من البوابة أو رفضه مع السبب، والتعديل متاح ما دام العقد لم يُعتمد.</li>
                <li>يكتمل العقد تلقائياً بسداد آخر دفعة.</li>
            </ul>
            {!! $access('finance.contracts') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('receipt') !!}</div><h4>الفواتير الضريبية</h4>{!! $count('invoices') !!}</div>
            <p class="purpose"><b>الهدف:</b> فاتورة نظامية تُصدر من العقد أو مستقلة، وتُتابَع حتى سدادها.</p>
            <ul>
                <li>بنود وكميات وأسعار، وضريبة القيمة المضافة 15% محسوبة.</li>
                <li>رقم تلقائي متسلسل لكل سنة، وملف للطباعة برمز الاستجابة السريعة.</li>
                <li>تتحوّل إلى «{{ $L['invoice']['overdue'] }}» تلقائياً بعد موعد استحقاقها.</li>
                <li>الإلغاء يحفظ الفاتورة ولا يحذفها، ولا تُلغى فاتورة سُجّل عليها سداد.</li>
            </ul>
            {!! $access('finance.invoices') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('wallet') !!}</div><h4>سندات القبض</h4>{!! $count('receipts') !!}</div>
            <p class="purpose"><b>الهدف:</b> تسجيل كل مبلغ محصّل وربطه بفاتورته.</p>
            <ul>
                @if ($list('payment_method') !== '')<li>طرق السداد: {{ $list('payment_method') }}.</li>@endif
                <li>سداد جزئي أو كامل، ولا يُقبل مبلغ يتجاوز المتبقي.</li>
                <li>تتحدّث حالة الفاتورة والدفعة والعقد تلقائياً، ويصل الموكّلَ إشعار بالاستلام.</li>
            </ul>
            {!! $access('finance.receipts') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('chart') !!}</div><h4>التقارير</h4></div>
            <p class="purpose"><b>الهدف:</b> أرقام المكتب في فترة يحدّدها المستخدم.</p>
            <ul>
                <li>المالي: الفواتير والتحصيل والمستحقات، شهرياً وحسب طريقة السداد.</li>
                <li>القضايا: المفتوحة والمغلقة ونسبة النجاح ومتوسط مدة القضية.</li>
                <li>الجلسات، والمهام، وأداء المحامين بإيراد قضاياهم.</li>
                <li>كل تقرير قابل للتصدير.</li>
            </ul>
            {!! $access('reports') !!}
        </div>
    </div>

    {{-- System --}}
    <div class="group-title"><h3>النظام</h3></div>
    <div class="grid g2">
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('shield') !!}</div><h4>المستخدمون والأدوار</h4>@if ($demoLoaded)<span class="count">الأدوار: {{ $n($counts['roles']) }}</span>@endif</div>
            <p class="purpose"><b>الهدف:</b> من يدخل النظام، وماذا يستطيع أن يرى ويفعل.</p>
            <ul>
                <li>إضافة المستخدمين وتعطيلهم، وعرض أجهزتهم وإنهاء جلساتهم.</li>
                <li>أدوار جديدة بمصفوفة صلاحيات ونطاق لكل صلاحية.</li>
                <li>الأدوار الأساسية تُعدَّل ولا تُحذف، ولا يُحذف دور مُسند إلى مستخدمين.</li>
            </ul>
            {!! $access('users') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('database') !!}</div><h4>البيانات الرئيسية</h4></div>
            <p class="purpose"><b>الهدف:</b> قوائم النظام بلغة المكتب، دون برمجة.</p>
            <ul>
                <li>أنواع القضايا والجلسات ونتائجها وأدوار الأطراف وطرق الدفع وغيرها.</li>
                <li>إعادة التسمية والترتيب وإضافة قيم جديدة.</li>
                <li>حماية تمنع حذف قيمة أساسية أو قيمة مستخدمة فعلاً.</li>
            </ul>
            {!! $access('lookups') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('sliders') !!}</div><h4>إعدادات المكتب</h4></div>
            <p class="purpose"><b>الهدف:</b> هوية المكتب كما تظهر في الفاتورة.</p>
            <ul>
                <li>اسم المكتب وشعاره ورقمه الضريبي وعنوانه.</li>
                <li>البيانات البنكية التي تظهر للموكّل عند السداد.</li>
            </ul>
            {!! $access('settings') !!}
        </div>
        <div class="card module">
            <div class="module-top"><div class="ic">{!! $icon('history') !!}</div><h4>سجل النشاط</h4></div>
            <p class="purpose"><b>الهدف:</b> إجابة دائمة عن سؤال: من غيّر ماذا، ومتى؟</p>
            <ul>
                <li>إنشاء وتعديل القضايا والجلسات والمهام وعقود الأتعاب@if ($advisory) والطلبات القانونية وعقود الشركات والالتزامات@endif.</li>
                <li>القيمة قبل التعديل وبعده، والمستخدم الذي أجراه.</li>
                <li>تصفية حسب نوع السجل والمستخدم والفترة، ويُحتفظ به سنة كاملة.</li>
            </ul>
            {!! $access('audit') !!}
        </div>
    </div>
</section>

{{-- ═══ 05 Workflows ═══════════════════════════════════════════════════ --}}
@php
    $arrow = '<span class="to">'.$icon('arrow', 16).'</span>';
    $st = fn (string $text, string $kind = ''): string => '<span class="st '.$kind.'">'.e($text).'</span>';
@endphp
<section id="workflows">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '05' : '04' }}</div>
        <div>
            <h2>دورات العمل</h2>
            <p>كل سجل في النظام يمرّ بحالات محددة لا يتجاوزها. أسماء الحالات أدناه تُقرأ من النظام نفسه، والحالات «التلقائية» يضبطها النظام كل ليلة دون تدخل.</p>
        </div>
    </div>

    <div class="legend">
        <span>{!! $st('بداية', 'start') !!}</span>
        <span>{!! $st('بانتظار طرف آخر', 'wait') !!}</span>
        <span>{!! $st('تلقائية', 'auto') !!}</span>
        <span>{!! $st('نهاية ناجحة', 'end') !!}</span>
        <span>{!! $st('نهاية أخرى', 'bad') !!}</span>
    </div>

    <div class="grid g2" style="margin-bottom: 16px;">
        <div class="card journey">
            <h4>من التعاقد إلى التحصيل</h4>
            <ol>
                <li><span><b>عقد أتعاب</b> يُنشأ للموكّل فيتولّد جدول الدفعات تلقائياً.</span></li>
                <li><span>يصل الموكّلَ إشعار، <b>فيعتمد العقد أو يرفضه</b> من البوابة.</span></li>
                <li><span>عند الاعتماد يصبح العقد ساريّاً، وتُصدر <b>فاتورة للدفعة</b> بضريبتها.</span></li>
                <li><span>يرفع الموكّل <b>إثبات التحويل</b> من البوابة، فيصل فريقَ المالية إشعار.</span></li>
                <li><span>يُسجَّل <b>سند القبض</b>، فتصبح الفاتورة والدفعة مدفوعتين.</span></li>
                <li><span>مع سداد آخر دفعة <b>يكتمل العقد</b> تلقائياً، وتظهر الأرقام في التقارير.</span></li>
            </ol>
        </div>
        @if ($advisory)
            <div class="card journey">
                <h4>من الطلب القانوني إلى الإنجاز</h4>
                <ol>
                    <li><span>يصل <b>الطلب</b> من الشركة عبر بوابتها أو يسجّله المكتب.</span></li>
                    <li><span><b>يُسند</b> إلى مستشار فيبدأ التنفيذ، وما يتأخر إسناده يُصعَّد تلقائياً.</span></li>
                    <li><span>يُرسَل <b>للمراجعة الداخلية</b>، فيُعتمد أو يُعاد بسبب مكتوب.</span></li>
                    <li><span>إن تطلّب الأمر، يُرسَل <b>لاعتماد الشركة</b> فتعتمده أو تعيده بملاحظاتها.</span></li>
                    <li><span>يصبح <b>منجزاً</b>، وإن كان مراجعةَ عقد تتحدّث مرحلة العقد تلقائياً.</span></li>
                    <li><span>وإن تحوّل نزاعاً، <b>يُحوَّل إلى قضية</b> تنتقل إليها مرفقاته ومهامه.</span></li>
                </ol>
            </div>
        @else
            <div class="card journey">
                <h4>من الموكّل إلى الحكم</h4>
                <ol>
                    <li><span>يُسجَّل <b>الموكّل</b> فرداً أو منشأة، ويُفعَّل له دخول البوابة.</span></li>
                    <li><span>تُفتح <b>القضية</b> برقم تلقائي، ويُضاف الموكّل طرفاً فيها.</span></li>
                    <li><span>تُجدوَل <b>الجلسات</b> بتذكير قبل موعدها.</span></li>
                    <li><span>بعد كل جلسة يُسجَّل <b>محضرها</b> وموعد ما بعدها.</span></li>
                    <li><span>تُوزَّع <b>المهام</b> وتُرفع <b>المستندات</b> ويُشارك منها ما يلزم.</span></li>
                    <li><span>تُغلق القضية <b>بنتيجتها</b>، ويُبلَّغ الموكّل.</span></li>
                </ol>
            </div>
        @endif
    </div>

    <div class="grid g2">
        <div class="card flow">
            <h4>{!! $icon('scale', 18) !!} القضية</h4>
            <div class="flow-line">{!! $st($L['case']['active'], 'start') !!}{!! $arrow !!}{!! $st($L['case']['closed'], 'end') !!}</div>
            <div class="also">نتيجة الإغلاق: @foreach ($L['outcome'] as $outcome){!! $st($outcome) !!}@endforeach</div>
        </div>
        <div class="card flow">
            <h4>{!! $icon('calendar', 18) !!} الجلسة</h4>
            <div class="flow-line">{!! $st($L['hearing']['scheduled'], 'start') !!}{!! $arrow !!}{!! $st('تسجيل المحضر', 'wait') !!}{!! $arrow !!}{!! $st($L['hearing']['completed'], 'end') !!}</div>
            <div class="also">أو {!! $st($L['hearing']['cancelled'], 'bad') !!} مع بقاء أثرها في السجل</div>
        </div>
        <div class="card flow">
            <h4>{!! $icon('check', 18) !!} المهمة</h4>
            <div class="flow-line">{!! $st($L['task']['new'], 'start') !!}{!! $arrow !!}{!! $st($L['task']['in_progress']) !!}{!! $arrow !!}{!! $st($L['task']['completed'], 'end') !!}</div>
            <div class="also">بعد تجاوز الموعد {!! $st($L['task']['overdue'], 'auto') !!} ويمكن إنجازها بعدها</div>
        </div>
        <div class="card flow">
            <h4>{!! $icon('filetext', 18) !!} عقد الأتعاب</h4>
            <div class="flow-line">{!! $st($L['contract']['pending_approval'], 'wait') !!}{!! $arrow !!}{!! $st($L['contract']['active']) !!}{!! $arrow !!}{!! $st($L['contract']['completed'], 'end') !!}</div>
            <div class="also">أو {!! $st($L['contract']['rejected'], 'bad') !!} بسبب يكتبه الموكّل، أو {!! $st($L['contract']['cancelled'], 'bad') !!} من المكتب</div>
        </div>
        <div class="card flow">
            <h4>{!! $icon('wallet', 18) !!} دفعة العقد</h4>
            <div class="flow-line">{!! $st($L['installment']['pending'], 'start') !!}{!! $arrow !!}{!! $st($L['installment']['invoiced']) !!}{!! $arrow !!}{!! $st($L['installment']['paid'], 'end') !!}</div>
            <div class="also">تتغيّر وحدها مع إصدار الفاتورة ثم سدادها</div>
        </div>
        <div class="card flow">
            <h4>{!! $icon('receipt', 18) !!} الفاتورة</h4>
            <div class="flow-line">{!! $st($L['invoice']['sent'], 'start') !!}{!! $arrow !!}{!! $st($L['invoice']['partially_paid']) !!}{!! $arrow !!}{!! $st($L['invoice']['paid'], 'end') !!}</div>
            <div class="also">بعد موعد الاستحقاق دون سداد كامل {!! $st($L['invoice']['overdue'], 'auto') !!}</div>
        </div>
        @if ($advisory)
            <div class="card flow" style="grid-column: 1 / -1;">
                <h4>{!! $icon('inbox', 18) !!} الطلب القانوني</h4>
                <div class="flow-line">
                    {!! $st($L['request']['new'], 'start') !!}{!! $arrow !!}{!! $st($L['request']['in_progress']) !!}{!! $arrow !!}{!! $st($L['request']['under_review'], 'wait') !!}{!! $arrow !!}{!! $st($L['request']['pending_client'], 'wait') !!}{!! $arrow !!}{!! $st($L['request']['completed'], 'end') !!}
                </div>
                <div class="also">
                    الإعادة من الاعتماد ترجعه {!! $st($L['request']['in_progress']) !!} مع سببها ·
                    اعتماد الشركة يُطلب فقط حين يتطلبه الطلب ·
                    وقد يصبح {!! $st($L['request']['converted'], 'end') !!} أو {!! $st($L['request']['cancelled'], 'bad') !!}
                </div>
            </div>
            <div class="card flow">
                <h4>{!! $icon('filecheck', 18) !!} عقد الشركة</h4>
                <div class="flow-line">{!! $st($L['stage']['draft'], 'start') !!}{!! $arrow !!}{!! $st($L['stage']['under_review'], 'auto') !!}{!! $arrow !!}{!! $st($L['stage']['reviewed'], 'auto') !!}{!! $arrow !!}{!! $st($L['stage']['signed'], 'end') !!}</div>
                <div class="also">بانقضاء المدة {!! $st($L['stage']['expired'], 'auto') !!} · ويُخرج من الخدمة {!! $st($L['stage']['archived'], 'bad') !!}</div>
            </div>
            <div class="card flow">
                <h4>{!! $icon('repeat', 18) !!} الالتزام</h4>
                <div class="flow-line">{!! $st($L['obligation']['open'], 'start') !!}{!! $arrow !!}{!! $st($L['obligation']['done'], 'end') !!}{!! $arrow !!}{!! $st('دورة جديدة تلقائياً', 'auto') !!}</div>
                <div class="also">بعد موعده {!! $st($L['obligation']['overdue'], 'auto') !!} · وإن لم يعد لازماً {!! $st($L['obligation']['cancelled'], 'bad') !!}</div>
            </div>
        @endif
    </div>
</section>

{{-- ═══ 06 Permissions ═════════════════════════════════════════════════ --}}
<section id="permissions">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '06' : '05' }}</div>
        <div>
            <h2>الصلاحيات</h2>
            <p>الصلاحية لا ترتبط باسم الوظيفة: الدور يُركَّب من قائمة صلاحيات دقيقة، ولكل صلاحية قابلة للتخصيص نطاق — كل السجلات، أو ما أُسند إلى المستخدم فقط.@if ($roles !== []) الجدول التالي مقروء من الأدوار المعرّفة في النظام الآن.@endif</p>
        </div>
    </div>

    @if ($roles !== [])
    <div class="card">
        <div class="table-wrap">
            <table class="matrix">
                <thead>
                    <tr>
                        <th>الدور</th>
                        @foreach ($modules as $label)<th>{{ $label }}</th>@endforeach
                    </tr>
                </thead>
                <tbody>
                @foreach ($roles as $role)
                    <tr>
                        <td>
                            <div class="who">{{ $role['label'] }}</div>
                            @if ($role['description'])<div class="rd">{{ $role['description'] }}</div>@endif
                            <div class="sub">المستخدمون: {{ $n($role['users']) }}{{ $role['isSystem'] ? ' · دور أساسي' : '' }}</div>
                        </td>
                        @foreach ($modules as $key => $label)
                            @php $level = $role['access'][$key] ?? 'none'; @endphp
                            <td><span class="lv lv-{{ $level }}">{{ $levelLabels[$level] }}</span></td>
                        @endforeach
                    </tr>
                @endforeach
                </tbody>
            </table>
        </div>
    </div>

    <div class="legend" style="margin-top: 14px;">
        <span><span class="lv lv-full">كامل</span> عرض وإدارة</span>
        <span><span class="lv lv-partial">جزئي</span> عرض وبعض العمليات</span>
        <span><span class="lv lv-read">اطّلاع</span> عرض فقط</span>
        <span><span class="lv lv-own">المُسنَد فقط</span> سجلّاته هو دون غيرها</span>
    </div>
    @endif

    <div class="grid g2" style="margin-top: 8px;">
        <div class="note note-blue">
            {!! $icon('shield', 18) !!}
            <div>الحماية في الخادم لا في الشاشة: إخفاء الزر تجميل، أما المنع فيقع عند كل طلب، حتى لو كُتب الرابط يدوياً.</div>
        </div>
        <div class="note note-slate">
            {!! $icon('sliders', 18) !!}
            <div>الأدوار الأساسية نقطة بداية فقط؛ يستطيع من يملك صلاحية إدارة الأدوار إنشاء أدوار جديدة باسم يناسب المكتب وتركيبها من المصفوفة.</div>
        </div>
    </div>
</section>

{{-- ═══ 07 Portal ══════════════════════════════════════════════════════ --}}
<section id="portal">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '07' : '06' }}</div>
        <div>
            <h2>بوابة العملاء</h2>
            <p>بوابة مستقلة بدخول منفصل تماماً عن واجهة المكتب. لا يدخلها إلا موكّل فعّل له المكتب حسابه، ولا يرى فيها إلا ما يخصّه.</p>
        </div>
    </div>

    <div class="grid g2 top">
        <div class="card">
            <div class="table-wrap">
                <table class="stack">
                    <thead><tr><th>القسم</th><th>ماذا يستطيع الموكّل؟</th></tr></thead>
                    <tbody>
                        <tr><td class="who">الرئيسية</td><td>ملخّص قضاياه، وما ينتظر موافقته، والمبالغ المتبقية عليه، وجلسته القادمة.</td></tr>
                        <tr><td class="who">القضايا والجلسات</td><td>حالة كل قضية وجلساتها القادمة والسابقة والمستندات المشتركة فيها.</td></tr>
                        @if ($advisory)
                            <tr><td class="who">الطلبات القانونية</td><td>تقديم طلب جديد ومتابعة سجلّه، والاعتماد أو الإعادة بملاحظات، وسحب الطلب.</td></tr>
                        @endif
                        <tr><td class="who">الفواتير</td><td>عرض الفاتورة وتنزيلها، والبيانات البنكية للتحويل، ورفع إثبات السداد وسجل المدفوعات.</td></tr>
                        <tr><td class="who">عقود الأتعاب</td><td>الاطلاع على العقد وجدول دفعاته، واعتماده أو رفضه مع بيان السبب.</td></tr>
                        @if ($advisory)
                            <tr><td class="who">عقود الشركة والالتزامات</td><td>عقود الشركة ومواعيد تجديدها وانتهائها وتنزيل نسخها، ومواعيدها النظامية القادمة.</td></tr>
                        @endif
                        <tr><td class="who">المستندات</td><td>تنزيل ما شاركه المكتب، ورفع مستند من طرفه إلى قضية من قضاياه.</td></tr>
                        <tr><td class="who">الإشعارات</td><td>جرس بما يستجد، واختيار قنوات التنبيه التي تناسبه.</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
        <div class="card" style="padding: 22px;">
            <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 14px; display: flex; gap: 10px; align-items: center;">{!! $icon('eye-off') !!} ما لا يراه الموكّل أبداً</h3>
            <ul class="hidden-list">
                <li>{!! $icon('lock', 15) !!}<span>ملاحظات القضية الداخلية وفريق العمل.</span></li>
                <li>{!! $icon('lock', 15) !!}<span>أي مستند لم يشاركه المكتب معه صراحةً.</span></li>
                @if ($advisory)
                    <li>{!! $icon('lock', 15) !!}<span>التعليقات والمرفقات الداخلية على طلباته، ومنها أسباب الإعادة الداخلية.</span></li>
                    <li>{!! $icon('lock', 15) !!}<span>ملاحظات المكتب على التزاماته، واسم المسؤول عنها.</span></li>
                @endif
                <li>{!! $icon('lock', 15) !!}<span>بيانات أي موكّل آخر — كل طلب في البوابة يُتحقق من ملكيته.</span></li>
            </ul>
        </div>
    </div>
</section>

{{-- ═══ 08 Automation ══════════════════════════════════════════════════ --}}
<section id="automation">
    <div class="sec-head">
        <div class="sec-num">{{ $demoLoaded ? '08' : '07' }}</div>
        <div>
            <h2>الإشعارات والتذكيرات</h2>
            <p>ما يحدث داخل النظام يصل أصحابه فوراً، وما يقترب موعده يذكّر به النظام كل يوم في وقت محدد — دون أن يتذكره أحد.</p>
        </div>
    </div>

    <div class="grid g2">
        <div class="card" style="padding: 22px;">
            <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 12px; display: flex; gap: 10px; align-items: center;">{!! $icon('bell') !!} إشعارات فورية</h3>
            <ul style="margin: 0; padding-inline-start: 20px;">
                <li>إسنادك مسؤولاً عن قضية.</li>
                <li>عقد أتعاب بانتظار موافقة الموكّل، ثم اعتماده أو رفضه.</li>
                <li>صدور فاتورة، وتسجيل سداد، ورفع إثبات تحويل.</li>
                @if ($advisory)
                    <li>طلب قانوني جديد بلا إسناد، وإسناد طلب، وتعليق جديد.</li>
                    <li>طلب بانتظار الاعتماد الداخلي أو اعتماد الشركة، أو أُعيد بسبب، أو اكتمل، أو تحوّل إلى قضية.</li>
                @endif
            </ul>
            <p style="margin: 12px 0 0; font-size: 14px; color: var(--muted);">تُرسَل الإشعارات في الخلفية، فقد يتأخر وصولها حتى دقيقة.</p>
        </div>
        <div class="card" style="padding: 22px;">
            <h3 style="font-size: 17px; font-weight: 800; margin-bottom: 6px; display: flex; gap: 10px; align-items: center;">{!! $icon('clock') !!} الجدول اليومي التلقائي</h3>
            <div class="kv">
                <div><span class="t">00:05</span><span>المهام المتجاوزة لموعدها تصبح «{{ $L['task']['overdue'] }}».</span></div>
                @if ($advisory)
                    <div><span class="t">00:10</span><span>الالتزامات المتجاوزة لموعدها تصبح «{{ $L['obligation']['overdue'] }}».</span></div>
                    <div><span class="t">00:15</span><span>العقود الموقّعة المنقضية تصبح «{{ $L['stage']['expired'] }}».</span></div>
                    <div><span class="t">07:00</span><span>تذكير بالالتزامات التي دخلت نافذة تذكيرها.</span></div>
                    <div><span class="t">07:15</span><span>تذكير بتجديد العقود، وتذكير مستقل بانتهائها.</span></div>
                @endif
                <div><span class="t">07:30</span><span>تذكير بالمهام القريبة من موعدها.</span></div>
                <div><span class="t">08:00</span><span>تذكير بجلسات الغد لمسؤول الجلسة وللموكّل.</span></div>
                @if ($advisory)
                    <div><span class="t">08:30</span><span>تصعيد الطلبات التي تأخر إسنادها.</span></div>
                @endif
                <div><span class="t">09:00</span><span>الفواتير المتجاوزة لموعدها تصبح «{{ $L['invoice']['overdue'] }}».</span></div>
                <div><span class="t">09:05</span><span>تذكير الموكّلين بفواتيرهم المتأخرة.</span></div>
            </div>
        </div>
    </div>

    <div class="note note-slate" style="margin-top: 16px;">
        {!! $icon('bell', 18) !!}
        <div><b>قنوات الإرسال:</b> البريد الإلكتروني جاهز افتراضياً، وواتساب والرسائل النصية مبنيّان في النظام ويعملان بعد تفعيل اشتراك مزوّد الخدمة. ولكل مستخدم وموكّل اختيار قنواته بنفسه.</div>
    </div>
</section>

{{-- ═══ 09 Demo data ═══════════════════════════════════════════════════ --}}
@if ($demoLoaded)
<section id="data">
    <div class="sec-head">
        <div class="sec-num">09</div>
        <div>
            <h2>بيانات العرض</h2>
            <p>بيانات واقعية تغطي الحالات التي يقابلها المكتب يومياً — المكتمل منها والمتعثر — حتى لا تبدو أي شاشة فارغة أو مثالية أكثر من اللازم.</p>
        </div>
    </div>

    <div class="card">
        <div class="table-wrap">
            <table class="stack">
                <thead><tr><th>البند</th><th>العدد</th><th>ما الذي يغطيه</th></tr></thead>
                <tbody>
                    <tr class="data-row"><td>فريق المكتب</td><td class="big">{{ $n($counts['staff']) }}</td><td>حساب لكل دور أساسي في النظام.</td></tr>
                    <tr class="data-row"><td>الموكّلون</td><td class="big">{{ $n($counts['clients']) }}</td><td>منشآت وأفراد (المنشآت: {{ $n($counts['companies']) }} · بحساب بوابة: {{ $n($counts['portal']) }})، بحسابات نشطة وغير نشطة وموقوفة.</td></tr>
                    <tr class="data-row"><td>القضايا</td><td class="big">{{ $n($counts['cases']) }}</td><td>بأنواعها كلها وبنتائج الفوز والخسارة والتسوية، مع أطرافها وملاحظاتها وفرقها (النشطة: {{ $n($counts['casesActive']) }} · المغلقة: {{ $n($counts['casesClosed']) }}).</td></tr>
                    <tr class="data-row"><td>الجلسات</td><td class="big">{{ $n($counts['hearings']) }}</td><td>القادمة موزّعة على الأسابيع المقبلة (القادمة: {{ $n($counts['hearingsAhead']) }})، والسابقة بمحاضرها، وواحدة انعقدت بانتظار محضرها.</td></tr>
                    <tr class="data-row"><td>المهام</td><td class="big">{{ $n($counts['tasks']) }}</td><td>بكل الحالات والأولويات، منها متأخرة وأخرى تستحق اليوم (المفتوحة: {{ $n($counts['tasksOpen']) }}).</td></tr>
                    <tr class="data-row"><td>المستندات</td><td class="big">{{ $n($counts['documents']) }}</td><td>ملفات حقيقية قابلة للتنزيل، منها مشترك مع الموكّل ومنها ما رفعه الموكّل.</td></tr>
                    <tr class="data-row"><td>عقود الأتعاب</td><td class="big">{{ $n($counts['contracts']) }}</td><td>عقود أتعاب بكل الأنواع والحالات، وفواتير وسندات قبض موزّعة على اثني عشر شهراً (الفواتير: {{ $n($counts['invoices']) }} · السندات: {{ $n($counts['receipts']) }} · المحصّل: {{ $n($counts['collected']) }} ريال).</td></tr>
                    @if ($advisory)
                        <tr class="data-row"><td>الطلبات القانونية</td><td class="big">{{ $n($counts['requests']) }}</td><td>طلبات بكل الأنواع والحالات، وعقود شركات بمراحلها الست، والتزامات بدورات مغلقة ومفتوحة (العقود: {{ $n($counts['companyContracts']) }} · الالتزامات: {{ $n($counts['obligations']) }}).</td></tr>
                    @endif
                    <tr class="data-row"><td>الإشعارات والسجل</td><td class="big">—</td><td>إشعارات مقروءة وغير مقروءة في جرس كل حساب، وسجل نشاط مؤرّخ بتواريخ أحداثه.</td></tr>
                </tbody>
            </table>
        </div>
    </div>

    <div class="note note-gold" style="margin-top: 16px;">
        {!! $icon('sparkles', 18) !!}
        <div>جميع الأسماء والأرقام افتراضية. والتواريخ محسوبة نسبةً إلى يوم تحميل البيانات، فتبدو الجلسات القادمة والتحصيل الشهري حديثة دائماً.</div>
    </div>
</section>
@endif

</main>

<footer>
    <div class="wrap">
        <span><b>{{ $office }}</b> — دليل التعريف بنظام إدارة القضايا</span>
        <span>{{ $demoLoaded ? 'جميع البيانات المعروضة افتراضية لأغراض العرض' : 'دليل عام لا يعرض بيانات المكتب' }}</span>
    </div>
</footer>

@verbatim
<script>
(function () {
    // Copy a credential to the clipboard, with a fallback for non-secure origins.
    document.querySelectorAll('[data-copy]').forEach(function (button) {
        button.addEventListener('click', function () {
            var text = button.getAttribute('data-copy');
            var done = function () {
                button.classList.add('done');
                setTimeout(function () { button.classList.remove('done'); }, 1200);
            };
            if (navigator.clipboard && window.isSecureContext) {
                navigator.clipboard.writeText(text).then(done);
                return;
            }
            var area = document.createElement('textarea');
            area.value = text;
            area.setAttribute('readonly', '');
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            try { document.execCommand('copy'); done(); } catch (e) {}
            document.body.removeChild(area);
        });
    });

    // Highlight the section in view.
    //
    // ⚠️ Never scrollIntoView() here. It scrolls EVERY scrollable ancestor, the
    // page included, and with `scroll-behavior: smooth` on <html> it starts a
    // page animation that drags the reader back while they are scrolling — the
    // guide measured ~200 backward jumps per pass. Only the nav strip itself is
    // scrolled, by the exact distance its active link is out of view.
    var strip = document.querySelector('.toc .wrap');
    var links = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
    if (!('IntersectionObserver' in window) || !strip || links.length === 0) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var current = null;

    function reveal(link) {
        var box = strip.getBoundingClientRect();
        var item = link.getBoundingClientRect();
        var delta = item.left < box.left ? item.left - box.left - 16
                  : item.right > box.right ? item.right - box.right + 16
                  : 0;
        if (delta !== 0) strip.scrollBy({ left: delta, behavior: 'smooth' });
    }

    var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
            if (!entry.isIntersecting || entry.target.id === current) return;
            var active = byId[entry.target.id];
            if (!active) return;
            current = entry.target.id;
            links.forEach(function (a) { a.classList.toggle('is-active', a === active); });
            reveal(active);
        });
    }, { rootMargin: '-40% 0px -55% 0px' });
    Object.keys(byId).forEach(function (id) {
        var section = document.getElementById(id);
        if (section) observer.observe(section);
    });
})();
</script>
@endverbatim
</body>
</html>
