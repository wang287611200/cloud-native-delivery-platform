import { createInitialPortalState } from '../src/services/mockSeedData';

const seed = createInitialPortalState();

export default {
  'GET /api/v1/portal/snapshot': (_req: unknown, res: { json: (data: unknown) => void }) => {
    res.json({ success: true, data: seed });
  },
  'GET /api/v1/region-planes': (_req: unknown, res: { json: (data: unknown) => void }) => {
    res.json({ success: true, data: seed.regionPlanes });
  },
  'GET /api/v1/deliveries': (_req: unknown, res: { json: (data: unknown) => void }) => {
    res.json({ success: true, data: seed.deliveries });
  },
  'GET /api/v1/clusters': (_req: unknown, res: { json: (data: unknown) => void }) => {
    res.json({ success: true, data: seed.clusters });
  },
  'GET /api/v1/audit-logs': (_req: unknown, res: { json: (data: unknown) => void }) => {
    res.json({ success: true, data: seed.auditLogs });
  },
};
