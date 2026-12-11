<?php

namespace App\Services\Sms;

/** Envoi de SMS. Pilote choisi par SMS_DRIVER dans .env (voir config/services.php). */
interface SmsSender
{
    /** @throws SmsException si l'opérateur refuse l'envoi */
    public function send(string $phone, string $message): void;
}
