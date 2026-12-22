<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <title>{{ $invoice->invoice_number }}</title>
    <style>
        * { font-family: 'DejaVu Sans', sans-serif; }
        @page { margin: 28px 32px; }
        body { color: #1c2434; font-size: 12px; direction: rtl; }
        .muted { color: #5b6677; }
        .small { font-size: 10px; }

        .header { width: 100%; border-bottom: 2px solid #16233f; padding-bottom: 12px; margin-bottom: 6px; }
        .header td { vertical-align: top; }
        .office-name { font-size: 18px; font-weight: bold; color: #16233f; }
        .doc-title { font-size: 16px; font-weight: bold; color: #16233f; }
        .doc-title-en { font-size: 10px; color: #5b6677; }

        .meta { width: 100%; margin: 14px 0; }
        .meta td { vertical-align: top; width: 50%; padding: 0 0 2px; }
        .meta .label { color: #5b6677; }
        .meta .value { font-weight: bold; }

        table.items { width: 100%; border-collapse: collapse; margin-top: 8px; }
        table.items th { background: #16233f; color: #fff; padding: 7px 8px; text-align: right; font-size: 11px; }
        table.items td { padding: 7px 8px; border-bottom: 1px solid #e3e8f0; }
        table.items td.num { text-align: left; direction: ltr; }

        .summary { width: 100%; margin-top: 12px; }
        .summary > tbody > tr > td { vertical-align: top; }
        .summary-qr { width: 42%; text-align: center; }
        .summary-qr img { width: 120px; height: 120px; }
        .summary-totals { width: 58%; }

        .totals { width: 100%; border-collapse: collapse; }
        .totals td { padding: 5px 8px; }
        .totals td.num { text-align: left; direction: ltr; }
        .totals tr.grand td { background: #16233f; color: #fff; font-weight: bold; font-size: 13px; }

        .clearfix { clear: both; }
        .bank { margin-top: 22px; border: 1px solid #ccd4e2; background: #fafbfd; padding: 12px; }
        .bank h4 { margin: 0 0 6px; color: #16233f; font-size: 12px; }
        .ltr { direction: ltr; text-align: left; }
        .footer { margin-top: 26px; text-align: center; color: #8a94a6; font-size: 10px; }
    </style>
</head>
<body>
    @php
        $money = fn ($v) => number_format((float) $v, 2, '.', ',');
    @endphp

    {{-- Office / document header --}}
    <table class="header">
        <tr>
            <td style="width: 60%;">
                <div class="office-name">{{ $office->office_name ?? 'مكتب المحاماة' }}</div>
                @if($office?->address)<div class="small muted">{{ $office->address }}</div>@endif
                @if($office?->phone)<div class="small muted ltr">{{ $office->phone }}</div>@endif
                <div class="small muted">الرقم الضريبي: <span class="ltr">{{ $office->tax_number ?? '—' }}</span></div>
            </td>
            <td style="width: 40%; text-align: left;">
                <div class="doc-title">فاتورة ضريبية</div>
                <div class="doc-title-en">TAX INVOICE</div>
                <div class="small" style="margin-top: 6px;">رقم الفاتورة: <span class="ltr" style="font-weight: bold;">{{ $invoice->invoice_number }}</span></div>
            </td>
        </tr>
    </table>

    {{-- Parties + dates --}}
    <table class="meta">
        <tr>
            <td>
                <div class="label small">العميل</div>
                <div class="value">{{ $invoice->client?->name ?? '—' }}</div>
                @if($invoice->client?->tax_number)
                    <div class="small muted">الرقم الضريبي: <span class="ltr">{{ $invoice->client->tax_number }}</span></div>
                @endif
                @if($invoice->client?->city)<div class="small muted">{{ $invoice->client->city }}</div>@endif
            </td>
            <td>
                <div><span class="label">تاريخ الإصدار:</span> <span class="value ltr">{{ $invoice->issued_at?->format('Y-m-d') }}</span></div>
                <div><span class="label">تاريخ الاستحقاق:</span> <span class="value ltr">{{ $invoice->due_at?->format('Y-m-d') }}</span></div>
                @if($invoice->contract)
                    <div><span class="label">العقد:</span> <span class="value ltr">{{ $invoice->contract->contract_number }}</span></div>
                @endif
            </td>
        </tr>
    </table>

    {{-- Line items --}}
    <table class="items">
        <thead>
            <tr>
                <th style="width: 6%;">#</th>
                <th style="width: 48%;">البند</th>
                <th style="width: 12%;">الكمية</th>
                <th style="width: 17%;">سعر الوحدة</th>
                <th style="width: 17%;">الإجمالي</th>
            </tr>
        </thead>
        <tbody>
            @foreach($invoice->items as $item)
                <tr>
                    <td class="num">{{ $loop->iteration }}</td>
                    <td>{{ $item->description }}</td>
                    <td class="num">{{ rtrim(rtrim($money($item->quantity), '0'), '.') }}</td>
                    <td class="num">{{ $money($item->unit_price) }}</td>
                    <td class="num">{{ $money($item->total) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    {{-- ZATCA QR (right) + totals (left) — table layout renders reliably in RTL --}}
    <table class="summary">
        <tr>
            <td class="summary-qr">
                <img src="{{ $qr }}" alt="ZATCA QR">
                <div class="small muted" style="margin-top: 4px;">رمز الاستجابة السريعة — هيئة الزكاة والضريبة</div>
            </td>
            <td class="summary-totals">
                <table class="totals">
                    <tr>
                        <td class="muted">المجموع قبل الضريبة</td>
                        <td class="num">{{ $money($invoice->subtotal) }} ر.س</td>
                    </tr>
                    <tr>
                        <td class="muted">ضريبة القيمة المضافة (15%)</td>
                        <td class="num">{{ $money($invoice->tax_amount) }} ر.س</td>
                    </tr>
                    <tr class="grand">
                        <td>الإجمالي المستحق</td>
                        <td class="num">{{ $money($invoice->total) }} ر.س</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    {{-- Bank transfer instructions (no e-payment) --}}
    @if($office?->bank_name || $office?->bank_iban)
        <div class="bank">
            <h4>تعليمات السداد — تحويل بنكي</h4>
            @if($office?->bank_name)<div><span class="muted">البنك:</span> {{ $office->bank_name }}</div>@endif
            @if($office?->bank_iban)<div><span class="muted">الآيبان:</span> <span class="ltr" style="font-weight: bold;">{{ $office->bank_iban }}</span></div>@endif
            <div class="small muted" style="margin-top: 4px;">يُرجى إرسال إشعار التحويل للمكتب بعد السداد.</div>
        </div>
    @endif

    @if($invoice->notes)
        <div style="margin-top: 14px;"><span class="muted small">ملاحظات:</span> <span class="small">{{ $invoice->notes }}</span></div>
    @endif

    <div class="footer">
        هذه فاتورة ضريبية صادرة إلكترونياً ولا تتطلب توقيعاً — {{ $office->office_name ?? '' }}
    </div>
</body>
</html>
