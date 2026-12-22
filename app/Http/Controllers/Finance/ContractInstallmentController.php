<?php

namespace App\Http\Controllers\Finance;

use App\Enums\InstallmentStatus;
use App\Http\Controllers\Controller;
use App\Models\ContractInstallment;
use App\Models\FeeContract;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ContractInstallmentController extends Controller
{
    /**
     * Update a single installment's due date / condition.
     * Only editable while the installment has not yet been invoiced.
     */
    public function update(Request $request, FeeContract $contract, ContractInstallment $installment): RedirectResponse
    {
        $this->authorize('update', $contract);

        abort_unless($installment->contract_id === $contract->id, 404);

        abort_unless(
            $installment->status === InstallmentStatus::Pending,
            422,
            'لا يمكن تعديل دفعة صدرت فاتورتها',
        );

        $data = $request->validate([
            'due_condition' => ['nullable', 'string', 'max:200'],
            'due_date'      => ['nullable', 'date'],
        ]);

        $installment->update($data);

        return redirect()->route('finance.contracts.show', $contract)
            ->with('success', 'تم تحديث بيانات الدفعة');
    }
}
