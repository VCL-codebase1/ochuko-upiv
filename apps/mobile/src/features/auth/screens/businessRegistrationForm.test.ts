import {
  MAX_DOCUMENT_BYTES,
  buildBusinessSubmission,
  changeCategoryValues,
  emptyBusinessDocuments,
  emptyBusinessValues,
  validateBusinessStep,
  validateSelectedDocument,
} from './businessRegistrationForm';

describe('business registration form', () => {
  it('requires an explicit category', () => {
    expect(validateBusinessStep(null, 1, emptyBusinessValues())).toHaveProperty(
      'category',
    );
  });

  it('validates manufacturer first-step details without requiring a trading name', () => {
    const values = {
      ...emptyBusinessValues(),
      businessName: 'Test Manufacturer',
      cacNumber: 'RC123456',
      businessPhone: '+234 801 234 5678',
    };
    expect(validateBusinessStep('manufacturer', 1, values)).toEqual({});
    expect(
      validateBusinessStep('manufacturer', 1, {
        ...values,
        businessEmail: 'invalid',
      }),
    ).toHaveProperty('businessEmail');
  });

  it('requires business address and industry in the manufacturer second step', () => {
    expect(
      validateBusinessStep('manufacturer', 2, emptyBusinessValues()),
    ).toEqual({
      businessAddress: 'Enter the business address.',
      industry: 'Choose an industry or product category.',
    });
  });

  it('validates the importer first step independently of manufacturer details', () => {
    const values = {
      ...emptyBusinessValues(),
      businessName: 'Test Importer',
      cacNumber: 'RC123456',
      businessAddress: 'Lagos',
    };
    expect(validateBusinessStep('importer', 1, values)).toEqual({});
    expect(validateBusinessStep('importer', 2, values)).toHaveProperty(
      'representative',
    );
    expect(
      validateBusinessStep('importer', 2, {
        ...values,
        representative: 'Test Representative',
      }),
    ).toEqual({});
  });

  it('clears category-only fields while keeping shared data', () => {
    expect(
      changeCategoryValues({
        ...emptyBusinessValues(),
        businessName: 'Shared',
        cacNumber: 'RC123',
        businessAddress: 'Lagos',
        industry: 'Beverages',
        representative: 'Previous representative',
      }),
    ).toEqual({
      ...emptyBusinessValues(),
      businessName: 'Shared',
      cacNumber: 'RC123',
      businessAddress: 'Lagos',
    });
  });

  it('does not pass manufacturer fields in an importer submission', () => {
    const payload = buildBusinessSubmission(
      'importer',
      {
        ...emptyBusinessValues(),
        industry: 'Beverages',
        businessName: ' Test ',
      },
      emptyBusinessDocuments(),
    );
    expect(payload.businessName).toBe('Test');
    expect(payload).not.toHaveProperty('industry');
    expect(payload).not.toHaveProperty('businessPhone');
    expect(payload).not.toHaveProperty('documents');
  });

  it('validates the file size boundary and permitted metadata', () => {
    expect(
      validateSelectedDocument({
        name: 'test.pdf',
        size: MAX_DOCUMENT_BYTES,
        mimeType: 'application/pdf',
      }),
    ).toBeNull();
    expect(
      validateSelectedDocument({
        name: 'test.pdf',
        size: MAX_DOCUMENT_BYTES + 1,
      }),
    ).not.toBeNull();
    expect(validateSelectedDocument({ name: 'test.pdf' })).not.toBeNull();
    expect(
      validateSelectedDocument({ name: 'test.exe', size: 20 }),
    ).not.toBeNull();
    expect(
      validateSelectedDocument({
        name: 'test.jpg',
        size: 100,
        mimeType: 'image/jpeg',
      }),
    ).toBeNull();
    expect(
      validateSelectedDocument({
        name: 'test.pdf',
        size: 20,
        mimeType: 'text/html',
      }),
    ).not.toBeNull();
  });
});
