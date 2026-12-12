<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BootstrapController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\FieldController;
use App\Http\Controllers\Api\OperationController;
use App\Http\Controllers\Api\ProspectionController;
use App\Http\Controllers\Api\RegistrationController;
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
    Route::get('/prospection', [ProspectionController::class, 'show']);

    Route::get('/clients/{id}', [ClientController::class, 'show']);
    Route::get('/operations/{id}', [OperationController::class, 'show']);

    // Agent de terrain
    Route::middleware('role:agent')->group(function () {
        Route::post('/clients', [ClientController::class, 'store']);
        Route::post('/clients/{id}/purchases', [ClientController::class, 'storePurchase']);
        Route::post('/operations', [OperationController::class, 'store']);
        Route::post('/operations/sync', [OperationController::class, 'sync']);
        Route::post('/visits', [FieldController::class, 'saveVisits']);
        // Module K — saisies terrain du commercial
        Route::post('/prospection/prospects', [ProspectionController::class, 'storeProspect']);
        Route::post('/prospection/workdays', [ProspectionController::class, 'workDay']);
        Route::post('/prospection/checkins', [ProspectionController::class, 'checkIn']);
    });

    // Comptabilité
    Route::middleware('role:comptable')->group(function () {
        Route::post('/operations/{id}/validate', [OperationController::class, 'validateOperation']);
        Route::post('/operations/{id}/reject', [OperationController::class, 'reject']);
    });

    // Client
    Route::post('/notifications/read', [FieldController::class, 'readNotifications'])->middleware('role:client');

    // Supervision terrain & pipeline (module K)
    Route::middleware('role:superviseur,direction,admin')->group(function () {
        Route::post('/prospection/prospects/{prospect}/reassign', [ProspectionController::class, 'reassign']);
        Route::patch('/prospection/prospects/{prospect}/stage', [ProspectionController::class, 'updateStage']);
    });
    Route::middleware('role:superviseur')->group(function () {
        Route::post('/prospection/zones', [ProspectionController::class, 'storeZone']);
        Route::patch('/prospection/zones/{zone}', [ProspectionController::class, 'updateZone']);
        Route::post('/prospection/targets', [ProspectionController::class, 'storeTarget']);
    });

    // Administration centrale
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/users', [AdminController::class, 'staff']);
        Route::post('/users', [AdminController::class, 'storeUser']);
        Route::patch('/users/{user}', [AdminController::class, 'updateUser']);
        Route::post('/products', [AdminController::class, 'storeProduct']);
        Route::put('/products/{product}', [AdminController::class, 'updateProduct']);
    });
});
