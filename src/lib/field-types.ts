type FieldType = 'string' | 'boolean' | 'integer';

/** Writable Benefit and CustomBenefit columns that take request values as is. */
export const BENEFIT_FIELD_TYPES = {
  brandId: 'string',
  title: 'string',
  description: 'string',
  termsAndConditions: 'string',
  termsUrl: 'string',
  redemptionMethod: 'string',
  promoCode: 'string',
  url: 'string',
  validityType: 'string',
  validityDuration: 'integer',
  isFree: 'boolean',
  isActive: 'boolean',
  verified: 'boolean',
} as const satisfies Record<string, FieldType>;

export const CUSTOM_MEMBERSHIP_FIELD_TYPES = {
  name: 'string',
  description: 'string',
  category: 'string',
  icon: 'string',
  type: 'string',
  cost: 'string',
  isActive: 'boolean',
} as const satisfies Record<string, FieldType>;

/**
 * Names of the fields whose value has the wrong type. Prisma 8 does not check
 * types at run time and PostgreSQL converts what it can ("yes" becomes true),
 * so routes must check before writing. Missing and null values are left to the
 * column constraints.
 */
export function findInvalidFields(
  values: Record<string, unknown>,
  types: Record<string, FieldType>
): string[] {
  return Object.entries(types)
    .filter(([field, type]) => {
      const value = values[field];
      if (value === undefined || value === null) return false;
      return type === 'integer'
        ? !Number.isInteger(value)
        : typeof value !== type;
    })
    .map(([field]) => field);
}
