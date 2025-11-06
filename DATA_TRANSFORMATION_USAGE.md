# Data Transformation and Unit Conversion Usage Guide

This document explains how to use the new data transformation and unit conversion features implemented in task 7.

## Overview

The data transformation layer provides:
1. **Platform Data Transformers** - Convert between iOS HealthKit, Android Health Connect, and unified formats
2. **Unit Conversion System** - Automatic conversion between metric and imperial units
3. **Data Standardization** - Normalize timestamps, source names, and data formats

## Key Components

### 1. DataTransformerFactory

Handles platform-specific data transformation:

```typescript
import { DataTransformerFactory } from './data-transformer';

// Transform iOS HealthKit data to unified format
const unifiedData = DataTransformerFactory.transformToUnified(
  iosHealthKitSample,
  'height',
  'ios'
);

// Transform Android Health Connect data to unified format
const unifiedData = DataTransformerFactory.transformToUnified(
  androidHealthConnectRecord,
  'weight',
  'android'
);
```

### 2. UnitConverter

Provides unit conversion capabilities:

```typescript
import { UnitConverter, convertToMetric, convertToImperial } from './unit-converter';

// Convert individual values
const weightInPounds = UnitConverter.convert(70, 'kg', 'lb'); // 154.32 lb

// Convert health data samples
const metricSamples = convertToMetric(healthDataSamples);
const imperialSamples = convertToImperial(healthDataSamples);

// Check if conversion is supported
const isSupported = UnitConverter.isConversionSupported('cm', 'in'); // true
```

### 3. EnhancedDataTransformer

Advanced transformation with automatic unit conversion:

```typescript
import { EnhancedDataTransformer } from './enhanced-data-transformer';

// Transform with automatic unit conversion
const transformedData = EnhancedDataTransformer.transformToUnifiedWithConversion(
  platformData,
  'height',
  'ios',
  {
    autoConvertUnits: true,
    preferredUnitSystem: 'metric',
    standardizeFormat: true
  }
);

// Batch transformation
const batchTransformed = EnhancedDataTransformer.transformBatchToUnified(
  [
    { data: iosData1, dataType: 'height', platform: 'ios' },
    { data: androidData1, dataType: 'weight', platform: 'android' }
  ],
  { preferredUnitSystem: 'imperial' }
);
```

## Supported Unit Conversions

### Length
- cm ↔ in (centimeters ↔ inches)
- m ↔ ft (meters ↔ feet)
- cm ↔ m (centimeters ↔ meters)

### Weight
- kg ↔ lb (kilograms ↔ pounds)
- g ↔ oz (grams ↔ ounces)
- kg ↔ g (kilograms ↔ grams)

### Volume
- L ↔ fl_oz (liters ↔ fluid ounces)
- mL ↔ fl_oz (milliliters ↔ fluid ounces)
- L ↔ cup (liters ↔ cups)

### Temperature
- celsius ↔ fahrenheit

### Energy
- kcal ↔ kJ (kilocalories ↔ kilojoules)

### Speed
- m/s ↔ mph (meters per second ↔ miles per hour)
- m/s ↔ km/h (meters per second ↔ kilometers per hour)

## Data Standardization

The system can standardize:

```typescript
import { standardizeHealthData } from './enhanced-data-transformer';

const standardized = standardizeHealthData(samples, 'metric');
// - Converts all units to metric system
// - Standardizes timestamps to ISO format
// - Normalizes source names
// - Removes duplicates
// - Sorts by timestamp
```

## Usage Examples

### Example 1: Converting Height Data

```typescript
// iOS HealthKit height sample (in inches)
const iosHeightSample = {
  startDate: '2024-01-01T10:00:00Z',
  value: 70, // inches
  sourceRevision: {
    source: { name: 'Health App', bundleIdentifier: 'com.apple.Health' }
  }
};

// Transform and convert to metric
const unifiedHeight = EnhancedDataTransformer.transformToUnifiedWithConversion(
  iosHeightSample,
  'height',
  'ios',
  { preferredUnitSystem: 'metric' }
);

// Result: { value: 177.8, unit: 'cm', ... }
```

### Example 2: Batch Processing with Mixed Units

```typescript
const mixedSamples = [
  { data: iosWeightInPounds, dataType: 'weight', platform: 'ios' },
  { data: androidHeightInCm, dataType: 'height', platform: 'android' }
];

const standardizedSamples = EnhancedDataTransformer.transformBatchToUnified(
  mixedSamples,
  {
    autoConvertUnits: true,
    preferredUnitSystem: 'metric',
    standardizeFormat: true
  }
);

// All samples now in metric units with standardized format
```

### Example 3: Conversion Preview

```typescript
import { getConversionPreview } from './enhanced-data-transformer';

const preview = getConversionPreview(samples, 'imperial');
console.log(`${preview.convertibleSamples}/${preview.totalSamples} samples can be converted`);
console.log('Unsupported data types:', preview.unsupportedDataTypes);
```

## Error Handling

The transformation system includes robust error handling:

- **Unsupported conversions**: Returns original data with warning
- **Invalid data**: Validates and sanitizes input data
- **Platform differences**: Gracefully handles missing features
- **Conversion validation**: Checks for reasonable conversion ratios

## Integration with Existing Code

The transformation layer integrates seamlessly with the existing health plugin:

```typescript
// The main Health plugin automatically uses transformations
const response = await Health.queryBiometricData({
  dataType: 'height',
  startDate: '2024-01-01',
  endDate: '2024-01-31',
  unit: 'metric' // Automatically converts to metric units
});
```

## Requirements Satisfied

This implementation satisfies the following requirements:

- **Requirement 1.4**: Unit conversions between metric and imperial systems
- **Requirement 2.4**: Standardized data formats across platforms  
- **Requirement 3.5**: Consistent API responses
- **All requirements**: Cross-platform compatibility through unified data transformation

The transformation layer ensures that health data from different platforms (iOS HealthKit and Android Health Connect) is presented in a consistent, standardized format while supporting automatic unit conversions based on user preferences.