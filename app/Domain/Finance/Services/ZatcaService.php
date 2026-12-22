<?php

namespace App\Domain\Finance\Services;

use App\Models\Invoice;
use App\Models\OfficeSetting;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;

/**
 * ZATCA Phase-1 (e-invoicing) helper.
 *
 * Builds the TLV (Tag-Length-Value) payload mandated for the simplified
 * tax-invoice QR code and renders it as an embeddable image for the PDF.
 */
class ZatcaService
{
    /**
     * The five ZATCA Phase-1 QR tags.
     */
    public const TAG_SELLER_NAME = 1;
    public const TAG_VAT_NUMBER  = 2;
    public const TAG_TIMESTAMP   = 3;
    public const TAG_TOTAL       = 4;
    public const TAG_VAT_TOTAL   = 5;

    /**
     * Build the Base64-encoded TLV payload for an invoice.
     *
     * Tags: 1=seller name · 2=VAT number · 3=ISO-8601 timestamp ·
     *       4=invoice total (incl. VAT) · 5=VAT amount.
     */
    public function tlv(Invoice $invoice): string
    {
        $office = OfficeSetting::current();

        $fields = [
            self::TAG_SELLER_NAME => trim((string) ($office?->office_name ?? '')),
            self::TAG_VAT_NUMBER  => trim((string) ($office?->tax_number ?? '')),
            self::TAG_TIMESTAMP   => $this->timestamp($invoice),
            self::TAG_TOTAL       => number_format((float) $invoice->total, 2, '.', ''),
            self::TAG_VAT_TOTAL   => number_format((float) $invoice->tax_amount, 2, '.', ''),
        ];

        $payload = '';
        foreach ($fields as $tag => $value) {
            // An empty field is left out rather than encoded as a zero-length
            // TLV: an office that has not entered its VAT number yet gets a QR
            // without tag 2 (which a reader reports as missing), never one
            // that claims an empty VAT number. Settings is where it is fixed.
            if ($value === '') {
                continue;
            }

            $value = self::fitToLengthByte($value);

            // tag (1 byte) + length (1 byte, UTF-8 byte length) + value
            $payload .= chr($tag) . chr(strlen($value)) . $value;
        }

        return base64_encode($payload);
    }

    /** Phase-1 TLV carries ONE length byte, so no value may exceed 255 bytes. */
    public const MAX_VALUE_BYTES = 255;

    /**
     * Cut a value to at most 255 UTF-8 bytes without splitting a character.
     * `chr(strlen($v))` wraps modulo 256 — a 300-byte Arabic office name used
     * to declare 44 bytes and corrupt every tag after it.
     */
    public static function fitToLengthByte(string $value): string
    {
        if (strlen($value) <= self::MAX_VALUE_BYTES) {
            return $value;
        }

        // mb_strcut works in bytes and never ends inside a multibyte sequence.
        return mb_strcut($value, 0, self::MAX_VALUE_BYTES, 'UTF-8');
    }

    /**
     * Tag 3: the invoice's issue moment as an ISO-8601 UTC instant.
     *
     * `issued_at` is a DATE (the date printed on the invoice), so the time of
     * day comes from `created_at` (when it was actually issued, Asia/Riyadh);
     * an invoice without `issued_at` falls back to `created_at` alone. Converted
     * to UTC on a copy — never mutating the model — before the trailing 'Z'.
     */
    private function timestamp(Invoice $invoice): string
    {
        $created = ($invoice->created_at ?? now())->copy()->timezone(config('app.timezone'));

        $moment = $invoice->issued_at
            ? $invoice->issued_at->copy()->timezone(config('app.timezone'))
                ->setTime((int) $created->format('H'), (int) $created->format('i'), (int) $created->format('s'))
            : $created;

        return $moment->utc()->format('Y-m-d\TH:i:s\Z');
    }

    /**
     * Render the invoice QR code as a PNG `data:` URI ready for an <img src>.
     */
    public function qrDataUri(Invoice $invoice): string
    {
        $options = new QROptions([
            'outputType'  => QRCode::OUTPUT_IMAGE_PNG,
            'eccLevel'    => QRCode::ECC_M,
            'scale'       => 5,
            'imageBase64' => true,
        ]);

        return (new QRCode($options))->render($this->tlv($invoice));
    }
}
