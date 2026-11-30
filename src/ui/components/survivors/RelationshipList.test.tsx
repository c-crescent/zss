// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { fullName, newGame, type Human } from '@/sim';
import { RelationshipList } from './RelationshipList';

const group = newGame('UI-RELATIONS').humans;
const [a, b, c] = group as [Human, Human, Human];
const withRelations = (relationships: Record<string, number>): Human => ({
  ...a,
  info: { ...a.info, relationships },
});

describe('RelationshipList', () => {
  it('says so when there is nobody else', () => {
    render(<RelationshipList human={withRelations({})} group={group} />);
    expect(screen.getByText('No one else in the group yet.')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it.each([
    [0, 'Distant'],
    [20, 'Distant'],
    [21, 'Acquaintance'],
    [41, 'Friend'],
    [61, 'Close Friend'],
    [80, 'Close Friend'],
    [81, 'Partners'],
    [100, 'Partners'],
  ])('%i points reads as %s', (points, tier) => {
    render(<RelationshipList human={withRelations({ [b.id]: points })} group={group} />);
    expect(screen.getByRole('listitem')).toHaveTextContent(`${fullName(b)} (${tier})${points}`);
  });

  it('only lists people still in the group, in group order', () => {
    // c is listed before b in the relationships, and someone no longer in the group is ignored.
    const h = withRelations({ [c.id]: 10, gone: 50, [b.id]: 30 });
    render(<RelationshipList human={h} group={group} />);
    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(fullName(b));
    expect(rows[1]).toHaveTextContent(fullName(c));
  });

  it('shows nobody-else when the only relationships are with people who have left', () => {
    render(<RelationshipList human={withRelations({ gone: 50 })} group={group} />);
    expect(screen.getByText('No one else in the group yet.')).toBeInTheDocument();
  });
});
