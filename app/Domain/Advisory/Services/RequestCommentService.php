<?php

namespace App\Domain\Advisory\Services;

use App\Events\Advisory\LegalRequestCommented;
use App\Models\Client;
use App\Models\ClientContact;
use App\Models\LegalRequest;
use App\Models\RequestComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/**
 * The request timeline (D-12).
 *
 * Two entry points with different rules: post() is a human writing, system() is
 * the application recording that something happened. Only post() notifies —
 * a state change already has its own notification, and a second one for the
 * comment it left behind would double every event.
 */
class RequestCommentService
{
    /**
     * A human comment. `$author` is a staff User or the company's Client row.
     *
     * @param  array{body:string, is_internal?:bool, contact_id?:?string}  $data
     */
    public function post(LegalRequest $request, Model $author, array $data): RequestComment
    {
        $isStaff = $author instanceof User;

        // Converted or cancelled: the company's thread is closed. The office may
        // still write itself a note, but nothing new is published to the portal
        // — the client-side controllers refuse their own writes for the same
        // reason. Completed stays open: a follow-up after the answer is normal.
        if ($isStaff && ! (bool) ($data['is_internal'] ?? false) && $request->isClosedToCompany()) {
            throw ValidationException::withMessages([
                'body' => 'الطلب في حالة نهائية ('.$request->status->label().') — لا يُنشر للشركة شيء بعد الآن؛ يمكنك إضافة ملاحظة داخلية فقط',
            ]);
        }

        $comment = RequestComment::create([
            'legal_request_id' => $request->id,
            'author_type'      => $author::class,
            'author_id'        => $author->getKey(),
            'contact_id'       => $this->resolveContact($request, $author, $data['contact_id'] ?? null),
            'body'             => trim($data['body']),
            // A client CANNOT author an internal note, whatever the request body
            // claims. Coercing here rather than trusting the caller means the
            // rule holds for every future caller too, not just today's portal
            // controller.
            'is_internal'      => $isStaff ? (bool) ($data['is_internal'] ?? false) : false,
            'is_system'        => false,
        ]);

        event(new LegalRequestCommented($comment));

        return $comment;
    }

    /**
     * A generated entry. Called from inside the transaction that performs the
     * change it describes, so a status can never move without the reason for it
     * being recorded alongside.
     */
    public function system(
        LegalRequest $request,
        ?Model $actor,
        string $body,
        bool $internal,
        ?string $contactId = null,
    ): RequestComment {
        return RequestComment::create([
            'legal_request_id' => $request->id,
            'author_type'      => $actor?->getMorphClass(),
            'author_id'        => $actor?->getKey(),
            'contact_id'       => $contactId,
            'body'             => $body,
            'is_internal'      => $internal,
            'is_system'        => true,
        ]);
    }

    /**
     * The wire shape of one timeline entry.
     *
     * `author_type` never crosses: it holds a PHP class name, which tells the
     * browser nothing and tells an attacker something. What the screen actually
     * needs is which of the three kinds of writer this was, and their name.
     *
     * @return array<string, mixed>
     */
    public static function payload(RequestComment $comment): array
    {
        $kind = match (true) {
            $comment->is_system                      => 'system',
            $comment->author_type === Client::class   => 'client',
            default                                   => 'staff',
        };

        $author = $comment->author;

        $name = match ($kind) {
            'client' => $author instanceof Client
                ? ($author->company_name ?: $author->name)
                : 'العميل',
            'staff'  => $author?->name ?? 'المكتب',
            default  => $author?->name ?? 'النظام',
        };

        return [
            'id'          => $comment->id,
            'body'        => $comment->body,
            'is_internal' => $comment->is_internal,
            'is_system'   => $comment->is_system,
            'created_at'  => $comment->created_at?->toISOString(),
            'author'      => [
                'kind'     => $kind,
                'name'     => $name,
                // Who inside the company wrote it — the whole point of D-11's
                // shared account plus a named representative.
                'contact'  => $comment->contact?->name,
                'position' => $comment->contact?->position,
            ],
        ];
    }

    /**
     * A contact only ever belongs to the request's own client, and only a client
     * author names one. The portal posts this id, so the check belongs here —
     * accepting a stranger's id would print that stranger's name to both sides.
     */
    private function resolveContact(LegalRequest $request, Model $author, ?string $contactId): ?string
    {
        if ($contactId === null || ! $author instanceof Client) {
            return null;
        }

        $belongs = ClientContact::where('id', $contactId)
            ->where('client_id', $request->client_id)
            ->exists();

        if (! $belongs) {
            throw ValidationException::withMessages([
                'contact_id' => 'الممثل المختار لا يتبع هذه الشركة',
            ]);
        }

        return $contactId;
    }
}
