<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReportController extends Controller
{
    public function overview(Request $request, ReportService $reports): JsonResponse
    {
        $from = $request->filled('from')
            ? Carbon::parse((string) $request->query('from'))->startOfDay()
            : now()->subDays(6)->startOfDay();

        $to = $request->filled('to')
            ? Carbon::parse((string) $request->query('to'))->endOfDay()
            : now()->endOfDay();

        abort_if($from->greaterThan($to), 422, 'The start date must come before the end date.');

        return ApiResponse::success($reports->overview($from, $to), 'Operational report loaded.');
    }

    public function trends(Request $request, ReportService $reports): JsonResponse
    {
        $days = min(max((int) $request->query('days', 14), 1), 90);

        return ApiResponse::success($reports->trends($days), 'Trend series loaded.');
    }
}
