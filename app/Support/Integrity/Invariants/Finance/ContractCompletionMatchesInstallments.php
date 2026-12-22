<?php

namespace App\Support\Integrity\Invariants\Finance;

use App\Enums\ContractStatus;
use App\Enums\InstallmentStatus;
use App\Models\FeeContract;
use App\Support\Integrity\Invariant;
use Illuminate\Support\Collection;

/** A fee contract is «مكتمل» exactly when every installment is paid, and has the installments it promises. */
final class ContractCompletionMatchesInstallments extends Invariant
{
    public function name(): string
    {
        return 'عقد الأتعاب «مكتمل» إذا وفقط إذا سُدّدت كل دفعاته، وعدد دفعاته كما نصّ';
    }

    public function module(): string
    {
        return 'finance';
    }

    public function violations(): Collection
    {
        $found = collect();

        foreach (FeeContract::with('installments')->lazy() as $contract) {
            $allPaid = $contract->installments->isNotEmpty()
                && $contract->installments->every(fn ($i) => $i->status === InstallmentStatus::Paid);

            if ($allPaid !== ($contract->status === ContractStatus::Completed)) {
                $found->push($this->violation(
                    $contract->contract_number,
                    $allPaid ? "كل الدفعات مسدّدة وحالته «{$contract->status->value}»" : 'معلّم مكتملاً وفيه دفعات غير مسدّدة',
                ));
            }

            if ($contract->installments->count() !== (int) $contract->installments_count) {
                $found->push($this->violation(
                    $contract->contract_number,
                    "ينصّ على {$contract->installments_count} دفعات وفيه {$contract->installments->count()}",
                ));
            }
        }

        return $found;
    }
}
