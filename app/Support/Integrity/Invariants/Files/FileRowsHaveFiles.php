<?php

namespace App\Support\Integrity\Invariants\Files;

use App\Models\AdvisoryContract;
use App\Models\Document;
use App\Models\PaymentProof;
use App\Models\RequestAttachment;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

/**
 * Every row that names a file has the file on the `secure` disk. The disk has
 * `'throw' => false`, so a missing file would otherwise stream an empty 200
 * that looks like a corrupt download (CLAUDE.md, private file storage).
 */
final class FileRowsHaveFiles extends Invariant
{
    public function name(): string
    {
        return 'كل صف ملف وراءه ملف فعلي على القرص الخاص';
    }

    public function module(): string
    {
        return 'files';
    }

    public function violations(): Collection
    {
        $disk  = Storage::disk('secure');
        $found = collect();

        $sources = [
            'مستند'          => Document::query()->select('id', 'name', 'file_path'),
            'مرفق طلب'       => RequestAttachment::query()->select('id', 'name', 'file_path'),
            'إثبات دفع'      => PaymentProof::query()->select('id', 'file_path'),
            'ملف عقد شركة'  => AdvisoryContract::query()->whereNotNull('file_path')->select('id', 'contract_number', 'file_path'),
        ];

        foreach ($sources as $kind => $query) {
            foreach ($query->lazyById() as $row) {
                if (! $disk->exists($row->file_path)) {
                    $found->push($this->violation(
                        "{$kind}: ".($row->name ?? $row->contract_number ?? $row->id),
                        'الملف غير موجود على القرص',
                    ));
                }
            }
        }

        return $found;
    }
}
