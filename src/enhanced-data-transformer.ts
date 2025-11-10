/**
 * Enhanced data transformation layer with unit conversion and standardization
 * Extends the base data transformer with automatic unit conversion capabilities
 */

import { HealthDataSample } from './definitions';
import { 
  DataTransformerFactory, 
  IOSHealthKitSample, 
  AndroidHealthConnectRecord,
  TransformationOptions 
} from './data-transformer';
import { UnitConverter, DataFormatStandardizer, UnitSystem } from './unit-converter';

// Enhanced transformation options
export interface EnhancedTransformationOptions extends TransformationOptions {
  autoConvertUnits?: boolean;
  preferredUnitSystem?: UnitSystem;
  standardizeTimestamps?: boolean;
  validateConversions?: boolean;
}

// Enhanced data transformer with unit conversion
export class EnhancedDataTransformer {
  /**
   * Transform platform data to unified format with automatic unit conversion
   */
  static transformToUnifiedWithConversion(
    platformData: IOSHealthKitSample | AndroidHealthConnectRecord,
    dataType: string,
    platform: 'ios' | 'android',
    options: EnhancedTransformationOptions = {}
  ): HealthDataSample {
    // First, perform basic transformation
    const basicTransformed = DataTransformerFactory.transformToUnified(
      platformData,
      dataType,
      platform
    );

    // Apply enhanced transformations
    return this.applyEnhancedTransformations(basicTransformed, options);
  }

  /**
   * Transform multiple platform samples with batch processing
   */
  static transformBatchToUnified(
    platformDataBatch: Array<{
      data: IOSHealthKitSample | AndroidHealthConnectRecord;
      dataType: string;
      platform: 'ios' | 'android';
    }>,
    options: EnhancedTransformationOptions = {}
  ): HealthDataSample[] {
    const transformed = platformDataBatch.map(item =>
      this.transformToUnifiedWithConversion(
        item.data,
        item.dataType,
        item.platform,
        options
      )
    );

    // Apply batch-level standardizations
    return this.applyBatchStandardizations(transformed, options);
  }

  /**
   * Convert health data samples to target unit system
   */
  static convertToUnitSystem(
    samples: HealthDataSample[],
    targetSystem: UnitSystem,
    options: {
      validateConversions?: boolean;
      preserveOriginal?: boolean;
    } = {}
  ): HealthDataSample[] {
    const converted = samples.map(sample => {
      try {
        const convertedSample = UnitConverter.convertHealthDataSample(sample, targetSystem);
        
        // Validate conversion if requested
        if (options.validateConversions) {
          this.validateUnitConversion(sample, convertedSample);
        }

        return convertedSample;
      } catch (error) {
        console.warn(`Failed to convert sample for ${sample.dataType}:`, error);
        return options.preserveOriginal ? sample : null;
      }
    }).filter(Boolean) as HealthDataSample[];

    return converted;
  }

  /**
   * Standardize health data format across platforms
   */
  static standardizeHealthData(
    samples: HealthDataSample[],
    options: {
      unitSystem?: UnitSystem;
      timestampFormat?: 'iso' | 'unix';
      normalizeSource?: boolean;
      sortByTimestamp?: boolean;
      removeDuplicates?: boolean;
      validateData?: boolean;
    } = {}
  ): HealthDataSample[] {
    return DataFormatStandardizer.standardizeHealthDataSamples(samples, options);
  }

  /**
   * Get conversion summary for a batch of samples
   */
  static getConversionSummary(
    samples: HealthDataSample[],
    targetSystem: UnitSystem
  ): ConversionSummary {
    const summary: ConversionSummary = {
      totalSamples: samples.length,
      convertibleSamples: 0,
      unconvertibleSamples: 0,
      conversionsByDataType: {},
      unsupportedDataTypes: []
    };

    samples.forEach(sample => {
      const dataType = sample.dataType;
      const currentUnit = sample.unit;
      const targetUnit = UnitConverter.getDefaultUnit(dataType, targetSystem);

      if (!summary.conversionsByDataType[dataType]) {
        summary.conversionsByDataType[dataType] = {
          count: 0,
          fromUnit: currentUnit,
          toUnit: targetUnit,
          supported: false
        };
      }

      summary.conversionsByDataType[dataType].count++;

      if (targetUnit && UnitConverter.isConversionSupported(currentUnit || '', targetUnit)) {
        summary.convertibleSamples++;
        summary.conversionsByDataType[dataType].supported = true;
      } else {
        summary.unconvertibleSamples++;
        if (!summary.unsupportedDataTypes.includes(dataType)) {
          summary.unsupportedDataTypes.push(dataType);
        }
      }
    });

    return summary;
  }

  /**
   * Auto-detect optimal unit system for a set of samples
   */
  static detectOptimalUnitSystem(samples: HealthDataSample[]): UnitSystem {
    const unitCounts = { metric: 0, imperial: 0 };

    samples.forEach(sample => {
      if (sample.unit) {
        const system = UnitConverter.getUnitSystem(sample.unit);
        if (system) {
          unitCounts[system]++;
        }
      }
    });

    return unitCounts.metric >= unitCounts.imperial ? 'metric' : 'imperial';
  }

  private static applyEnhancedTransformations(
    sample: HealthDataSample,
    options: EnhancedTransformationOptions
  ): HealthDataSample {
    let result = { ...sample };

    // Auto-convert units if requested
    if (options.autoConvertUnits && options.preferredUnitSystem) {
      try {
        result = UnitConverter.convertHealthDataSample(result, options.preferredUnitSystem);
      } catch (error) {
        console.warn(`Auto-conversion failed for ${sample.dataType}:`, error);
      }
    }

    // Apply standardization
    if (options.standardizeFormat) {
      result = DataFormatStandardizer.standardizeHealthDataSample(result, {
        unitSystem: options.preferredUnitSystem,
        normalizeSource: options.normalizeSource,
        timestampFormat: options.standardizeTimestamps ? 'iso' : undefined
      });
    }

    return result;
  }

  private static applyBatchStandardizations(
    samples: HealthDataSample[],
    options: EnhancedTransformationOptions
  ): HealthDataSample[] {
    // Auto-detect unit system if not specified
    let targetSystem = options.preferredUnitSystem;
    if (options.autoConvertUnits && !targetSystem) {
      targetSystem = this.detectOptimalUnitSystem(samples);
    }

    // Apply batch standardizations
    return DataFormatStandardizer.standardizeHealthDataSamples(samples, {
      unitSystem: targetSystem,
      timestampFormat: options.standardizeTimestamps ? 'iso' : undefined,
      normalizeSource: options.normalizeSource,
      sortByTimestamp: true,
      removeDuplicates: true
    });
  }

  private static validateUnitConversion(
    original: HealthDataSample,
    converted: HealthDataSample
  ): void {
    // Validate that conversion makes sense
    if (typeof original.value === 'number' && typeof converted.value === 'number') {
      // Check for reasonable conversion ratios
      const ratio = converted.value / original.value;
      
      // Flag suspicious conversions (e.g., ratio too large or too small)
      if (ratio > 10000 || ratio < 0.0001) {
        console.warn(`Suspicious conversion ratio for ${original.dataType}: ${ratio}`);
      }
    }

    // Validate timestamp consistency
    if (original.timestamp !== converted.timestamp) {
      console.warn(`Timestamp changed during conversion for ${original.dataType}`);
    }
  }
}

// Conversion summary interface
export interface ConversionSummary {
  totalSamples: number;
  convertibleSamples: number;
  unconvertibleSamples: number;
  conversionsByDataType: {
    [dataType: string]: {
      count: number;
      fromUnit: string | undefined;
      toUnit: string | undefined;
      supported: boolean;
    };
  };
  unsupportedDataTypes: string[];
}

// Utility functions for common transformations
export const transformToMetric = (samples: HealthDataSample[]) =>
  EnhancedDataTransformer.convertToUnitSystem(samples, 'metric');

export const transformToImperial = (samples: HealthDataSample[]) =>
  EnhancedDataTransformer.convertToUnitSystem(samples, 'imperial');

export const standardizeHealthData = (samples: HealthDataSample[], unitSystem?: UnitSystem) =>
  EnhancedDataTransformer.standardizeHealthData(samples, { 
    unitSystem,
    timestampFormat: 'iso',
    normalizeSource: true,
    sortByTimestamp: true,
    removeDuplicates: true
  });

export const getConversionPreview = (samples: HealthDataSample[], targetSystem: UnitSystem) =>
  EnhancedDataTransformer.getConversionSummary(samples, targetSystem);