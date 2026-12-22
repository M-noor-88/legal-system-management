<?php

namespace App\Support\Integrity;

/**
 * One record that breaks an invariant — named the way a person finds it on
 * screen (INV-2026-0007, C-0012, LR-0003), never by UUID.
 */
final class Violation
{
    public function __construct(
        public readonly string $subject,
        public readonly string $detail = '',
    ) {}

    /** @return array{subject: string, detail: string} */
    public function toArray(): array
    {
        return ['subject' => $this->subject, 'detail' => $this->detail];
    }
}
