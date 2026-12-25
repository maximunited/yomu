import { BENEFIT_FIELD_TYPES, findInvalidFields } from '@/lib/field-types';

describe('findInvalidFields', () => {
  const check = (values: Record<string, unknown>) =>
    findInvalidFields(values, BENEFIT_FIELD_TYPES);

  it('accepts correct types, missing values and null', () => {
    expect(
      check({ title: 'Cake', isFree: false, validityDuration: 7, url: null })
    ).toEqual([]);
    expect(check({})).toEqual([]);
  });

  it.each([
    ['validityDuration', '7'],
    ['validityDuration', 1.5],
    ['isFree', 'yes'],
    ['isActive', 'off'],
    ['verified', 1],
    ['title', 42],
    ['brandId', { id: 'b1' }],
  ])('reports %s = %j', (field, value) => {
    expect(check({ [field]: value })).toEqual([field]);
  });

  it('ignores fields that are not written', () => {
    expect(check({ somethingElse: 1 })).toEqual([]);
  });
});
