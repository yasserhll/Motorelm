<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Models\Warranty;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use OpenSpout\Reader\XLSX\Reader;
use Tests\TestCase;

class WarrantyExportTest extends TestCase
{
    use RefreshDatabase;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $c = Category::create(['name' => 'Motos', 'slug' => 'motos', 'type' => 'accessory', 'is_active' => true, 'order' => 1]);
        $this->product = Product::create([
            'category_id' => $c->id, 'name' => 'Scooter X', 'slug' => 'scooter-x', 'price' => 100, 'stock' => 3, 'is_available' => true,
        ]);
    }

    private function warranty(array $attrs = []): Warranty
    {
        return Warranty::create(array_merge([
            'product_id' => $this->product->id, 'client_name' => 'Client', 'reference' => 'R-' . uniqid(),
            'chassis_number' => 'CH-' . uniqid(), 'warranty_start_date' => now()->subMonth(), 'warranty_end_date' => now()->addYear(),
        ], $attrs));
    }

    /** @return array{0: list<list<mixed>>, 1: list<object>, 2: string} rows, raw cells, file path */
    private function download(string $query = ''): array
    {
        $response = $this->get('/api/admin/warranties/export' . $query);
        $response->assertOk();
        $this->assertStringContainsString('spreadsheetml', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('garanties-motorelm-', $response->headers->get('Content-Disposition'));

        $file = $response->baseResponse->getFile()->getPathname();
        $reader = new Reader();
        $reader->open($file);
        $rows = [];
        $cells = [];
        foreach ($reader->getSheetIterator() as $sheet) {
            foreach ($sheet->getRowIterator() as $row) {
                $rows[] = $row->toArray();
                array_push($cells, ...$row->getCells());
            }
        }
        $reader->close();

        return [$rows, $cells, $file];
    }

    public function test_export_requires_authentication(): void
    {
        $this->getJson('/api/admin/warranties/export')->assertUnauthorized();
    }

    public function test_employee_exports_every_warranty_with_its_details(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'employee', 'is_active' => true]));
        $this->warranty(['client_name' => 'Ahmed Alami', 'client_phone' => '0612345678', 'reference' => 'REF-1', 'chassis_number' => 'CH-1', 'notes' => 'Révision faite']);
        $this->warranty(['client_name' => 'Ancien client', 'warranty_start_date' => now()->subYears(2), 'warranty_end_date' => now()->subYear()]);

        [$rows] = $this->download();

        $this->assertCount(3, $rows); // header + 2
        $this->assertSame('Client', $rows[0][1]);
        $this->assertSame('N° de châssis', $rows[0][5]);

        $ahmed = collect($rows)->firstWhere(1, 'Ahmed Alami');
        $this->assertSame('0612345678', $ahmed[2]); // phone kept as text (leading zero)
        $this->assertSame('Scooter X', $ahmed[3]);
        $this->assertSame(['REF-1', 'CH-1'], [$ahmed[4], $ahmed[5]]);
        $this->assertInstanceOf(\DateTimeInterface::class, $ahmed[7]); // real Excel date
        $this->assertSame('Sous garantie', $ahmed[8]);
        $this->assertSame('Révision faite', $ahmed[10]);

        $this->assertSame('Expirée', collect($rows)->firstWhere(1, 'Ancien client')[8]);
    }

    public function test_export_applies_the_list_filters(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'is_active' => true]));
        $this->warranty(['client_name' => 'Valide']);
        $this->warranty(['client_name' => 'Expiree', 'warranty_end_date' => now()->subDay()]);
        $voided = $this->warranty(['client_name' => 'Annulee']);
        $this->postJson("/api/admin/warranties/{$voided->id}/void", ['reason' => 'Réparée ailleurs'])->assertOk();

        [$rows] = $this->download('?status=voided');
        $this->assertCount(2, $rows);
        $this->assertSame(['Annulee', 'Annulée', 'Réparée ailleurs'], [$rows[1][1], $rows[1][8], $rows[1][11]]);

        [$rows] = $this->download('?search=Valid');
        $this->assertCount(2, $rows);
        $this->assertSame('Valide', $rows[1][1]);

        $this->getJson('/api/admin/warranties/export?status=nimporte')->assertStatus(422);
    }

    public function test_text_starting_with_equals_is_not_written_as_a_formula(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'is_active' => true]));
        $this->warranty(['client_name' => '=HYPERLINK("http://evil.test","x")', 'notes' => '=1+1']);

        [$rows, , $file] = $this->download();
        $this->assertSame('=HYPERLINK("http://evil.test","x")', $rows[1][1]);

        // Check the raw sheet XML: the reader itself would re-parse "=..." as a
        // formula, so only the file tells whether Excel would run it.
        $zip = new \ZipArchive();
        $zip->open($file);
        $xml = $zip->getFromName('xl/worksheets/sheet1.xml');
        $zip->close();
        $this->assertStringNotContainsString('<f>', $xml);
        $this->assertStringContainsString('t="inlineStr"><is><t>=1+1</t>', $xml);
    }

    public function test_export_still_lists_warranties_when_empty(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin', 'is_active' => true]));
        [$rows] = $this->download();
        $this->assertCount(1, $rows); // header only
    }
}
