<?php

namespace App\Listeners\Advisory;

use App\Events\Advisory\LegalRequestCommented;
use App\Models\Client;
use App\Models\User;
use App\Notifications\LegalRequestCommentNotification;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Support\Facades\Notification;

/**
 * Tells the other side of the conversation that somebody wrote.
 */
class NotifyOnRequestComment implements ShouldQueue
{
    public function handle(LegalRequestCommented $event): void
    {
        $comment = $event->comment;

        // 🔴 The first line, and the reason internal notes are usable at all: an
        // internal comment notifies NOBODY. Not the company — obviously — and not
        // the office either, because everyone who can act on the request already
        // has its timeline in front of them. A notification whose body quoted an
        // internal note would also put that note in an email.
        if ($comment->is_internal) {
            return;
        }

        $request = $comment->legalRequest;

        if (! $request) {
            return;
        }

        $notification = new LegalRequestCommentNotification($comment);

        if ($comment->author_type === Client::class) {
            // From the company: the adviser answers it. If nobody owns the
            // request yet, it falls to whoever hands requests out — otherwise the
            // message lands in an inbox no scope-'own' adviser can even see.
            if ($request->assignee) {
                $request->assignee->notify($notification);

                return;
            }

            Notification::send(
                User::withPermission('advisory.requests.assign', includeSuper: true)->get(),
                $notification,
            );

            return;
        }

        // From the office: the company hears it.
        $request->client?->notify($notification);
    }
}
