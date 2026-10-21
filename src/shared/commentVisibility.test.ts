import { hasResponderRole, visibleComments } from './commentVisibility';

const comment = (id: string, isInternal = false) => ({ id, isInternal, body: id });

describe('hasResponderRole', () => {
  it.each([['Responder'], ['TeamLead'], ['Admin']])('is true for %s', (role) => {
    expect(hasResponderRole([role])).toBe(true);
  });

  it('is false for a Reporter, no roles or an unknown user', () => {
    expect(hasResponderRole(['Reporter'])).toBe(false);
    expect(hasResponderRole([])).toBe(false);
    expect(hasResponderRole(undefined)).toBe(false);
  });
});

describe('visibleComments', () => {
  it('drops internal comments for non-responders', () => {
    const result = visibleComments([comment('a'), comment('b', true)], false);
    expect(result.map((c) => c.id)).toEqual(['a']);
  });

  it('hides a comment without isInternal from non-responders (fail closed)', () => {
    const result = visibleComments([{ id: 'a' }, comment('b')], false);
    expect(result.map((c) => c.id)).toEqual(['b']);
  });

  it('keeps internal comments for responders', () => {
    const result = visibleComments([comment('a'), comment('b', true)], true);
    expect(result.map((c) => c.id)).toEqual(['a', 'b']);
  });

  it('collapses duplicates by id, keeping the first', () => {
    const result = visibleComments([comment('a'), comment('b'), comment('a')], true);
    expect(result.map((c) => c.id)).toEqual(['a', 'b']);
  });
});
