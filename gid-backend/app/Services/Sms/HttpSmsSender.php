<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Throwable;

/**
 * Passerelle SMS HTTP générique (agrégateur local, Orange SMS API, Twilio via proxy…).
 * Envoie un POST JSON { from, to, text } avec un jeton Bearer ; adapter `payload()` au format du fournisseur retenu.
 */
class HttpSmsSender implements SmsSender
{
    public function __construct(
        private readonly string $url,
        private readonly ?string $token,
        private readonly string $from,
    ) {}

    public function send(string $phone, string $message): void
    {
        try {
            $res = Http::timeout(10)->retry(2, 500, throw: false)
                ->withToken((string) $this->token)
                ->acceptJson()
                ->post($this->url, $this->payload($phone, $message));
        } catch (Throwable $e) {
            throw new SmsException('Passerelle SMS injoignable : '.$e->getMessage(), previous: $e);
        }

        if ($res->failed()) {
            throw new SmsException("Passerelle SMS : HTTP {$res->status()}");
        }
    }

    protected function payload(string $phone, string $message): array
    {
        return ['from' => $this->from, 'to' => $phone, 'text' => $message];
    }
}
