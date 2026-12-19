import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Alert, BackHandler } from 'react-native';

import * as DocumentPicker from 'expo-document-picker';

import { BusinessRegistrationScreen } from './BusinessRegistrationScreen';

import type {
    BusinessCategory,
    BusinessValues,
    DocumentGroup,
} from './businessRegistrationForm';

jest.mock('expo-image', () => ({
    Image: () => null,
}));

jest.mock('@expo/vector-icons', () => ({
    Ionicons: () => null,
}));

jest.mock('expo-document-picker', () => ({
    getDocumentAsync: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
    SafeAreaView: jest.requireActual('react-native').View,

    useSafeAreaInsets: () => ({
        top: 24,
        bottom: 16,
        left: 0,
        right: 0,
    }),
}));

jest.mock('@react-navigation/native', () => ({
    useFocusEffect: (effect: () => void | (() => void)) => {
        const { useEffect } = jest.requireActual<typeof import('react')>('react');

        useEffect(() => effect(), [effect]);
    },
}));

describe('BusinessRegistrationScreen', () => {
    const documentPicker = jest.mocked(DocumentPicker.getDocumentAsync);

    const cacDocument = {
        name: 'cac-certificate.pdf',
        uri: 'file:///cac-certificate.pdf',
        mimeType: 'application/pdf',
        size: 500_000,
        lastModified: 1,
    };

    const conformityDocument = {
        name: 'conformity.pdf',
        uri: 'file:///conformity.pdf',
        mimeType: 'application/pdf',
        size: 400_000,
        lastModified: 2,
    };

    const authorisationDocument = {
        name: 'import-authorisation.pdf',
        uri: 'file:///import-authorisation.pdf',
        mimeType: 'application/pdf',
        size: 600_000,
        lastModified: 3,
    };

    beforeEach(() => {
        documentPicker.mockReset();

        jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

        jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({
            remove: jest.fn(),
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    function setup() {
        const onBack = jest.fn();
        const onComplete = jest.fn();

        render(
            <BusinessRegistrationScreen onBack={onBack} onComplete={onComplete} />,
        );

        return { onBack, onComplete };
    }

    function press(testID: string) {
        fireEvent.press(screen.getByTestId(testID));
    }

    function updateField(field: keyof BusinessValues, value: string) {
        fireEvent.changeText(screen.getByTestId(`business-field-${field}`), value);
    }

    function selectCategory(category: BusinessCategory) {
        press('business-category-select');
        press(`business-picker-${category}`);
    }

    function selectIndustry(industry = 'Beverages') {
        press('business-select-industry');
        press(`business-picker-${industry}`);
    }

    function selectRelationship(relationship = 'Authorised distributor') {
        press('business-select-manufacturer-relationship');
        press(`business-picker-${relationship}`);
    }

    function continueStep(step: 1 | 2) {
        press(`business-continue-step-${step}`);
    }

    function fillManufacturerStepOne() {
        updateField('businessName', 'Example Manufacturing Ltd');
        updateField('tradingName', 'Example Beverages');
        updateField('cacNumber', 'RC1234567');
        updateField('businessPhone', '+234 800 000 0000');
        updateField('businessEmail', 'business@example.com');
    }

    function fillManufacturerStepTwo() {
        updateField('businessAddress', '12 Example Road, Lagos');
        updateField('countryState', 'Nigeria / Lagos');
        updateField('facilityAddress', 'Example Industrial Estate');
        updateField('representative', 'Emeka Okafor');

        selectIndustry();
    }

    function fillImporterStepOne() {
        updateField('businessName', 'Example Imports Ltd');
        updateField('cacNumber', 'RC7654321');
        updateField('businessAddress', '15 Example Road, Lagos');
        updateField('countryOfRegistration', 'Nigeria');
        updateField('importerContact', 'imports@example.com');

        selectRelationship();
    }

    function openManufacturerStepTwo() {
        selectCategory('manufacturer');
        fillManufacturerStepOne();
        continueStep(1);
    }

    function openImporterStepTwo() {
        selectCategory('importer');
        fillImporterStepOne();
        continueStep(1);
    }

    async function pickFiles(group: DocumentGroup) {
        await act(async () => {
            press(`business-pick-${group}`);
        });
    }

    it('renders the initial registration screen', () => {
        const { onComplete } = setup();

        expect(screen.getByText('OCHUKO')).toBeTruthy();
        expect(screen.getByText('Select Category')).toBeTruthy();

        expect(screen.getByText('Choose a category')).toBeTruthy();

        expect(screen.getByTestId('business-continue-step-1')).toBeDisabled();

        expect(screen.queryByTestId('business-field-businessName')).toBeNull();

        expect(onComplete).not.toHaveBeenCalled();
    });

    it('allows the user to return from the first step', () => {
        const { onBack, onComplete } = setup();

        press('business-back');

        expect(onBack).toHaveBeenCalledTimes(1);
        expect(onComplete).not.toHaveBeenCalled();
    });

    it('allows the category selection modal to be closed', () => {
        setup();

        press('business-category-select');

        expect(screen.getByTestId('business-picker-manufacturer')).toBeTruthy();

        expect(screen.getByTestId('business-picker-importer')).toBeTruthy();

        fireEvent.press(screen.getByRole('button', { name: 'Close' }));

        expect(screen.queryByTestId('business-picker-manufacturer')).toBeNull();

        expect(screen.getByTestId('business-continue-step-1')).toBeDisabled();
    });

    it('displays manufacturer-specific fields', () => {
        setup();

        selectCategory('manufacturer');

        expect(screen.getByTestId('business-field-businessName')).toBeTruthy();

        expect(screen.getByTestId('business-field-tradingName')).toBeTruthy();

        expect(screen.getByTestId('business-field-cacNumber')).toBeTruthy();

        expect(screen.getByTestId('business-field-businessPhone')).toBeTruthy();

        expect(screen.getByTestId('business-field-businessEmail')).toBeTruthy();

        expect(screen.queryByTestId('business-field-importerContact')).toBeNull();
    });

    it('validates required manufacturer fields', () => {
        const { onComplete } = setup();

        selectCategory('manufacturer');
        continueStep(1);

        expect(
            screen.getByText('Enter the registered business name.'),
        ).toBeTruthy();

        expect(screen.getByText('Enter the CAC registration number.')).toBeTruthy();

        expect(screen.getByText('Enter the business phone number.')).toBeTruthy();

        expect(
            screen.getByText('Please correct the highlighted fields.'),
        ).toBeTruthy();

        expect(onComplete).not.toHaveBeenCalled();
    });

    it('rejects invalid manufacturer contact details', () => {
        setup();

        selectCategory('manufacturer');
        fillManufacturerStepOne();

        updateField('businessPhone', '123');
        updateField('businessEmail', 'invalid-email');

        continueStep(1);

        expect(screen.getByText('Enter a valid phone number.')).toBeTruthy();

        expect(
            screen.getByText('Enter a valid business email address.'),
        ).toBeTruthy();

        updateField('businessPhone', '+234 800 000 0000');

        expect(screen.queryByText('Enter a valid phone number.')).toBeNull();
    });

    it('validates manufacturer step two', () => {
        const { onComplete } = setup();

        openManufacturerStepTwo();
        continueStep(2);

        expect(screen.getByText('Enter the business address.')).toBeTruthy();

        expect(
            screen.getByText('Choose an industry or product category.'),
        ).toBeTruthy();

        expect(onComplete).not.toHaveBeenCalled();
    });

    it('completes manufacturer registration with selected documents', async () => {
        const { onComplete } = setup();

        openManufacturerStepTwo();
        fillManufacturerStepTwo();

        documentPicker.mockResolvedValueOnce({
            canceled: false,
            assets: [cacDocument],
        });

        await pickFiles('cac');

        expect(screen.getByText('cac-certificate.pdf')).toBeTruthy();

        expect(documentPicker).toHaveBeenCalledWith({
            type: ['application/pdf', 'image/jpeg', 'image/png'],
            multiple: true,
            copyToCacheDirectory: false,
        });

        continueStep(2);

        expect(onComplete).toHaveBeenCalledTimes(1);

        expect(onComplete).toHaveBeenCalledWith({
            category: 'manufacturer',
            businessName: 'Example Manufacturing Ltd',
            tradingName: 'Example Beverages',
            cacNumber: 'RC1234567',
            businessPhone: '+234 800 000 0000',
            businessEmail: 'business@example.com',
            businessAddress: '12 Example Road, Lagos',
            countryState: 'Nigeria / Lagos',
            facilityAddress: 'Example Industrial Estate',
            industry: 'Beverages',
            representative: 'Emeka Okafor',
            documents: [
                {
                    name: 'cac-certificate.pdf',
                    uri: 'file:///cac-certificate.pdf',
                    mimeType: 'application/pdf',
                    size: 500_000,
                },
            ],
        });
    });

    it('displays importer-specific fields and default country', () => {
        setup();

        selectCategory('importer');

        expect(screen.getByTestId('business-field-businessAddress')).toBeTruthy();

        expect(
            screen.getByTestId('business-field-countryOfRegistration'),
        ).toHaveProp('value', 'Nigeria');

        expect(screen.getByTestId('business-field-importerContact')).toBeTruthy();

        expect(
            screen.getByTestId('business-select-manufacturer-relationship'),
        ).toBeTruthy();

        expect(screen.queryByTestId('business-field-tradingName')).toBeNull();
    });

    it('validates importer step one', () => {
        setup();

        selectCategory('importer');

        updateField('countryOfRegistration', '');

        continueStep(1);

        expect(
            screen.getByText('Enter the registered business name.'),
        ).toBeTruthy();

        expect(screen.getByText('Enter the CAC registration number.')).toBeTruthy();

        expect(screen.getByText('Enter the business address.')).toBeTruthy();

        expect(screen.getByText('Enter the country of registration.')).toBeTruthy();
    });

    it('validates the authorised representative for importers', () => {
        const { onComplete } = setup();

        openImporterStepTwo();
        continueStep(2);

        expect(
            screen.getByText('Enter the authorised representative.'),
        ).toBeTruthy();

        expect(onComplete).not.toHaveBeenCalled();
    });

    it('completes importer registration with separate document groups', async () => {
        const { onComplete } = setup();

        openImporterStepTwo();

        updateField('representative', 'Emeka Okafor');

        documentPicker
            .mockResolvedValueOnce({
                canceled: false,
                assets: [conformityDocument],
            })
            .mockResolvedValueOnce({
                canceled: false,
                assets: [authorisationDocument],
            });

        await pickFiles('conformity');
        await pickFiles('importAuthorisation');

        expect(screen.getByText('conformity.pdf')).toBeTruthy();

        expect(screen.getByText('import-authorisation.pdf')).toBeTruthy();

        continueStep(2);

        expect(onComplete).toHaveBeenCalledTimes(1);

        expect(onComplete).toHaveBeenCalledWith({
            category: 'importer',
            businessName: 'Example Imports Ltd',
            cacNumber: 'RC7654321',
            businessAddress: '15 Example Road, Lagos',
            countryOfRegistration: 'Nigeria',
            importerContact: 'imports@example.com',
            manufacturerRelationship: 'Authorised distributor',
            representative: 'Emeka Okafor',
            conformityDocuments: [
                {
                    name: 'conformity.pdf',
                    uri: 'file:///conformity.pdf',
                    mimeType: 'application/pdf',
                    size: 400_000,
                },
            ],
            importAuthorisationDocuments: [
                {
                    name: 'import-authorisation.pdf',
                    uri: 'file:///import-authorisation.pdf',
                    mimeType: 'application/pdf',
                    size: 600_000,
                },
            ],
        });
    });

    it('allows the optional manufacturer relationship to be cleared', () => {
        setup();

        selectCategory('importer');

        selectRelationship();

        expect(screen.getByText('Authorised distributor')).toBeTruthy();

        press('business-select-manufacturer-relationship');
        press('business-picker-none');

        expect(screen.getByText('Select manufacturer relationship')).toBeTruthy();
    });

    it('returns to step one without losing entered information', () => {
        const { onBack } = setup();

        openManufacturerStepTwo();

        press('business-back');

        expect(screen.getByTestId('business-continue-step-1')).toBeTruthy();

        expect(screen.getByTestId('business-field-businessName')).toHaveProp(
            'value',
            'Example Manufacturing Ltd',
        );

        expect(onBack).not.toHaveBeenCalled();
    });

    it('returns to step one when the category field is pressed on step two', () => {
        setup();

        openManufacturerStepTwo();

        press('business-category-select');

        expect(screen.getByTestId('business-continue-step-1')).toBeTruthy();
    });

    it('handles Android hardware back navigation', () => {
        setup();

        openManufacturerStepTwo();

        const calls = jest.mocked(BackHandler.addEventListener).mock.calls;

        const handler = calls.at(-1)?.[1];

        expect(handler).toBeDefined();

        act(() => {
            expect(handler?.(undefined as never)).toBe(true);
        });

        expect(screen.getByTestId('business-continue-step-1')).toBeTruthy();

        const firstStepHandler = calls.at(-1)?.[1];

        expect(firstStepHandler?.(undefined as never)).toBe(false);
    });

    it('allows the user to cancel a category change', () => {
        setup();

        selectCategory('manufacturer');
        fillManufacturerStepOne();

        selectCategory('importer');

        expect(screen.getByText('Change business category?')).toBeTruthy();

        fireEvent.press(screen.getByText('Cancel'));

        expect(screen.getByTestId('business-picker-manufacturer')).toBeChecked();

        fireEvent.press(screen.getByRole('button', { name: 'Close' }));

        expect(screen.getByTestId('business-field-tradingName')).toHaveProp(
            'value',
            'Example Beverages',
        );
    });

    it('preserves shared fields and clears category-specific data and documents', async () => {
        setup();

        openManufacturerStepTwo();
        fillManufacturerStepTwo();

        documentPicker.mockResolvedValueOnce({
            canceled: false,
            assets: [cacDocument],
        });

        await pickFiles('cac');

        press('business-back');

        selectCategory('importer');

        press('business-confirm-category-change');

        expect(screen.getByTestId('business-field-businessName')).toHaveProp(
            'value',
            'Example Manufacturing Ltd',
        );

        expect(screen.getByTestId('business-field-cacNumber')).toHaveProp(
            'value',
            'RC1234567',
        );

        expect(screen.getByTestId('business-field-businessAddress')).toHaveProp(
            'value',
            '12 Example Road, Lagos',
        );

        selectCategory('manufacturer');

        press('business-confirm-category-change');

        expect(screen.getByTestId('business-field-tradingName')).toHaveProp(
            'value',
            '',
        );

        expect(screen.getByTestId('business-field-businessPhone')).toHaveProp(
            'value',
            '',
        );

        updateField('businessPhone', '+234 800 000 0000');

        continueStep(1);

        expect(screen.queryByText('cac-certificate.pdf')).toBeNull();

        expect(screen.getByText('Select product category')).toBeTruthy();
    });

    it('handles cancelled document selection', async () => {
        setup();

        openManufacturerStepTwo();

        documentPicker.mockResolvedValueOnce({
            canceled: true,
            assets: null,
        });

        await pickFiles('cac');

        expect(Alert.alert).not.toHaveBeenCalled();

        expect(screen.getByTestId('business-continue-step-2')).toBeEnabled();

        expect(screen.queryByTestId('business-remove-cac-0')).toBeNull();
    });

    it('rejects unsupported, oversized and unverifiable documents', async () => {
        setup();

        openManufacturerStepTwo();

        documentPicker.mockResolvedValueOnce({
            canceled: false,
            assets: [
                cacDocument,
                {
                    name: 'unsupported.exe',
                    uri: 'file:///unsupported.exe',
                    size: 100,
                    mimeType: 'application/octet-stream',
                    lastModified: 4,
                },
                {
                    name: 'oversized.pdf',
                    uri: 'file:///oversized.pdf',
                    size: 13_000_000,
                    mimeType: 'application/pdf',
                    lastModified: 5,
                },
                {
                    name: 'unknown-size.pdf',
                    uri: 'file:///unknown-size.pdf',
                    mimeType: 'application/pdf',
                    lastModified: 6,
                },
            ],
        });

        await pickFiles('cac');

        expect(screen.getByText('cac-certificate.pdf')).toBeTruthy();

        expect(screen.queryByText('unsupported.exe')).toBeNull();

        expect(screen.queryByText('oversized.pdf')).toBeNull();

        expect(screen.queryByText('unknown-size.pdf')).toBeNull();

        expect(Alert.alert).toHaveBeenCalledWith(
            'Some files could not be selected',
            expect.stringContaining('Each file must be 12 MB or smaller.'),
        );
    });

    it('prevents duplicate documents and allows document removal', async () => {
        setup();

        openManufacturerStepTwo();

        documentPicker.mockResolvedValue({
            canceled: false,
            assets: [cacDocument],
        });

        await pickFiles('cac');
        await pickFiles('cac');

        expect(screen.getAllByText('cac-certificate.pdf')).toHaveLength(1);

        press('business-remove-cac-0');

        expect(screen.queryByText('cac-certificate.pdf')).toBeNull();
    });

    it('recovers when the document picker fails', async () => {
        setup();

        openManufacturerStepTwo();

        documentPicker.mockRejectedValueOnce(
            new Error('Document picker unavailable'),
        );

        await pickFiles('cac');

        expect(Alert.alert).toHaveBeenCalledWith(
            'Could not open documents',
            'Please try again.',
        );

        expect(screen.getByTestId('business-continue-step-2')).toBeEnabled();

        expect(screen.getByTestId('business-pick-cac')).toBeEnabled();
    });
});
