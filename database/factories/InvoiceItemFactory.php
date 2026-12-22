<?php

namespace Database\Factories;

use App\Models\Invoice;
use App\Models\InvoiceItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<InvoiceItem>
 */
class InvoiceItemFactory extends Factory
{
    protected $model = InvoiceItem::class;

    public function definition(): array
    {
        $quantity  = 1;
        $unitPrice = 25000;

        return [
            'invoice_id'  => Invoice::factory(),
            'description' => 'أتعاب محاماة',
            'quantity'    => $quantity,
            'unit_price'  => $unitPrice,
            'total'       => $quantity * $unitPrice,
            'sort_order'  => 1,
        ];
    }
}
