<?php

namespace App\Domain\Advisory\Services;

use App\Models\Client;
use App\Models\LegalRequest;
use App\Models\RequestAttachment;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/**
 * Files on a legal request (D-10).
 *
 * Everything lands on the private `secure` disk introduced in S1 — it has no
 * `url` and no `serve`, so there is no route that can reach a file except a
 * controller action that has already authorised the reader.
 */
class RequestAttachmentService
{
    /** Same ceiling and same list as case documents — one rule for the whole system. */
    public const MAX_KB = 20480;

    public const MIMES = 'pdf,docx,xlsx,jpg,jpeg,png';

    public const DISK = 'secure';

    /**
     * Store an upload. Exactly one of `$user` / `$client` is the author.
     *
     * `$isInternal` defaults to true at the model and the column; the portal
     * passes false explicitly, because a file the company uploaded must be
     * visible to the company.
     */
    public function store(
        LegalRequest $request,
        UploadedFile $file,
        ?string $name,
        ?User $user,
        ?Client $client,
        bool $isInternal = true,
    ): RequestAttachment {
        $path = $file->store("advisory-requests/{$request->id}", self::DISK);

        return $request->attachments()->create([
            'uploaded_by_user_id'   => $user?->id,
            'uploaded_by_client_id' => $client?->id,
            // The original filename is kept as the display name when the caller
            // gives none: the operator recognises "عقد التوريد المعدل.pdf", not
            // the hashed name Laravel stored it under.
            'name'                  => self::displayName(
                $name !== null && trim($name) !== '' ? $name : $file->getClientOriginalName(),
            ),
            'file_path'             => $path,
            'file_type'             => $file->getClientOriginalExtension(),
            'file_size'             => $file->getSize(),
            'is_internal'           => $isInternal,
        ]);
    }

    /**
     * A display name safe to put in a Content-Disposition header.
     *
     * Symfony refuses (with a 500) any download filename containing `/` or `\`,
     * and a control character in a header is worse. The name is a label, never a
     * path, so those characters are replaced rather than rejected — the operator
     * still recognises «عقد-نسخة 2.pdf».
     */
    public static function displayName(string $name): string
    {
        $clean = preg_replace('/[\/\\\\\x00-\x1F\x7F]+/u', '-', $name);
        $clean = trim((string) ($clean ?? ''), " \t.-");

        return $clean !== '' ? mb_substr($clean, 0, 255) : 'مرفق';
    }

    /**
     * The filename a download is served under: the sanitised display name plus
     * the extension when the name does not already carry it. Sanitised HERE too,
     * so a row stored before displayName() existed still downloads.
     */
    public static function downloadName(RequestAttachment $attachment): string
    {
        $filename = self::displayName((string) $attachment->name);

        if ($attachment->file_type && ! str_ends_with(mb_strtolower($filename), '.'.mb_strtolower($attachment->file_type))) {
            $filename .= '.'.$attachment->file_type;
        }

        return $filename;
    }

    /** Disk first, row second — a row without its file is recoverable, the reverse is a leak. */
    public function delete(RequestAttachment $attachment): void
    {
        Storage::disk(self::DISK)->delete($attachment->file_path);

        $attachment->delete();
    }

    /**
     * The wire shape. `file_path` is deliberately absent: it is a server-side
     * detail, and shipping it invites somebody to build a URL out of it.
     *
     * @return array<string, mixed>
     */
    public static function payload(RequestAttachment $attachment, string $downloadBase): array
    {
        return [
            'id'           => $attachment->id,
            'name'         => $attachment->name,
            'file_type'    => $attachment->file_type,
            'file_size'    => $attachment->file_size,
            'is_internal'  => $attachment->is_internal,
            'uploader'     => $attachment->uploaded_by_client_id !== null
                ? ($attachment->uploaderClient?->company_name ?: $attachment->uploaderClient?->name ?: 'العميل')
                : ($attachment->uploader?->name ?? 'المكتب'),
            'is_client_upload' => $attachment->uploaded_by_client_id !== null,
            'created_at'   => $attachment->created_at?->toISOString(),
            'download_url' => "{$downloadBase}/{$attachment->id}/download",
        ];
    }
}
