import test from 'node:test';
import assert from 'node:assert/strict';
import { executePriorityAwbAssignment, selectPriorityCourierPlan } from './priorityCourierModule';

test('does not fall back to auto-assign beyond configured priority couriers when all candidates fail', async () => {
  const calledWith: Array<number | string | undefined> = [];

  const result = await executePriorityAwbAssignment({
    order: { id: 'DF-101', orderNumber: 'DF-101', items: [{ name: 'T-Shirt', sku: 'TS-1' }] },
    shipmentId: 999111,
    candidates: [
      {
        courierId: 10,
        courierName: 'BlueDart Surface',
        rate: 55,
        tierId: 'bluedart_surface',
        tierName: 'BlueDart Surface / Ground',
        tierRank: 2,
        orderType: 'Standard',
        isSurface: true,
      },
      {
        courierId: 20,
        courierName: 'Delhivery Surface',
        rate: 48,
        tierId: 'delhivery_surface',
        tierName: 'Delhivery Surface Standard / Ground',
        tierRank: 3,
        orderType: 'Standard',
        isSurface: true,
      },
    ],
    assignAwbFn: async (courierId) => {
      calledWith.push(courierId);
      return { success: false, error: 'Courier not serviceable' };
    },
    logger: () => {},
  });

  assert.deepEqual(calledWith, [10, 20]);
  assert.equal(calledWith.includes(undefined), false);
  assert.equal(result.success, false);
  assert.equal(result.isAutoAssigned, false);
  assert.ok(result.auditTrail.some((m) => m.includes('There is no courier to book')));
});

test('returns "There is no courier to book." when no priority candidates are available', async () => {
  let called = false;
  const plan = selectPriorityCourierPlan(
    { id: 'DF-102', items: [{ name: 'Water Gun', sku: 'WG-01' }] },
    [{ courierId: 99, courierName: 'Shadowfax Air', rate: 60 }]
  );
  assert.equal(plan.candidates.length, 0);

  const result = await executePriorityAwbAssignment({
    order: { id: 'DF-102', orderNumber: 'DF-102', items: [{ name: 'Water Gun', sku: 'WG-01' }] },
    shipmentId: 999222,
    candidates: plan.candidates,
    skippedTiers: plan.skippedTiers,
    assignAwbFn: async () => {
      called = true;
      return { success: true, awbCode: 'AWB123' };
    },
    logger: () => {},
  });

  assert.equal(called, false);
  assert.equal(result.success, false);
  assert.equal(result.lastError, 'There is no courier to book.');
});
