<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Sellable Modules
    |--------------------------------------------------------------------------
    | One entry per module that may be sold separately. FALSE removes the module
    | from THIS deployment: its routes 404, its permissions disappear from every
    | role, its master-data groups leave the payload, and its scheduled commands
    | are never registered. See App\Support\Features for what each module owns.
    |
    | This is a deployment decision, not a runtime one — it lives in .env so it
    | survives `config:cache`, costs no query, and cannot be flipped from the UI
    | by an office that did not buy the module.
    |
    | The DATABASE SCHEMA IS NEVER CONDITIONAL: every deployment runs every
    | migration, whatever these values say. Divergent schemas are how a future
    | migration comes to succeed on one customer and fail on another.
    */

    'advisory' => env('FEATURE_ADVISORY', true),

];
