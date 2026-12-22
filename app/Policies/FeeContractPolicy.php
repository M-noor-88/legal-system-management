<?php

namespace App\Policies;

use App\Models\FeeContract;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

class FeeContractPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('finance.contracts.viewAny');
    }

    public function view(User $user, FeeContract $contract): bool
    {
        // Finance staff: all. A lawyer: only a contract tied to one of their cases.
        return $this->allow($user, 'finance.contracts.view', $contract->case?->lawyer_id === $user->id);
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('finance.contracts.create');
    }

    public function update(User $user, FeeContract $contract): bool
    {
        return $user->hasPermission('finance.contracts.update');
    }

    public function approve(User $user, FeeContract $contract): bool
    {
        return $user->hasPermission('finance.contracts.approve');
    }

    public function reject(User $user, FeeContract $contract): bool
    {
        return $user->hasPermission('finance.contracts.approve');
    }

    public function cancel(User $user, FeeContract $contract): bool
    {
        return $user->hasPermission('finance.contracts.cancel');
    }
}
