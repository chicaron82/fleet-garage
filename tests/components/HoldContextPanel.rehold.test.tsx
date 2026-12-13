import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HoldContextPanel } from '../../src/components/holds/HoldContextPanel';
import type { Hold, User, Vehicle } from '../../src/types';

vi.mock('../../src/hooks/useUserResolver', () => ({
  useUserResolver: () => ({
    getName: (_id: string, fallback?: string) => fallback ?? 'Aaron',
    getRole: () => 'VSA',
    getEmpId: (_id: string, fallback?: string) => fallback ?? '101',
  }),
}));

vi.mock('../../src/lib/haptics', () => ({
  hapticLight: vi.fn(),
}));

const USER: User = {
  id: 'u-1', employeeId: '101', name: 'Aaron', role: 'VSA', branchId: 'YWG',
};

const VEHICLE: Vehicle = {
  id: 'v-1', unitNumber: '5429006', licensePlate: 'TST433',
  make: 'Toyota', model: 'Prius', year: 2026, color: 'Grey',
  status: 'OUT_ON_EXCEPTION', branchId: 'YWG',
  isTesla: false, hasMobileCable: null, hasJ1772Adapter: null,
};

const HAIL_EXCEPTION: Hold = {
  id: 'h-hail',
  vehicleId: 'v-1',
  status: 'RELEASED',
  holdType: 'hail',
  holdTypes: ['hail'],
  resolvedTypes: [],
  damageDescription: 'Hail — hood, roof, liftgate',
  flaggedById: 'u-1',
  flaggedByName: 'Aaron',
  flaggedByEmployeeId: '101',
  flaggedAt: '2026-06-22T15:00:00.000Z',
  notes: '',
  photos: ['https://example.com/hail.jpg'],
  branchId: 'YWG',
  release: {
    id: 'rel-hail',
    holdId: 'h-hail',
    approvedById: 'u-mgr',
    approvedAt: '2026-06-23T12:00:00.000Z',
    releaseType: 'EXCEPTION',
    releaseMethod: 'verbal_override',
    reason: 'Verbal override',
    actualReturn: undefined,
    notes: '',
  },
};

const BUMPER_REPAIRED: Hold = {
  id: 'h-bumper',
  vehicleId: 'v-1',
  status: 'REPAIRED',
  holdType: 'damage',
  holdTypes: ['damage'],
  resolvedTypes: ['damage'],
  damageDescription: 'Bumper, structural',
  flaggedById: 'u-1',
  flaggedByName: 'Aaron',
  flaggedByEmployeeId: '101',
  flaggedAt: '2026-10-02T15:00:00.000Z',
  notes: '',
  photos: ['https://example.com/bumper.jpg'],
  branchId: 'YWG',
};

describe('HoldContextPanel — open-exception re-hold source', () => {
  it('⭐ defaults to the open hail exception over a newer repaired bumper and names it before submit', async () => {
    const onReHold = vi.fn(async () => {});
    render(
      <HoldContextPanel
        vehicle={VEHICLE}
        holds={[BUMPER_REPAIRED, HAIL_EXCEPTION]}
        user={USER}
        autoExpand
        reHoldContext="exception"
        onReHold={onReHold}
      />,
    );

    // Clearly states which hold it is re-holding before submit.
    expect(screen.getByText(/Re-hold: Hail — hood, roof, liftgate · Jun 22/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Prior damage\/issue — re-hold/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Re-hold/i }));

    await waitFor(() => {
      expect(onReHold).toHaveBeenCalledWith(
        'v-1',
        'Hail — hood, roof, liftgate',
        '',
        ['https://example.com/hail.jpg'],
        'h-hail',
        ['hail'],
      );
    });
  });

  it('⭐ with two open exceptions, makes the operator pick one instead of guessing silently', async () => {
    const secondException: Hold = {
      ...HAIL_EXCEPTION,
      id: 'h-windshield',
      holdType: 'damage',
      holdTypes: ['damage'],
      damageDescription: 'Windshield crack',
      flaggedAt: '2026-08-14T15:00:00.000Z',
      photos: ['https://example.com/glass.jpg'],
      release: { ...HAIL_EXCEPTION.release!, id: 'rel-glass', holdId: 'h-windshield' },
    };
    const onReHold = vi.fn(async () => {});
    render(
      <HoldContextPanel
        vehicle={VEHICLE}
        holds={[secondException, HAIL_EXCEPTION]}
        user={USER}
        autoExpand
        reHoldContext="exception"
        onReHold={onReHold}
      />,
    );

    // No silent default: re-hold action buttons are disabled until a hold is chosen.
    const priorBtn = screen.getByRole('button', { name: /Prior damage\/issue — re-hold/i });
    expect(priorBtn).toBeDisabled();

    // Pick the older hail exception explicitly.
    fireEvent.click(screen.getByRole('button', { name: /Hail — hood, roof, liftgate/i }));
    expect(priorBtn).not.toBeDisabled();
    expect(screen.getByText(/Re-hold: Hail — hood, roof, liftgate · Jun 22/i)).toBeInTheDocument();

    fireEvent.click(priorBtn);
    fireEvent.click(screen.getByRole('button', { name: /Confirm Re-hold/i }));

    await waitFor(() => {
      expect(onReHold).toHaveBeenCalledWith(
        'v-1',
        'Hail — hood, roof, liftgate',
        '',
        ['https://example.com/hail.jpg'],
        'h-hail',
        ['hail'],
      );
    });
  });

  it('with only one earlier hold, keeps the one-tap flow unchanged', async () => {
    const onReHold = vi.fn(async () => {});
    render(
      <HoldContextPanel
        vehicle={VEHICLE}
        holds={[HAIL_EXCEPTION]}
        user={USER}
        autoExpand
        reHoldContext="exception"
        onReHold={onReHold}
      />,
    );

    const priorBtn = screen.getByRole('button', { name: /Prior damage\/issue — re-hold/i });
    expect(priorBtn).not.toBeDisabled();
    fireEvent.click(priorBtn);
    fireEvent.click(screen.getByRole('button', { name: /Confirm Re-hold/i }));

    await waitFor(() => {
      expect(onReHold).toHaveBeenCalledWith(
        'v-1',
        'Hail — hood, roof, liftgate',
        '',
        ['https://example.com/hail.jpg'],
        'h-hail',
        ['hail'],
      );
    });
  });
});
