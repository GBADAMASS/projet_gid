<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Restreint une route à certains profils : ->middleware('role:comptable,admin'). */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        abort_unless($user && in_array($user->role, $roles, true), 403, 'Votre profil ne donne pas accès à cette action.');
        abort_unless($user->active, 403, 'Ce compte est désactivé.');

        return $next($request);
    }
}
