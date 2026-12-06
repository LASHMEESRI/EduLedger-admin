import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth.ts';
import { getDashboardSummary } from '../services/dashboardService.ts';

export async function fetchDashboard(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const data = await getDashboardSummary();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err instanceof Error ? err.message : 'Failed to load dashboard metrics.',
    });
  }
}
