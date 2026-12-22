<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default Filesystem Disk
    |--------------------------------------------------------------------------
    |
    | Here you may specify the default filesystem disk that should be used
    | by the framework. The "local" disk, as well as a variety of cloud
    | based disks are available to your application for file storage.
    |
    */

    'default' => env('FILESYSTEM_DISK', 'local'),

    /*
    |--------------------------------------------------------------------------
    | Filesystem Disks
    |--------------------------------------------------------------------------
    |
    | Below you may configure as many filesystem disks as necessary, and you
    | may even configure multiple disks for the same driver. Examples for
    | most supported storage drivers are configured here for reference.
    |
    | Supported drivers: "local", "ftp", "sftp", "s3"
    |
    */

    'disks' => [

        'local' => [
            'driver' => 'local',
            'root' => storage_path('app/private'),
            // Nothing in app/ uses this disk or the default disk. `true` would
            // register a live GET *and* PUT /storage/{path} pair against this
            // root (Illuminate\Filesystem\{ServeFile,ReceiveFile}); both are
            // signature-gated, but there is no reason to keep two HTTP endpoints
            // bound to a filesystem root nobody reads or writes through them.
            'serve' => false,
            'throw' => false,
            'report' => false,
        ],

        /*
         * Every confidential upload: case documents, client uploads, payment
         * proofs. Lives OUTSIDE the web root, which is the whole point — the
         * `public` disk is symlinked into public/, and public/.htaccess serves
         * any file that exists before Laravel even boots, so a case document
         * there is a plain unauthenticated static read that no application check
         * can intercept and no un-share can revoke.
         *
         * Deliberately has NO `url` and NO `serve`, so no route is ever
         * registered for it. The only way to read a file here is an authorized
         * controller action that streams it.
         *
         * Its own root, not app/private: the `local` disk points there, and a
         * disk with an HTTP write controller attached should not share a root
         * with client documents.
         */
        'secure' => [
            'driver' => 'local',
            'root' => storage_path('app/secure'),
            'visibility' => 'private',
            'throw' => false,
            'report' => false,
        ],

        // The office logo ONLY. It is rendered directly by the settings screen
        // as <img src="/storage/office/…"> (OfficeSetting::getLogoUrlAttribute),
        // so it genuinely needs to be web-reachable. Nothing else belongs here.
        'public' => [
            'driver' => 'local',
            'root' => storage_path('app/public'),
            'url' => rtrim(env('APP_URL', 'http://localhost'), '/').'/storage',
            'visibility' => 'public',
            'throw' => false,
            'report' => false,
        ],

        's3' => [
            'driver' => 's3',
            'key' => env('AWS_ACCESS_KEY_ID'),
            'secret' => env('AWS_SECRET_ACCESS_KEY'),
            'region' => env('AWS_DEFAULT_REGION'),
            'bucket' => env('AWS_BUCKET'),
            'url' => env('AWS_URL'),
            'endpoint' => env('AWS_ENDPOINT'),
            'use_path_style_endpoint' => env('AWS_USE_PATH_STYLE_ENDPOINT', false),
            'throw' => false,
            'report' => false,
        ],

    ],

    /*
    |--------------------------------------------------------------------------
    | Symbolic Links
    |--------------------------------------------------------------------------
    |
    | Here you may configure the symbolic links that will be created when the
    | `storage:link` Artisan command is executed. The array keys should be
    | the locations of the links and the values should be their targets.
    |
    */

    'links' => [
        public_path('storage') => storage_path('app/public'),
    ],

];
