export type BusinessCategory = 'manufacturer' | 'importer';
export type BusinessStep = 1 | 2;
export type DocumentGroup = 'cac' | 'conformity' | 'importAuthorisation';

export const MAX_DOCUMENT_BYTES = 12_000_000;

export const BUSINESS_CATEGORIES = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'importer', label: 'Importer' },
] as const;

// Provisional UI options. Replace with API categories once the contract is agreed.
export const INDUSTRIES = [
  'Beverages',
  'Food products',
  'Cosmetics and personal care',
  'Pharmaceuticals and health products',
  'Household and cleaning products',
  'Electronics and appliances',
  'Textiles and apparel',
  'Other',
] as const;

export const RELATIONSHIPS = [
  'Direct manufacturer relationship',
  'Authorised distributor',
  'Independent importer',
  'Other',
] as const;

export type BusinessValues = {
  businessName: string;
  tradingName: string;
  cacNumber: string;
  businessPhone: string;
  businessEmail: string;
  businessAddress: string;
  countryState: string;
  facilityAddress: string;
  industry: string;
  countryOfRegistration: string;
  importerContact: string;
  manufacturerRelationship: string;
  representative: string;
};

export type BusinessField = keyof BusinessValues | 'category';
export type BusinessErrors = Partial<Record<BusinessField, string>>;

export type SelectedDocument = {
  name: string;
  uri: string;
  size: number;
  mimeType?: string;
};

export type BusinessDocuments = Record<DocumentGroup, SelectedDocument[]>;

export function emptyBusinessValues(): BusinessValues {
  return {
    businessName: '',
    tradingName: '',
    cacNumber: '',
    businessPhone: '',
    businessEmail: '',
    businessAddress: '',
    countryState: '',
    facilityAddress: '',
    industry: '',
    countryOfRegistration: 'Nigeria',
    importerContact: '',
    manufacturerRelationship: '',
    representative: '',
  };
}

export function emptyBusinessDocuments(): BusinessDocuments {
  return { cac: [], conformity: [], importAuthorisation: [] };
}

/** Preserve only shared registration fields when the user changes category. */
export function changeCategoryValues(values: BusinessValues): BusinessValues {
  return {
    ...emptyBusinessValues(),
    businessName: values.businessName,
    cacNumber: values.cacNumber,
    businessAddress: values.businessAddress,
  };
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isPhone(value: string): boolean {
  const cleaned = value.replace(/[\s().-]/g, '');
  return /^\+?\d{7,15}$/.test(cleaned);
}

export function validateBusinessStep(
  category: BusinessCategory | null,
  step: BusinessStep,
  values: BusinessValues,
): BusinessErrors {
  const errors: BusinessErrors = {};
  const requireField = (key: keyof BusinessValues, message: string) => {
    if (!values[key].trim()) errors[key] = message;
  };

  if (!category) {
    return { category: 'Choose a business category.' };
  }

  if (step === 1) {
    requireField('businessName', 'Enter the registered business name.');
    requireField('cacNumber', 'Enter the CAC registration number.');

    if (category === 'manufacturer') {
      requireField('businessPhone', 'Enter the business phone number.');
      if (values.businessPhone.trim() && !isPhone(values.businessPhone)) {
        errors.businessPhone = 'Enter a valid phone number.';
      }
      if (
        values.businessEmail.trim() &&
        !isEmail(values.businessEmail.trim())
      ) {
        errors.businessEmail = 'Enter a valid business email address.';
      }
    } else {
      requireField('businessAddress', 'Enter the business address.');
      requireField(
        'countryOfRegistration',
        'Enter the country of registration.',
      );
    }
  }

  if (step === 2) {
    if (category === 'manufacturer') {
      requireField('businessAddress', 'Enter the business address.');
      requireField('industry', 'Choose an industry or product category.');
    } else {
      requireField('representative', 'Enter the authorised representative.');
    }
  }

  return errors;
}

/** Client-side preview validation only; the backend must inspect uploaded bytes. */
export function validateSelectedDocument(document: {
  name: string;
  size?: number | undefined;
  mimeType?: string | undefined;
}): string | null {
  const allowedNames = /\.(pdf|jpe?g|png)$/i;
  const allowedMimeTypes = ['application/pdf', 'image/jpeg', 'image/png'];
  const mime = document.mimeType?.toLowerCase();
  if (
    !allowedNames.test(document.name) ||
    (mime &&
      mime !== 'application/octet-stream' &&
      !allowedMimeTypes.includes(mime))
  ) {
    return 'Select a PDF, JPG or PNG file.';
  }
  if (
    typeof document.size !== 'number' ||
    !Number.isFinite(document.size) ||
    document.size <= 0
  ) {
    return 'The file size could not be verified. Select another file.';
  }
  if (document.size > MAX_DOCUMENT_BYTES) {
    return 'Each file must be 12 MB or smaller.';
  }
  return null;
}

type CommonBusinessSubmission = {
  businessName: string;
  cacNumber: string;
  businessAddress: string;
};

export type BusinessRegistrationSubmission =
  | (CommonBusinessSubmission & {
      category: 'manufacturer';
      tradingName: string;
      businessPhone: string;
      businessEmail: string;
      countryState: string;
      facilityAddress: string;
      industry: string;
      representative: string;
      documents: SelectedDocument[];
    })
  | (CommonBusinessSubmission & {
      category: 'importer';
      countryOfRegistration: string;
      importerContact: string;
      manufacturerRelationship: string;
      representative: string;
      conformityDocuments: SelectedDocument[];
      importAuthorisationDocuments: SelectedDocument[];
    });

/** Only fields belonging to the selected category leave this form. */
export function buildBusinessSubmission(
  category: BusinessCategory,
  values: BusinessValues,
  documents: BusinessDocuments,
): BusinessRegistrationSubmission {
  const common = {
    businessName: values.businessName.trim(),
    cacNumber: values.cacNumber.trim(),
    businessAddress: values.businessAddress.trim(),
  };

  if (category === 'manufacturer') {
    return {
      ...common,
      category,
      tradingName: values.tradingName.trim(),
      businessPhone: values.businessPhone.trim(),
      businessEmail: values.businessEmail.trim(),
      countryState: values.countryState.trim(),
      facilityAddress: values.facilityAddress.trim(),
      industry: values.industry.trim(),
      representative: values.representative.trim(),
      documents: documents.cac,
    };
  }

  return {
    ...common,
    category,
    countryOfRegistration: values.countryOfRegistration.trim(),
    importerContact: values.importerContact.trim(),
    manufacturerRelationship: values.manufacturerRelationship.trim(),
    representative: values.representative.trim(),
    conformityDocuments: documents.conformity,
    importAuthorisationDocuments: documents.importAuthorisation,
  };
}
