<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BootstrapController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\ClientScoreController;
use App\Http\Controllers\Api\CollectionController;
use App\Http\Controllers\Api\CommissionController;
use App\Http\Controllers\Api\CommissionRateController;
use App\Http\Controllers\Api\FieldController;
use App\Http\Controllers\Api\InstallmentController;
use App\Http\Controllers\Api\OperationController;
use App\Http\Controllers\Api\PaymentPlanController;
use App\Http\Controllers\Api\ProspectController;
use App\Http\Controllers\Api\RegistrationController;
use App\Http\Controllers\Api\StockController;
use App\Http\Controllers\Api\TourneeController;
use App\Http\Controllers\Api\TracabiliteController;
use Illuminate\Support\Facades\Route;

/*
| API GID — préfixe /api. Authentification par jeton Sanctum (en-tête Authorization: Bearer …).
| Le périmètre de données (pays, agent, client) est appliqué dans App\Support\Visibility.
*/

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
Route::get('/catalog', [BootstrapController::class, 'catalog']);

// Inscription client et mot de passe oublié, par code SMS (voir RegistrationController).
Route::middleware('throttle:otp')->group(function () {
    Route::post('/auth/register/otp', [RegistrationController::class, 'sendRegisterCode']);
    Route::post('/auth/register/verify', [RegistrationController::class, 'verifyRegisterCode']);
    Route::post('/auth/register/link', [RegistrationController::class, 'linkDossier']);
    Route::post('/auth/register/complete', [RegistrationController::class, 'completeRegistration']);
    Route::post('/auth/password/otp', [RegistrationController::class, 'sendResetCode']);
    Route::post('/auth/password/verify', [RegistrationController::class, 'verifyResetCode']);
    Route::post('/auth/password/reset', [RegistrationController::class, 'resetPassword']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/logout', [AuthController::class, 'logout']);

    // Toutes les données visibles par l'utilisateur, en un appel.
    Route::get('/bootstrap', [BootstrapController::class, 'show']);

    Route::get('/clients/{id}', [ClientController::class, 'show']);
    Route::get('/clients/{clientId}/score', [ClientScoreController::class, 'show'])->middleware('role:comptable,superviseur,direction,admin');
    Route::get('/operations/{id}', [OperationController::class, 'show']);

    // Module L — paiement échelonné, recouvrement et commissions
    Route::middleware('role:admin,direction,comptable')->group(function () {
        Route::get('/payment-plans', [PaymentPlanController::class, 'index']);
    });
    Route::middleware('role:admin')->group(function () {
        Route::post('/payment-plans', [PaymentPlanController::class, 'store']);
        Route::patch('/payment-plans/{id}', [PaymentPlanController::class, 'update']);
    });
    Route::middleware('role:comptable,superviseur,direction,admin')->group(function () {
        Route::get('/installment-aging', [InstallmentController::class, 'aging']);
        Route::get('/installment-contracts', [InstallmentController::class, 'index']);
        Route::get('/installment-contracts/{id}', [InstallmentController::class, 'show']);
        Route::get('/collection-cases', [CollectionController::class, 'index']);
        Route::get('/collection-cases/{id}', [CollectionController::class, 'show']);
        Route::get('/commissions', [CommissionController::class, 'index']);
    });
    Route::middleware('role:admin,comptable')->group(function () {
        Route::post('/installment-contracts', [InstallmentController::class, 'store']);
    });
    Route::middleware('role:comptable')->group(function () {
        Route::post('/installment-contracts/{id}/payments', [InstallmentController::class, 'recordPayment']);
        Route::post('/collection-cases', [CollectionController::class, 'store']);
        Route::post('/collection-cases/{id}/transition', [CollectionController::class, 'transition']);
        Route::post('/commissions/{id}/pay', [CommissionController::class, 'pay']);
        Route::post('/clients/{clientId}/score/recalculate', [ClientScoreController::class, 'recalculate']);
    });
    Route::middleware('role:comptable,direction,admin')->group(function () {
        Route::post('/installment-contracts/{id}/reschedule', [InstallmentController::class, 'reschedule']);
        Route::post('/commissions/{id}/validate', [CommissionController::class, 'validateCommission']);
    });
    Route::middleware('role:admin,direction')->group(function () {
        Route::get('/commission-rates', [CommissionRateController::class, 'index']);
        Route::put('/commission-rates/{countryCode}', [CommissionRateController::class, 'update']);
        Route::post('/commissions/calculate', [CommissionController::class, 'calculate']);
    });

    // Agent de terrain
    Route::middleware('role:agent')->group(function () {
        Route::post('/clients', [ClientController::class, 'store']);
        Route::post('/clients/{id}/purchases', [ClientController::class, 'storePurchase']);
        Route::post('/operations', [OperationController::class, 'store']);
        Route::post('/operations/sync', [OperationController::class, 'sync']);
        Route::post('/visits', [FieldController::class, 'saveVisits']);
    });

    // Comptabilité
    Route::middleware('role:comptable')->group(function () {
        Route::post('/operations/{id}/validate', [OperationController::class, 'validateOperation']);
        Route::post('/operations/{id}/reject', [OperationController::class, 'reject']);
    });

    // Client
    Route::post('/notifications/read', [FieldController::class, 'readNotifications'])->middleware('role:client');

    // Administration centrale
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/users', [AdminController::class, 'staff']);
        Route::post('/users', [AdminController::class, 'storeUser']);
        Route::patch('/users/{user}', [AdminController::class, 'updateUser']);
        Route::post('/products', [AdminController::class, 'storeProduct']);
        Route::put('/products/{product}', [AdminController::class, 'updateProduct']);
    });

    // Module M — Stock (assistant 5) : magasinier, comptable, direction, admin
    Route::middleware('role:magasinier,comptable,direction,admin')->prefix('stock')->group(function () {
        Route::get('/dashboard', [StockController::class, 'dashboard']);
        Route::get('/items', [StockController::class, 'items']);
        Route::get('/items/{id}', [StockController::class, 'itemDetail']);
        Route::get('/warehouses', [StockController::class, 'warehouses']);
        Route::get('/movements', [StockController::class, 'movements']);
        Route::get('/transfers', [StockController::class, 'transfers']);
        Route::post('/transfers', [StockController::class, 'createTransfer']);
        Route::get('/purchase-orders', [StockController::class, 'purchaseOrders']);
        Route::get('/inventories', [StockController::class, 'inventories']);
        Route::post('/inventories', [StockController::class, 'createInventory']);
    });

    // Commercial de terrain (module prospection, écrans 50 à 56)
    Route::middleware('role:commercial')->prefix('prospection')->group(function () {
        Route::get('/prospects', [ProspectController::class, 'index']);
        Route::get('/prospects/check', [ProspectController::class, 'checkPhone'])->middleware('throttle:30,1');
        Route::post('/prospects', [ProspectController::class, 'store'])->middleware('throttle:10,1');
        Route::get('/prospects/{id}', [ProspectController::class, 'show']);
        Route::post('/prospects/{id}/events', [ProspectController::class, 'storeEvent']);
        Route::post('/prospects/{id}/lost', [ProspectController::class, 'markLost']);
        Route::get('/tournee', [TourneeController::class, 'current']);
        Route::post('/tournee/start', [TourneeController::class, 'start']);
        Route::post('/tournee/end', [TourneeController::class, 'end']);
        Route::delete('/tournee', [TourneeController::class, 'cancel']);
        // Traçabilité (K3) : trace GPS pendant la tournée et historique personnel
        Route::post('/positions', [TracabiliteController::class, 'storePositions'])->middleware('throttle:60,1');
        Route::get('/historique', [TracabiliteController::class, 'myHistory']);
    });

    // Traçabilité des commerciaux (K3) : superviseur, direction, administration (périmètre pays)
    Route::middleware('role:superviseur,direction,admin')->prefix('supervision/commerciaux')->group(function () {
        Route::get('/', [TracabiliteController::class, 'index']);
        Route::get('/{id}/historique', [TracabiliteController::class, 'history']);
        Route::get('/{id}/trace', [TracabiliteController::class, 'dayTrace']);
    });
});
