<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'role',
        'is_active',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => UserRole::class,
            'is_active' => 'boolean',
        ];
    }

    /**
     * Incidents this citizen reported.
     */
    public function incidents(): HasMany
    {
        return $this->hasMany(Incident::class, 'citizen_id');
    }

    public function responderProfile(): HasOne
    {
        return $this->hasOne(ResponderProfile::class);
    }

    /**
     * Dispatch assignments where this user is the responder.
     */
    public function assignments(): HasMany
    {
        return $this->hasMany(DispatchAssignment::class, 'responder_id');
    }

    public function appNotifications(): HasMany
    {
        return $this->hasMany(UserNotification::class);
    }

    public function isOperations(): bool
    {
        return $this->role->isOperations();
    }

    public function isCitizen(): bool
    {
        return $this->role === UserRole::Citizen;
    }

    public function isResponder(): bool
    {
        return $this->role === UserRole::Responder;
    }

    public function canDispatch(): bool
    {
        return $this->is_active && $this->isOperations();
    }

    public function scopeOperations(Builder $query): Builder
    {
        return $query->whereIn('role', [UserRole::Admin->value, UserRole::Dispatcher->value]);
    }

    public function scopeResponders(Builder $query): Builder
    {
        return $query->where('role', UserRole::Responder->value);
    }
}
