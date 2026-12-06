<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\WorkspaceController;

Route::inertia('/', 'welcome')->name('home');

Route::get('/sites/{slug}', [WorkspaceController::class, 'public'])->name('site.public');
Route::get('/media/{file}', [WorkspaceController::class, 'media'])->name('site.media');
Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', [WorkspaceController::class, 'index'])->name('dashboard');
    Route::get('/preview/{website}', [WorkspaceController::class, 'preview']);
    Route::prefix('api')->middleware('throttle:120,1')->group(function () {
        Route::get('/workspace', [WorkspaceController::class, 'data']);
        Route::delete('/businesses/{business}', [WorkspaceController::class, 'destroy']);
        Route::delete('/websites/{website}/draft', [WorkspaceController::class, 'clearDraft']);
        Route::post('/businesses', [WorkspaceController::class, 'store']);
        Route::post('/businesses/{business}/sources', [WorkspaceController::class, 'source']);
        Route::post('/businesses/{business}/research', [WorkspaceController::class, 'research'])->middleware('throttle:10,1');
        Route::post('/businesses/{business}/sources/{source}', [WorkspaceController::class, 'sourceAction']);
        Route::post('/businesses/{business}/facts', [WorkspaceController::class, 'fact']);
        Route::patch('/businesses/{business}/facts/{fact}', [WorkspaceController::class, 'confirm']);
        Route::post('/websites/{website}/generate', [WorkspaceController::class, 'generate'])->middleware('throttle:10,1');
        Route::post('/websites/{website}/sections/{section}/regenerate', [WorkspaceController::class, 'generate'])->middleware('throttle:10,1');
        Route::put('/websites/{website}/sections/{section}', [WorkspaceController::class, 'section']);
        Route::put('/websites/{website}/design', [WorkspaceController::class, 'design']);
        Route::put('/websites/{website}/draft', [WorkspaceController::class, 'draft']);
        Route::post('/websites/{website}/publish', [WorkspaceController::class, 'publish']);
        Route::post('/websites/{website}/unpublish', [WorkspaceController::class, 'unpublish']);
    });
});

require __DIR__.'/settings.php';
