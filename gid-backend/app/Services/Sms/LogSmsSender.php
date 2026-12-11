<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Log;

/** Développement : le SMS est écrit dans storage/logs/laravel.log au lieu d'être envoyé. */
class LogSmsSender implements SmsSender
{
    public function send(string $phone, string $message): void
    {
        Log::info("[SMS] → {$phone} : {$message}");
    }
}
