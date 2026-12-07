<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Product;
use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        // Admin user
        User::factory()->create([
            'name'     => 'Admin MOTORELM',
            'email'    => 'admin@motorelm.ma',
            'password' => Hash::make('motorelm2024'),
            'role'     => 'admin',
        ]);

        // Categories
        $categories = [
            ['name' => 'Motos Électriques',     'type' => 'electric_motor',   'order' => 1, 'description' => 'Motos électriques haute performance, zéro émission.'],
            ['name' => 'Motos Classiques',       'type' => 'regular_motor',    'order' => 2, 'description' => 'Motos thermiques de toutes cylindrées.'],
            ['name' => 'Trottinettes Électriques','type' => 'electric_scooter', 'order' => 3, 'description' => 'Trottinettes électriques pour la mobilité urbaine.'],
            ['name' => 'Accessoires',            'type' => 'accessory',        'order' => 4, 'description' => 'Casques, gants, vestes et équipements de protection.'],
            ['name' => 'Pièces Détachées',       'type' => 'spare_part',       'order' => 5, 'description' => 'Pièces de rechange originales et compatibles.'],
        ];

        foreach ($categories as $cat) {
            Category::create(array_merge($cat, ['slug' => Str::slug($cat['name']), 'is_active' => true]));
        }

        // Products
        $products = [
            ['category_id' => 1, 'name' => 'Moto Électrique Sport 3000W', 'price' => 18500, 'original_price' => 21000, 'brand' => 'EcoRide', 'model' => 'SR-3000', 'year' => 2024, 'is_electric' => true, 'is_featured' => true, 'stock' => 5, 'description' => 'Moto électrique haute performance avec batterie lithium 72V 40Ah. Autonomie jusqu\'à 120km.', 'specifications' => ['Puissance' => '3000W', 'Vitesse max' => '120 km/h', 'Autonomie' => '120 km', 'Batterie' => 'Lithium 72V 40Ah', 'Charge' => '4-6h']],
            ['category_id' => 1, 'name' => 'Moto Électrique City 2000W', 'price' => 13900, 'original_price' => null, 'brand' => 'UrbanMoto', 'model' => 'UM-2000', 'year' => 2024, 'is_electric' => true, 'is_featured' => true, 'stock' => 8, 'description' => 'Idéale pour la ville, légère et maniable avec une autonomie de 80km.', 'specifications' => ['Puissance' => '2000W', 'Vitesse max' => '80 km/h', 'Autonomie' => '80 km', 'Batterie' => 'Lithium 60V 30Ah']],
            ['category_id' => 2, 'name' => 'Honda CB125F 2024', 'price' => 22000, 'original_price' => null, 'brand' => 'Honda', 'model' => 'CB125F', 'year' => 2024, 'is_electric' => false, 'is_featured' => true, 'stock' => 3, 'description' => 'Moto 125cc fiable et économique, parfaite pour les trajets quotidiens.', 'specifications' => ['Cylindrée' => '125cc', 'Puissance' => '9.5 CV', 'Consommation' => '2.5L/100km']],
            ['category_id' => 2, 'name' => 'Yamaha MT-07 2023', 'price' => 75000, 'original_price' => 82000, 'brand' => 'Yamaha', 'model' => 'MT-07', 'year' => 2023, 'is_electric' => false, 'is_featured' => true, 'stock' => 2, 'description' => 'Le roadster iconique de Yamaha, 689cc de pur plaisir de conduite.', 'specifications' => ['Cylindrée' => '689cc', 'Puissance' => '73.4 CV', 'Couple' => '68 Nm']],
            ['category_id' => 3, 'name' => 'Trottinette Pro 800W', 'price' => 4500, 'original_price' => 5200, 'brand' => 'SpeedGlide', 'model' => 'Pro-800', 'year' => 2024, 'is_electric' => true, 'is_featured' => true, 'stock' => 15, 'description' => 'Trottinette robuste avec double suspension et frein à disque hydraulique.', 'specifications' => ['Puissance' => '800W', 'Vitesse max' => '45 km/h', 'Autonomie' => '50 km', 'Poids' => '18 kg']],
            ['category_id' => 3, 'name' => 'Trottinette Urban 350W', 'price' => 2800, 'original_price' => null, 'brand' => 'CityZip', 'model' => 'U-350', 'year' => 2024, 'is_electric' => true, 'is_featured' => false, 'stock' => 20, 'description' => 'Trottinette compacte et pliable, idéale pour les courtes distances.', 'specifications' => ['Puissance' => '350W', 'Vitesse max' => '25 km/h', 'Autonomie' => '30 km', 'Poids' => '12 kg']],
            ['category_id' => 4, 'name' => 'Casque Intégral Pro',    'price' => 850,  'original_price' => 1100, 'brand' => 'SafeRide', 'model' => 'SR-Pro', 'year' => null, 'is_electric' => false, 'is_featured' => false, 'stock' => 30, 'description' => 'Casque intégral homologué ECE 22.06 avec visière anti-UV.', 'specifications' => ['Norme' => 'ECE 22.06', 'Poids' => '1.4 kg', 'Ventilation' => '4 entrées d\'air']],
            ['category_id' => 4, 'name' => 'Veste Moto Protection', 'price' => 650,  'original_price' => null, 'brand' => 'RideGear', 'model' => 'RG-V1', 'year' => null, 'is_electric' => false, 'is_featured' => false, 'stock' => 25, 'description' => 'Veste textile avec protections CE niveau 2 aux épaules, coudes et dos.', 'specifications' => ['Protections' => 'CE Niveau 2', 'Matière' => 'Cordura 600D', 'Doublure' => 'Amovible']],
        ];

        foreach ($products as $p) {
            $specs = $p['specifications'];
            unset($p['specifications']);
            Product::create(array_merge($p, [
                'slug'           => Str::slug($p['name']) . '-' . Str::lower(Str::random(5)),
                'specifications' => $specs,
                'is_available'   => true,
                'images'         => null,
            ]));
        }

        // Services
        $services = [
            ['title' => 'Vente de Véhicules',    'description' => 'Large sélection de motos électriques, classiques et trottinettes des meilleures marques. Conseils personnalisés pour trouver le véhicule adapté à vos besoins.', 'icon' => 'ShoppingCart', 'order' => 1],
            ['title' => 'Réparation & Entretien', 'description' => 'Atelier équipé pour l\'entretien et la réparation de tous types de motos et trottinettes. Techniciens certifiés et pièces d\'origine garanties.', 'icon' => 'Wrench', 'order' => 2],
            ['title' => 'Accessoires & Équipements','description' => 'Casques, gants, vestes, bottes et tout l\'équipement nécessaire pour rouler en toute sécurité. Marques reconnues aux meilleurs prix.', 'icon' => 'Shield', 'order' => 3],
            ['title' => 'Service Après-Vente',    'description' => 'Suivi personnalisé après votre achat. Garantie constructeur, service de rappel d\'entretien et assistance technique disponible.', 'icon' => 'HeadphonesIcon', 'order' => 4],
            ['title' => 'Pièces Détachées',       'description' => 'Stock de pièces détachées originales et compatibles pour une large gamme de marques. Commande rapide si la pièce n\'est pas en stock.', 'icon' => 'Settings', 'order' => 5],
            ['title' => 'Livraison',              'description' => 'Service de livraison disponible dans toute la région. Votre véhicule livré directement chez vous en toute sécurité.', 'icon' => 'Truck', 'order' => 6],
        ];

        foreach ($services as $s) {
            Service::create(array_merge($s, ['is_active' => true]));
        }
    }
}
