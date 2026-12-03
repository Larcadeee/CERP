<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function summary(ReportService $reports): JsonResponse
    {
        return ApiResponse::success($reports->summary(), 'Dashboard summary loaded.');
    }
}
