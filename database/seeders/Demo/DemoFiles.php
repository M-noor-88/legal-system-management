<?php

namespace Database\Seeders\Demo;

use App\Models\OfficeSetting;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Mpdf\Mpdf;
use Mpdf\Output\Destination;
use RuntimeException;
use ZipArchive;

/**
 * Real files behind the demo's document rows.
 *
 * Every download in the system goes `Storage::disk('secure')->exists()` → 404
 * when the file is missing — correct in production, and an embarrassment in
 * front of a client. So each seeded document, attachment, contract copy and
 * payment proof gets a genuine file: a one-page Arabic PDF rendered with mPDF
 * (the same engine as the invoice PDF, so the script joins and reads RTL), or a
 * small Word document for drafts.
 *
 * Every file says on its face that it is a demo document. A seeded file must
 * never be mistakable for a real one if it is ever forwarded.
 *
 * `$lightweight` swaps mPDF for a fixed minimal PDF. The test suite sets it:
 * the files are still written and sized, without ~0.3 s of rendering apiece.
 */
final class DemoFiles
{
    public const DISK = 'secure';

    public static bool $lightweight = false;

    private ?string $officeName = null;

    /**
     * @param  array<string, string>  $meta        label => value rows under the title
     * @param  list<string>           $paragraphs
     * @return array{path:string, size:int, type:string}
     */
    public function pdf(string $directory, string $title, array $meta = [], array $paragraphs = []): array
    {
        $bytes = self::$lightweight
            ? $this->minimalPdf()
            : $this->renderPdf($title, $meta, $paragraphs);

        return $this->put($directory, 'pdf', $bytes);
    }

    /**
     * A small but genuine .docx — opens in Word with right-to-left paragraphs.
     *
     * @param  list<string>  $paragraphs
     * @return array{path:string, size:int, type:string}
     */
    public function docx(string $directory, string $title, array $paragraphs): array
    {
        if (! class_exists(ZipArchive::class)) {
            // No zip extension: fall back to a PDF rather than fail the seed.
            return $this->pdf($directory, $title, [], $paragraphs);
        }

        $tmp = tempnam(sys_get_temp_dir(), 'demo-docx');
        $zip = new ZipArchive;

        if ($zip->open($tmp, ZipArchive::OVERWRITE) !== true) {
            throw new RuntimeException('DemoFiles: cannot open a temporary zip for the .docx');
        }

        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            .'<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            .'<Default Extension="xml" ContentType="application/xml"/>'
            .'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            .'</Types>');

        $zip->addFromString('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            .'<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            .'</Relationships>');

        $body = $this->docxParagraph($this->office(), 22, true)
            .$this->docxParagraph($title, 32, true);

        foreach ($paragraphs as $paragraph) {
            $body .= $this->docxParagraph($paragraph, 24, false);
        }

        $body .= $this->docxParagraph('مستند تجريبي لأغراض العرض — جميع البيانات الواردة فيه افتراضية.', 18, false);

        $zip->addFromString('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            .'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            .'<w:body>'.$body.'<w:sectPr><w:bidi/></w:sectPr></w:body></w:document>');

        $zip->close();

        $bytes = (string) file_get_contents($tmp);
        @unlink($tmp);

        return $this->put($directory, 'docx', $bytes);
    }

    /** @return array{path:string, size:int, type:string} */
    private function put(string $directory, string $extension, string $bytes): array
    {
        // Same shape as Laravel's hashName(): a random 40-character name, so a
        // demo file is indistinguishable on disk from an uploaded one.
        $path = trim($directory, '/').'/'.Str::random(40).'.'.$extension;

        if (! Storage::disk(self::DISK)->put($path, $bytes)) {
            throw new RuntimeException("DemoFiles: could not write {$path} to the secure disk");
        }

        return ['path' => $path, 'size' => strlen($bytes), 'type' => $extension];
    }

    /**
     * @param  array<string, string>  $meta
     * @param  list<string>           $paragraphs
     */
    private function renderPdf(string $title, array $meta, array $paragraphs): string
    {
        $e = fn (string $text): string => htmlspecialchars($text, ENT_QUOTES, 'UTF-8');

        $rows = '';
        foreach ($meta as $label => $value) {
            $rows .= '<tr><td style="width:32%;color:#64748b;padding:5px 8px;border-bottom:1px solid #e2e8f0">'.$e($label).'</td>'
                .'<td style="padding:5px 8px;border-bottom:1px solid #e2e8f0;font-weight:bold;color:#0f172a">'.$e($value).'</td></tr>';
        }

        $body = '';
        foreach ($paragraphs as $paragraph) {
            $body .= '<p style="margin:0 0 10px;line-height:1.9;color:#1e293b">'.$e($paragraph).'</p>';
        }

        $html = '<div style="border-bottom:3px solid #c9a227;padding-bottom:8px;margin-bottom:22px">'
            .'<div style="font-size:15pt;font-weight:bold;color:#111d3c">'.$e($this->office()).'</div>'
            .'</div>'
            .'<h1 style="font-size:19pt;color:#111d3c;margin:0 0 14px">'.$e($title).'</h1>'
            .($rows !== '' ? '<table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin-bottom:18px">'.$rows.'</table>' : '')
            .$body;

        $tempDir = storage_path('app/mpdf');
        if (! is_dir($tempDir)) {
            @mkdir($tempDir, 0775, true);
        }

        $mpdf = new Mpdf([
            'mode'             => 'utf-8',
            'format'           => 'A4',
            'margin_left'      => 16,
            'margin_right'     => 16,
            'margin_top'       => 16,
            'margin_bottom'    => 18,
            'tempDir'          => $tempDir,
            'autoScriptToLang' => true,
            'autoLangToFont'   => true,
        ]);
        $mpdf->SetDirectionality('rtl');
        $mpdf->SetHTMLFooter(
            '<div style="text-align:center;font-size:8.5pt;color:#94a3b8">مستند تجريبي لأغراض العرض — جميع البيانات الواردة فيه افتراضية</div>'
        );
        $mpdf->WriteHTML($html);

        return $mpdf->Output('', Destination::STRING_RETURN);
    }

    /** A valid one-page blank PDF — for the test suite only. */
    private function minimalPdf(): string
    {
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $object) {
            $offsets[] = strlen($pdf);
            $pdf .= ($i + 1)." 0 obj\n{$object}\nendobj\n";
        }

        $xref = strlen($pdf);
        $pdf .= "xref\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }

        return $pdf."trailer\n<< /Size ".(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF\n";
    }

    private function docxParagraph(string $text, int $halfPoints, bool $bold): string
    {
        $text = htmlspecialchars($text, ENT_XML1 | ENT_QUOTES, 'UTF-8');
        $run = '<w:rPr><w:rtl/>'.($bold ? '<w:b/><w:bCs/>' : '')
            ."<w:sz w:val=\"{$halfPoints}\"/><w:szCs w:val=\"{$halfPoints}\"/></w:rPr>";

        return '<w:p><w:pPr><w:bidi/><w:spacing w:after="160"/></w:pPr>'
            ."<w:r>{$run}<w:t xml:space=\"preserve\">{$text}</w:t></w:r></w:p>";
    }

    private function office(): string
    {
        return $this->officeName ??= (string) (OfficeSetting::current()?->office_name ?? 'مكتب المحاماة');
    }
}
