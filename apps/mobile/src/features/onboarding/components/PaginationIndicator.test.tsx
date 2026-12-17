import { render, screen } from '@testing-library/react-native';

import { PaginationIndicator } from './PaginationIndicator';

describe('PaginationIndicator', () => {
  it('renders the requested number of indicators', () => {
    render(<PaginationIndicator count={3} activeIndex={0} />);

    expect(screen.getAllByTestId(/^pagination-dot-/)).toHaveLength(3);

    expect(screen.getByLabelText('Page 1 of 3')).toBeTruthy();
  });

  it('updates the active indicator', () => {
    const { rerender } = render(
      <PaginationIndicator count={3} activeIndex={0} />,
    );

    rerender(<PaginationIndicator count={3} activeIndex={1} />);

    expect(screen.getByLabelText('Page 2 of 3')).toBeTruthy();

    expect(screen.getByTestId('pagination-dot-1')).toHaveStyle({ width: 24 });

    expect(screen.getByTestId('pagination-dot-0')).toHaveStyle({ width: 8 });
  });
});
