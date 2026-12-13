<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Warranty;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use OpenSpout\Common\Entity\Cell;
use OpenSpout\Common\Entity\Cell\StringCell;
use OpenSpout\Common\Entity\Row;
use OpenSpout\Common\Entity\Style\Border;
use OpenSpout\Common\Entity\Style\BorderPart;
use OpenSpout\Common\Entity\Style\CellVerticalAlignment;
use OpenSpout\Common\Entity\Style\Color;
use OpenSpout\Common\Entity\Style\Style;
use OpenSpout\Writer\AutoFilter;
use OpenSpout\Writer\XLSX\Entity\SheetView;
use OpenSpout\Writer\XLSX\Writer as XlsxWriter;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class WarrantyController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'status'   => 'nullable|in:active,expiring,expired,voided',
            'page'     => 'nullable|integer|min:1|max:1000',
            'per_page' => 'nullable|integer|min:1|max:1000',
        ]);

        $warranties = $this->filtered($request)
            ->paginate($request->integer('per_page', 15));

        return response()->json($warranties);
    }

    /**
     * Shared by index() and export() so the Excel file always matches the list.
     * Mirrored offline in frontend/src/lib/offline/queries.ts (queryWarranties).
     */
    private function filtered(Request $request): Builder
    {
        return Warranty::with('product', 'voidedByUser')
            ->when($request->search, function ($q) use ($request) {
                $term = '%' . $request->search . '%';
                $q->where(function ($q) use ($term) {
                    $q->where('client_name', 'like', $term)
                        ->orWhere('reference', 'like', $term)
                        ->orWhere('chassis_number', 'like', $term);
                });
            })
            ->when($request->status === 'active', fn($q) => $q->where('is_voided', false)->where('warranty_end_date', '>=', now()->startOfDay()))
            // "Expire bientôt": still valid, but ends within the next 30 days
            ->when($request->status === 'expiring', fn($q) => $q->where('is_voided', false)
                ->where('warranty_end_date', '>=', now()->startOfDay())
                ->where('warranty_end_date', '<=', now()->startOfDay()->addDays(Warranty::EXPIRING_SOON_DAYS)))
            ->when($request->status === 'expired', fn($q) => $q->where('is_voided', false)->where('warranty_end_date', '<', now()->startOfDay()))
            ->when($request->status === 'voided', fn($q) => $q->where('is_voided', true))
            ->orderByDesc('warranty_end_date')
            ->orderByDesc('id');
    }

    /**
     * Excel (.xlsx) export of the warranties — with no filter, every warranty
     * in the database. Lets the shop keep a copy of its customers' warranties
     * on its own computer. Same filters as index(), no pagination.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $request->validate([
            'search' => 'nullable|string|max:100',
            'status' => 'nullable|in:active,expiring,expired,voided',
        ]);

        $path = tempnam(sys_get_temp_dir(), 'garanties');
        $writer = new XlsxWriter();
        $writer->openToFile($path);

        $sheet = $writer->getCurrentSheet();
        $sheet->setName('Garanties');
        $sheet->setSheetView((new SheetView())->setFreezeRow(2));
        foreach ([8, 28, 16, 30, 18, 22, 13, 13, 18, 14, 40, 40, 18, 20, 18] as $i => $width) {
            $sheet->setColumnWidth($width, $i + 1);
        }

        // Thin border on every cell so the sheet reads as a real table
        $line = fn (string $side) => new BorderPart($side, 'A6A6A6', Border::WIDTH_THIN, Border::STYLE_SOLID);
        $border = new Border($line(Border::LEFT), $line(Border::RIGHT), $line(Border::TOP), $line(Border::BOTTOM));
        $cell = fn () => (new Style())->setBorder($border)->setCellVerticalAlignment(CellVerticalAlignment::TOP);

        $header = $cell()->setFontBold()->setFontColor(Color::WHITE)->setBackgroundColor('1F7A0E')
            ->setCellVerticalAlignment(CellVerticalAlignment::CENTER);
        $plain = $cell();
        $date = $cell()->setFormat('dd/mm/yyyy');
        $dateTime = $cell()->setFormat('dd/mm/yyyy hh:mm');
        $wrap = $cell()->setShouldWrapText();
        // Always a plain text cell: Cell::fromValue() would turn a value that
        // starts with "=" into a live Excel formula (formula injection).
        $text = fn (string $value, ?Style $style = null): Cell => new StringCell($value, $style ?? $plain);

        // Excel filter buttons on the header row
        $count = $this->filtered($request)->count();
        $sheet->setAutoFilter(new AutoFilter(0, 1, 14, $count + 1));

        $writer->addRow(Row::fromValues([
            'N°', 'Client', 'Téléphone', 'Produit', 'Référence', 'N° de châssis',
            'Début', 'Fin', 'Statut', 'Jours restants', 'Notes',
            "Motif d'annulation", 'Annulée le', 'Annulée par', 'Créée le',
        ], $header));

        $labels = ['active' => 'Sous garantie', 'expired' => 'Expirée', 'voided' => 'Annulée'];
        $today = now()->startOfDay();

        // chunk(): constant memory even with thousands of warranties
        $this->filtered($request)->chunk(500, function ($warranties) use ($writer, $labels, $today, $plain, $date, $dateTime, $wrap, $text) {
            foreach ($warranties as $w) {
                $end = $w->warranty_end_date;
                $status = $labels[$w->status];
                if ($w->status === 'active' && $end->lte($today->copy()->addDays(Warranty::EXPIRING_SOON_DAYS))) {
                    $status = 'Expire bientôt';
                }

                $writer->addRow(new Row([
                    Cell::fromValue($w->id, $plain),
                    $text($w->client_name),
                    $text((string) $w->client_phone),
                    $text($w->product?->name ?? '(produit supprimé)'),
                    $text($w->reference),
                    $text($w->chassis_number),
                    Cell::fromValue($w->warranty_start_date?->toDateTimeImmutable(), $date),
                    Cell::fromValue($end?->toDateTimeImmutable(), $date),
                    $text($status),
                    Cell::fromValue($w->status === 'active' ? (int) $today->diffInDays($end) : null, $plain),
                    $text((string) $w->notes, $wrap),
                    $text((string) $w->voided_reason, $wrap),
                    Cell::fromValue($w->voided_at?->toDateTimeImmutable(), $dateTime),
                    $text((string) $w->voidedByUser?->name),
                    Cell::fromValue($w->created_at?->toDateTimeImmutable(), $dateTime),
                ]));
            }
        });

        $writer->close();

        return response()
            ->download($path, 'garanties-motorelm-' . now()->format('Y-m-d') . '.xlsx', [
                'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            ])
            ->deleteFileAfterSend();
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id'           => 'required|integer|exists:products,id',
            'client_name'          => 'required|string|max:150',
            'client_phone'         => 'nullable|string|max:30',
            'reference'            => 'required|string|max:100',
            'chassis_number'       => 'required|string|max:100',
            'warranty_start_date'  => 'required|date',
            'warranty_end_date'    => 'required|date|after_or_equal:warranty_start_date',
            'notes'                => 'nullable|string|max:2000',
        ]);

        $warranty = Warranty::create($validated);

        return response()->json($warranty->load('product'), 201);
    }

    public function show(Warranty $warranty): JsonResponse
    {
        return response()->json($warranty->load('product.category', 'voidedByUser'));
    }

    public function update(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'product_id'           => 'sometimes|integer|exists:products,id',
            'client_name'          => 'sometimes|string|max:150',
            'client_phone'         => 'nullable|string|max:30',
            'reference'            => 'sometimes|string|max:100',
            'chassis_number'       => 'sometimes|string|max:100',
            'warranty_start_date'  => 'sometimes|date',
            'warranty_end_date'    => 'sometimes|date|after_or_equal:warranty_start_date',
            'notes'                => 'nullable|string|max:2000',
        ]);

        $warranty->update($validated);

        return response()->json($warranty->load('product'));
    }

    public function destroy(Warranty $warranty): JsonResponse
    {
        $warranty->delete();

        return response()->json(['message' => 'Garantie supprimée.']);
    }

    /**
     * Void a warranty — e.g. the client had the product opened/repaired by an
     * unauthorized workshop instead of MOTORELM or its parent company, which
     * invalidates the guarantee regardless of the end date.
     */
    public function void(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'required|string|max:1000',
        ]);

        // forceFill(): these columns are deliberately excluded from $fillable
        // so the generic update() endpoint can't mass-assign them — this is
        // the one controlled path allowed to set them.
        $warranty->forceFill([
            'is_voided'     => true,
            'voided_reason' => $validated['reason'],
            'voided_at'     => now(),
            'voided_by'     => $request->user()->id,
        ])->save();

        return response()->json($warranty->load('product', 'voidedByUser'));
    }

    /** Undo an accidental void — restores the warranty to its date-based status. */
    public function restore(Warranty $warranty): JsonResponse
    {
        $warranty->forceFill([
            'is_voided'     => false,
            'voided_reason' => null,
            'voided_at'     => null,
            'voided_by'     => null,
        ])->save();

        return response()->json($warranty->load('product'));
    }
}
