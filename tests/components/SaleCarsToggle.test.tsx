import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SaleCarsToggle } from '../../src/components/holds/SaleCarsToggle';

vi.mock('../../src/lib/haptics', () => ({ hapticLight: vi.fn() }));

describe('SaleCarsToggle', () => {
  it('renders nothing when count is 0', () => {
    const { container } = render(
      <SaleCarsToggle count={0} showSaleCars={false} onlySaleCars={false} onToggleShow={vi.fn()} onToggleOnly={vi.fn()} />,
    );
    expect(container.innerHTML).toBe('');
  });

  it('shows count + hidden hint unticked, and reveals the Sale only pill when ticked', () => {
    const onToggleShow = vi.fn();
    const onToggleOnly = vi.fn();
    const { rerender } = render(
      <SaleCarsToggle count={131} showSaleCars={false} onlySaleCars={false} onToggleShow={onToggleShow} onToggleOnly={onToggleOnly} />,
    );
    expect(screen.getByText(/131/)).toBeInTheDocument();
    expect(screen.getByText(/hidden · still searchable/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sale only/i })).toBeNull();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggleShow).toHaveBeenCalledWith(true);

    rerender(
      <SaleCarsToggle count={131} showSaleCars={true} onlySaleCars={false} onToggleShow={onToggleShow} onToggleOnly={onToggleOnly} />,
    );
    const onlyBtn = screen.getByRole('button', { name: /Sale only/i });
    fireEvent.click(onlyBtn);
    expect(onToggleOnly).toHaveBeenCalledTimes(1);
  });
});
