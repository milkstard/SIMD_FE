import {
  closeReasonsFor,
  createTransitionSchema,
  toTransitionRequest,
  TRANSITION_DEFAULTS,
  type TransitionInput,
} from './transition.schema';

const values = (patch: Partial<TransitionInput>): TransitionInput => ({ ...TRANSITION_DEFAULTS, ...patch });
const issuePaths = (schema: ReturnType<typeof createTransitionSchema>, input: TransitionInput) => {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('transition schema', () => {
  it('requires a note for Resolved and Reopened only', () => {
    expect(issuePaths(createTransitionSchema('Resolved', 'InProgress'), values({ note: '  ' }))).toEqual(['note']);
    expect(issuePaths(createTransitionSchema('Reopened', 'Resolved'), values({}))).toEqual(['note']);
    expect(issuePaths(createTransitionSchema('InProgress', 'Triaged'), values({}))).toEqual([]);
  });

  it('requires a close reason, and a target for Duplicate', () => {
    const schema = createTransitionSchema('Closed', 'Resolved');
    expect(issuePaths(schema, values({}))).toEqual(['closeReason']);
    expect(issuePaths(schema, values({ closeReason: 'Duplicate' }))).toEqual(['duplicateOfId']);
    expect(issuePaths(schema, values({ closeReason: 'Duplicate', duplicateOfId: 'abc' }))).toEqual([]);
    expect(issuePaths(schema, values({ closeReason: 'Fixed' }))).toEqual([]);
  });

  it('offers only Duplicate and Invalid when closing from New', () => {
    expect(closeReasonsFor('New')).toEqual(['Duplicate', 'Invalid']);
    expect(closeReasonsFor('Resolved')).toHaveLength(4);
    expect(issuePaths(createTransitionSchema('Closed', 'New'), values({ closeReason: 'Fixed' }))).toEqual([
      'closeReason',
    ]);
  });

  it('sends only the fields the target uses', () => {
    expect(toTransitionRequest('Triaged', values({ note: ' ok ', closeReason: 'Fixed' }))).toEqual({
      to: 'Triaged',
      note: 'ok',
    });
    expect(toTransitionRequest('Closed', values({ closeReason: 'Invalid', duplicateOfId: 'x' }))).toEqual({
      to: 'Closed',
      closeReason: 'Invalid',
    });
    expect(toTransitionRequest('Closed', values({ closeReason: 'Duplicate', duplicateOfId: 'x' }))).toEqual({
      to: 'Closed',
      closeReason: 'Duplicate',
      duplicateOfId: 'x',
    });
  });
});
