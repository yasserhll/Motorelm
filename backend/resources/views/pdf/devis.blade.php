<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<style>
    @page { margin: 28px 40px; }
    * { box-sizing: border-box; }
    body { font-family: 'DejaVu Sans', sans-serif; color: #16201a; font-size: 12px; }

    .header { width: 100%; border-bottom: 3px solid #16a30a; padding-bottom: 14px; margin-bottom: 22px; }
    .header table { width: 100%; }
    .header .logo img { height: 42px; }
    .header .doc-title { text-align: right; }
    .header .doc-title h1 { margin: 0; font-size: 22px; letter-spacing: 2px; color: #0d1a0d; }
    .header .doc-title p { margin: 2px 0 0; font-size: 11px; color: #555; }

    .meta { width: 100%; margin-bottom: 22px; }
    .meta table { width: 100%; }
    .meta td { vertical-align: top; padding: 0; }
    .meta .box { border: 1px solid #dfe5df; padding: 10px 12px; width: 47%; }
    .meta .label { font-size: 9px; letter-spacing: 1px; text-transform: uppercase; color: #16a30a; font-weight: bold; margin-bottom: 4px; }
    .meta .line { margin: 1px 0; color: #333; }

    table.items { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
    table.items th { background: #0d1a0d; color: #fff; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; text-align: left; padding: 9px 10px; }
    table.items th.num { text-align: right; }
    table.items td { padding: 10px; border-bottom: 1px solid #e4e9e4; font-size: 11.5px; vertical-align: top; }
    table.items td.num { text-align: right; white-space: nowrap; }
    table.items .prod-name { font-weight: bold; color: #0d1a0d; }
    table.items .prod-sub { color: #777; font-size: 10px; margin-top: 2px; }
    table.items .strike { text-decoration: line-through; color: #999; font-size: 10px; }

    .totals { width: 100%; margin-top: 6px; }
    .totals table { width: 260px; float: right; border-collapse: collapse; }
    .totals td { padding: 6px 10px; font-size: 11.5px; }
    .totals .grand td { border-top: 2px solid #0d1a0d; font-weight: bold; font-size: 14px; color: #0d1a0d; padding-top: 10px; }

    .clear { clear: both; }

    .notes { margin-top: 40px; padding: 12px 14px; background: #f5f8f5; border-left: 3px solid #16a30a; font-size: 10.5px; color: #444; line-height: 1.6; }

    .footer { margin-top: 50px; border-top: 1px solid #dfe5df; padding-top: 12px; font-size: 9.5px; color: #888; text-align: center; line-height: 1.6; }
</style>
</head>
<body>

    <div class="header">
        <table>
            <tr>
                <td class="logo"><img src="{{ $logoPath }}" alt="MOTORELM"></td>
                <td class="doc-title">
                    <h1>DEVIS</h1>
                    <p>N&deg; {{ $quoteNumber }}</p>
                    <p>Émis le {{ $date }} &mdash; valable jusqu'au {{ $validUntil }}</p>
                </td>
            </tr>
        </table>
    </div>

    <div class="meta">
        <table>
            <tr>
                <td>
                    <div class="box">
                        <div class="label">Émis par</div>
                        <div class="line"><strong>MOTORELM</strong></div>
                        <div class="line">{{ $company['address'] }}</div>
                        <div class="line">Tél : {{ $company['phone'] }}</div>
                        <div class="line">Email : {{ $company['email'] }}</div>
                    </div>
                </td>
                <td style="width: 6%;"></td>
                <td>
                    <div class="box">
                        <div class="label">Destinataire</div>
                        <div class="line">Nom : ________________________</div>
                        <div class="line">Téléphone : ___________________</div>
                        <div class="line">Ville : _______________________</div>
                    </div>
                </td>
            </tr>
        </table>
    </div>

    <table class="items">
        <thead>
            <tr>
                <th>Article</th>
                <th class="num">Qté</th>
                <th class="num">Prix unitaire</th>
                <th class="num">Total</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>
                    <div class="prod-name">{{ $product->name }}</div>
                    @if($product->brand || $product->model)
                        <div class="prod-sub">{{ trim(($product->brand ?? '') . ' ' . ($product->model ?? '')) }}</div>
                    @endif
                    @if($product->category)
                        <div class="prod-sub">{{ $product->category->name }}</div>
                    @endif
                </td>
                <td class="num">1</td>
                <td class="num">
                    @if($product->original_price && $product->original_price > $product->price)
                        <div class="strike">{{ number_format($product->original_price, 0, ',', ' ') }} MAD</div>
                    @endif
                    {{ number_format($product->price, 0, ',', ' ') }} MAD
                </td>
                <td class="num">{{ number_format($product->price, 0, ',', ' ') }} MAD</td>
            </tr>
        </tbody>
    </table>

    <div class="totals">
        <table>
            <tr class="grand">
                <td>Total TTC</td>
                <td class="num" style="text-align: right;">{{ number_format($product->price, 0, ',', ' ') }} MAD</td>
            </tr>
        </table>
    </div>
    <div class="clear"></div>

    <div class="notes">
        Ce devis est fourni à titre indicatif et ne constitue pas une facture. Il reste valable {{ $validityDays }} jours
        à compter de sa date d'émission, sous réserve de disponibilité du produit en stock. Pour confirmer votre
        commande ou obtenir des précisions, contactez-nous directement par téléphone, email ou en boutique.
    </div>

    <div class="footer">
        MOTORELM &mdash; {{ $company['address'] }}<br>
        {{ $company['phone'] }} &mdash; {{ $company['email'] }}
    </div>

</body>
</html>
