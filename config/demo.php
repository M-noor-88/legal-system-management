<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Public system guide
    |--------------------------------------------------------------------------
    | `/guide` is a public page (no sign-in) that presents the system: its
    | sections, workflows and permissions, and — only when the demo dataset is
    | loaded — the demo accounts, live counts and ready-made examples.
    |
    | OFF unless a deployment sets DEMO_GUIDE=true (SEC-17) — a demo server
    | does, an office's own installation never needs to. Switched off it
    | answers 404, like a module that is not sold. Even when on, it prints
    | credentials, figures and the office's roles only while a demo account
    | still opens with the demo password (see GuideController).
    */

    'guide' => env('DEMO_GUIDE', false),

];
