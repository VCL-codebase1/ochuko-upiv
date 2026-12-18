
import type { ImageProps } from 'expo-image';

export type FloatingElementConfig = {
    id: string;
    image: ImageProps['source'];
    x: number;
    y: number;
    size: number;
    amplitude: number;
    duration: number;
    delay: number;
    rotation: number;
    parallax: number;
};


const positions = [
    {
        x: 0.12,
        y: 0.15,
        size: 58,
        amplitude: 8,
        duration: 3400,
        delay: 100,
        rotation: 4,
        parallax: 36,
    },
    {
        x: 0.86,
        y: 0.26,
        size: 62,
        amplitude: 10,
        duration: 4200,
        delay: 220,
        rotation: -4,
        parallax: -28,
    },
    {
        x: 0.15,
        y: 0.76,
        size: 54,
        amplitude: 7,
        duration: 4600,
        delay: 340,
        rotation: 3,
        parallax: 24,
    },
    {
        x: 0.85,
        y: 0.81,
        size: 56,
        amplitude: 9,
        duration: 3900,
        delay: 460,
        rotation: -3,
        parallax: -40,
    },
] as const;


function createElements(
    images: readonly {
        id: string;
        image: ImageProps['source'];
    }[],
): FloatingElementConfig[] {
    return images.map((item, index): FloatingElementConfig => ({
        ...positions[index % positions.length]!,
        ...item,
    }));
}

export const floatingElements: Record<
    string,
    FloatingElementConfig[]
> = {
    'product-awareness': createElements([
        {
            id: 'qr-code',
            image: require('../../../../assets/onboarding/floating/qr-code.webp'),
        },
        {
            id: 'product-information',
            image: require('../../../../assets/onboarding/floating/product-information.webp'),
        },
        {
            id: 'magnifying-glass',
            image: require('../../../../assets/onboarding/floating/magnifying-glass.webp'),
        },
        {
            id: 'product-package',
            image: require('../../../../assets/onboarding/floating/product-package.webp'),
        },
    ]),

    'product-verification': createElements([
        {
            id: 'verification-shield',
            image: require('../../../../assets/onboarding/floating/verification-shield.webp'),
        },
        {
            id: 'registration-record',
            image: require('../../../../assets/onboarding/floating/registration-record.webp'),
        },
        {
            id: 'scanner',
            image: require('../../../../assets/onboarding/floating/scanner.webp'),
        },
        {
            id: 'batch-label',
            image: require('../../../../assets/onboarding/floating/batch-label.webp'),
        },
    ]),

    'product-transparency': createElements([
        {
            id: 'report-checklist',
            image: require('../../../../assets/onboarding/floating/report-checklist.webp'),
        },
        {
            id: 'safety-alert',
            image: require('../../../../assets/onboarding/floating/safety-alert.webp'),
        },
        {
            id: 'notification-bell',
            image: require('../../../../assets/onboarding/floating/notification-bell.webp'),
        },
        {
            id: 'consumer-feedback',
            image: require('../../../../assets/onboarding/floating/consumer-feedback.webp'),
        },
    ]),
};
