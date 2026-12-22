<?php

namespace App\Support\Concurrency;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use LogicException;

/**
 * Row locks for state changes (roadmap §2, principle 2).
 *
 * Every status change follows the same three moves: open a transaction, LOCK
 * the parent row, then re-read it and check the transition against the locked
 * copy — never against the model the route handed in, which may be seconds
 * stale. Two clicks on "approve" otherwise both read "pending" and both win.
 */
final class Locks
{
    /**
     * The row behind $model, re-read under `SELECT … FOR UPDATE`.
     *
     * MUST run inside the transaction that writes: a row lock is released when
     * its transaction ends, so a lock taken in a transaction of its own would be
     * gone before the write and would serialise nothing (the same contract as
     * NumberGenerator).
     *
     * @template T of Model
     * @param  T  $model
     * @return T
     */
    public static function fresh(Model $model): Model
    {
        if (DB::connection($model->getConnectionName())->transactionLevel() === 0) {
            throw new LogicException(
                'Locks::fresh() must run inside the transaction that writes — '.
                'a row lock is released the moment its transaction ends.'
            );
        }

        return $model->newQuery()
            ->whereKey($model->getKey())
            ->lockForUpdate()
            ->firstOrFail();
    }
}
