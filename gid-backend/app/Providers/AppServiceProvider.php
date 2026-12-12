<?php

namespace App\Providers;

use App\Services\Sms\HttpSmsSender;
use App\Services\Sms\LogSmsSender;
use App\Services\Sms\SmsSender;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use LogicException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->singleton(SmsSender::class, fn () => match (config('services.sms.driver')) {
            'http' => new HttpSmsSender((string) config('services.sms.http_url'), config('services.sms.http_token'), (string) config('services.sms.from')),
            'log' => new LogSmsSender(),
            default => throw new LogicException('SMS_DRIVER doit être configuré sur « http » ou « log ».'),
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (config('services.sms.driver') === 'log' && ! $this->app->environment(['local', 'testing'])) {
            throw new LogicException('SMS_DRIVER=log est autorisé uniquement en environnement local ou de test.');
        }

        // Anti-force brute sur la connexion : 10 essais par minute pour un même numéro depuis une même adresse.
        // Envoi / vérification de codes SMS : limite par adresse (en plus des délais par numéro dans OtpService).
        RateLimiter::for('otp', fn (Request $request) => Limit::perMinute(10)->by($request->ip()));
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(10)->by(preg_replace('/\D/', '', (string) $request->input('phone')).'|'.$request->ip()));
    }
}
