<?php

namespace App\Support;

/**
 * Best-effort, dependency-free User-Agent parser — enough to label a device in
 * the admin "active sessions" list (browser · platform · type). Not a security
 * boundary; user agents are spoofable.
 */
class DeviceParser
{
    /**
     * @return array{browser: string, platform: string, device_type: string}
     */
    public static function parse(?string $ua): array
    {
        $ua = (string) $ua;

        return [
            'browser'     => self::browser($ua),
            'platform'    => self::platform($ua),
            'device_type' => self::deviceType($ua),
        ];
    }

    /** Order matters: Edge/Opera/Samsung UAs also contain "Chrome"/"Safari". */
    private static function browser(string $ua): string
    {
        return match (true) {
            str_contains($ua, 'Edg')                                   => 'Edge',
            str_contains($ua, 'OPR') || str_contains($ua, 'Opera')     => 'Opera',
            str_contains($ua, 'SamsungBrowser')                        => 'Samsung Internet',
            str_contains($ua, 'Firefox') || str_contains($ua, 'FxiOS') => 'Firefox',
            str_contains($ua, 'Chrome') || str_contains($ua, 'CriOS')  => 'Chrome',
            str_contains($ua, 'Safari')                                => 'Safari',
            default                                                    => 'متصفح غير معروف',
        };
    }

    private static function platform(string $ua): string
    {
        return match (true) {
            str_contains($ua, 'Windows')                                                          => 'Windows',
            str_contains($ua, 'iPhone') || str_contains($ua, 'iPad') || str_contains($ua, 'iPod') => 'iOS',
            str_contains($ua, 'Mac OS X') || str_contains($ua, 'Macintosh')                       => 'macOS',
            str_contains($ua, 'Android')                                                          => 'Android',
            str_contains($ua, 'Linux')                                                            => 'Linux',
            default                                                                               => 'نظام غير معروف',
        };
    }

    private static function deviceType(string $ua): string
    {
        $isAndroid = str_contains($ua, 'Android');

        return match (true) {
            // Android tablets carry "Android" without the "Mobile" token.
            str_contains($ua, 'iPad') || str_contains($ua, 'Tablet') || ($isAndroid && ! str_contains($ua, 'Mobi')) => 'tablet',
            str_contains($ua, 'Mobi') || str_contains($ua, 'iPhone') || $isAndroid                                   => 'mobile',
            default                                                                                                  => 'desktop',
        };
    }
}
