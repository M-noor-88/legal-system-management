<?php

namespace App\Support\Integrity;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/**
 * The service-side half of principle 7: records linked together belong to the
 * same client. BelongsToClient guards the form; this guards every other way a
 * write can arrive (a job, a seeder, a second controller, a future API).
 */
final class Ownership
{
    /**
     * @param  array<string, Model|null>  $linked  field name => linked model (null links are skipped)
     *
     * @throws ValidationException naming the first field whose record is another client's
     */
    public static function assertSameClient(?string $clientId, array $linked, string $clientColumn = 'client_id'): void
    {
        foreach ($linked as $field => $model) {
            if ($model === null) {
                continue;
            }

            if ($clientId === null || (string) $model->getAttribute($clientColumn) !== (string) $clientId) {
                throw ValidationException::withMessages([
                    $field => 'السجل المرتبط لا يخص هذا العميل.',
                ]);
            }
        }
    }
}
