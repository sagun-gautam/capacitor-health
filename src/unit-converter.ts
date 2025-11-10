/**
 * Unit conversion and standardization system for health data
 * Provides automatic conversion between metric and imperial systems
 * and standardizes data formats across platforms
 */

import { HealthDataSample } from './definitions';

// Unit system types
export type UnitSystem = 'metric' | 'imperial';
export type TemperatureUnit = 'celsius' | 'fahrenheit';
export type LengthUnit = 'cm' | 'in' | 'm' | 'ft';
export type WeightUnit = 'kg' | 'lb' | 'g' | 'oz';
export type VolumeUnit = 'mL' | 'L' | 'fl_oz' | 'cup';
export type EnergyUnit = 'kcal' | 'kJ' | 'cal';
export type PressureUnit = 'mmHg' | 'kPa' | 'psi';
export type SpeedUnit = 'm/s' | 'km/h' | 'mph' | 'ft/s';

// Conversion factors and mappings
export interface ConversionRule {
  fromUnit: string;
  toUnit: string;
  factor: number;
  offset?: number; // For temperature conversions
  formula?: (value: number) => number; // For complex conversions
}

// Unit conversion configuration
export class UnitConverter {
  private static readonly CONVERSION_RULES: ConversionRule[] = [
    // Length conversions
    { fromUnit: 'cm', toUnit: 'in', factor: 0.393701 },
    { fromUnit: 'in', toUnit: 'cm', factor: 2.54 },
    { fromUnit: 'm', toUnit: 'ft', factor: 3.28084 },
    { fromUnit: 'ft', toUnit: 'm', factor: 0.3048 },
    { fromUnit: 'cm', toUnit: 'm', factor: 0.01 },
    { fromUnit: 'm', toUnit: 'cm', factor: 100 },
    
    // Weight conversions
    { fromUnit: 'kg', toUnit: 'lb', factor: 2.20462 },
    { fromUnit: 'lb', toUnit: 'kg', factor: 0.453592 },
    { fromUnit: 'g', toUnit: 'oz', factor: 0.035274 },
    { fromUnit: 'oz', toUnit: 'g', factor: 28.3495 },
    { fromUnit: 'kg', toUnit: 'g', factor: 1000 },
    { fromUnit: 'g', toUnit: 'kg', factor: 0.001 },
    
    // Volume conversions
    { fromUnit: 'L', toUnit: 'fl_oz', factor: 33.814 },
    { fromUnit: 'fl_oz', toUnit: 'L', factor: 0.0295735 },
    { fromUnit: 'mL', toUnit: 'fl_oz', factor: 0.033814 },
    { fromUnit: 'fl_oz', toUnit: 'mL', factor: 29.5735 },
    { fromUnit: 'L', toUnit: 'mL', factor: 1000 },
    { fromUnit: 'mL', toUnit: 'L', factor: 0.001 },
    { fromUnit: 'L', toUnit: 'cup', factor: 4.22675 },
    { fromUnit: 'cup', toUnit: 'L', factor: 0.236588 },
    
    // Energy conversions
    { fromUnit: 'kcal', toUnit: 'kJ', factor: 4.184 },
    { fromUnit: 'kJ', toUnit: 'kcal', factor: 0.239006 },
    { fromUnit: 'kcal', toUnit: 'cal', factor: 1000 },
    { fromUnit: 'cal', toUnit: 'kcal', factor: 0.001 },
    
    // Pressure conversions
    { fromUnit: 'mmHg', toUnit: 'kPa', factor: 0.133322 },
    { fromUnit: 'kPa', toUnit: 'mmHg', factor: 7.50062 },
    { fromUnit: 'mmHg', toUnit: 'psi', factor: 0.0193368 },
    { fromUnit: 'psi', toUnit: 'mmHg', factor: 51.7149 },
    
    // Speed conversions
    { fromUnit: 'm/s', toUnit: 'km/h', factor: 3.6 },
    { fromUnit: 'km/h', toUnit: 'm/s', factor: 0.277778 },
    { fromUnit: 'm/s', toUnit: 'mph', factor: 2.23694 },
    { fromUnit: 'mph', toUnit: 'm/s', factor: 0.44704 },
    { fromUnit: 'm/s', toUnit: 'ft/s', factor: 3.28084 },
    { fromUnit: 'ft/s', toUnit: 'm/s', factor: 0.3048 },
    
    // Temperature conversions (using formulas)
    { 
      fromUnit: 'celsius', 
      toUnit: 'fahrenheit', 
      factor: 1,
      formula: (celsius: number) => (celsius * 9/5) + 32
    },
    { 
      fromUnit: 'fahrenheit', 
      toUnit: 'celsius', 
      factor: 1,
      formula: (fahrenheit: number) => (fahrenheit - 32) * 5/9
    }
  ];

  // Default units for different data types by system
  private static readonly DEFAULT_UNITS: Record<string, Record<UnitSystem, string>> = {
    'height': { metric: 'cm', imperial: 'in' },
    'weight': { metric: 'kg', imperial: 'lb' },
    'waist-circumference': { metric: 'cm', imperial: 'in' },
    'lean-body-mass': { metric: 'kg', imperial: 'lb' },
    'dietary-energy': { metric: 'kcal', imperial: 'kcal' }, // Same for both
    'protein': { metric: 'g', imperial: 'g' }, // Same for both
    'carbohydrates': { metric: 'g', imperial: 'g' }, // Same for both
    'dietary-fats': { metric: 'g', imperial: 'g' }, // Same for both
    'water': { metric: 'mL', imperial: 'fl_oz' },
    'walking-speed': { metric: 'm/s', imperial: 'mph' },
    'step-length': { metric: 'cm', imperial: 'in' },
    'basal-body-temperature': { metric: 'celsius', imperial: 'fahrenheit' }
  };

  // Data type to unit category mapping
  private static readonly DATA_TYPE_CATEGORIES: Record<string, string> = {
    'height': 'length',
    'weight': 'weight',
    'waist-circumference': 'length',
    'lean-body-mass': 'weight',
    'dietary-energy': 'energy',
    'protein': 'weight',
    'carbohydrates': 'weight',
    'dietary-fats': 'weight',
    'water': 'volume',
    'walking-speed': 'speed',
    'step-length': 'length',
    'basal-body-temperature': 'temperature'
  };

  /**
   * Convert a value from one unit to another
   */
  static convert(value: number, fromUnit: string, toUnit: string): number {
    if (fromUnit === toUnit) {
      return value;
    }

    const rule = this.CONVERSION_RULES.find(r => 
      r.fromUnit === fromUnit && r.toUnit === toUnit
    );

    if (!rule) {
      // Try reverse conversion
      const reverseRule = this.CONVERSION_RULES.find(r => 
        r.fromUnit === toUnit && r.toUnit === fromUnit
      );
      
      if (reverseRule) {
        if (reverseRule.formula) {
          // For complex formulas, we need specific reverse formulas
          throw new Error(`No reverse conversion formula available for ${fromUnit} to ${toUnit}`);
        }
        return value / reverseRule.factor;
      }
      
      throw new Error(`No conversion rule found for ${fromUnit} to ${toUnit}`);
    }

    if (rule.formula) {
      return rule.formula(value);
    }

    return value * rule.factor + (rule.offset || 0);
  }

  /**
   * Get the default unit for a data type in a specific unit system
   */
  static getDefaultUnit(dataType: string, unitSystem: UnitSystem): string {
    const defaults = this.DEFAULT_UNITS[dataType];
    if (!defaults) {
      return ''; // No default unit defined
    }
    return defaults[unitSystem];
  }

  /**
   * Convert health data sample to specified unit system
   */
  static convertHealthDataSample(
    sample: HealthDataSample, 
    targetSystem: UnitSystem
  ): HealthDataSample {
    const dataType = sample.dataType;
    const currentUnit = sample.unit;
    const targetUnit = this.getDefaultUnit(dataType, targetSystem);

    if (!targetUnit || !currentUnit || currentUnit === targetUnit) {
      return sample; // No conversion needed
    }

    try {
      let convertedValue: number | string | object = sample.value;

      if (typeof sample.value === 'number') {
        convertedValue = this.convert(sample.value, currentUnit, targetUnit);
        // Round to appropriate precision
        convertedValue = this.roundToPrecision(convertedValue, dataType);
      } else if (typeof sample.value === 'object' && sample.value !== null) {
        // Handle complex values like blood pressure
        convertedValue = this.convertComplexValue(sample.value, dataType, currentUnit, targetUnit);
      }

      return {
        ...sample,
        value: convertedValue,
        unit: targetUnit
      };
    } catch (error) {
      // If conversion fails, return original sample
      console.warn(`Failed to convert ${dataType} from ${currentUnit} to ${targetUnit}:`, error);
      return sample;
    }
  }

  /**
   * Convert multiple health data samples to specified unit system
   */
  static convertHealthDataSamples(
    samples: HealthDataSample[], 
    targetSystem: UnitSystem
  ): HealthDataSample[] {
    return samples.map(sample => this.convertHealthDataSample(sample, targetSystem));
  }

  /**
   * Standardize health data sample units based on data type
   */
  static standardizeHealthDataSample(
    sample: HealthDataSample,
    preferredSystem: UnitSystem = 'metric'
  ): HealthDataSample {
    return this.convertHealthDataSample(sample, preferredSystem);
  }

  /**
   * Get all supported units for a data type
   */
  static getSupportedUnits(dataType: string): string[] {
    const category = this.DATA_TYPE_CATEGORIES[dataType];
    if (!category) {
      return [];
    }

    const units = new Set<string>();
    
    this.CONVERSION_RULES.forEach(rule => {
      const fromCategory = this.getUnitCategory(rule.fromUnit);
      
      if (fromCategory === category) {
        units.add(rule.fromUnit);
        units.add(rule.toUnit);
      }
    });

    return Array.from(units);
  }

  /**
   * Check if conversion is supported between two units
   */
  static isConversionSupported(fromUnit: string, toUnit: string): boolean {
    if (fromUnit === toUnit) {
      return true;
    }

    return this.CONVERSION_RULES.some(rule => 
      (rule.fromUnit === fromUnit && rule.toUnit === toUnit) ||
      (rule.fromUnit === toUnit && rule.toUnit === fromUnit)
    );
  }

  /**
   * Get the unit system (metric/imperial) for a given unit
   */
  static getUnitSystem(unit: string): UnitSystem | null {
    const metricUnits = ['cm', 'm', 'kg', 'g', 'mL', 'L', 'celsius', 'kJ', 'kPa', 'm/s', 'km/h'];
    const imperialUnits = ['in', 'ft', 'lb', 'oz', 'fl_oz', 'cup', 'fahrenheit', 'kcal', 'psi', 'mph', 'ft/s'];

    if (metricUnits.includes(unit)) {
      return 'metric';
    } else if (imperialUnits.includes(unit)) {
      return 'imperial';
    }

    return null;
  }

  private static convertComplexValue(
    value: any,
    dataType: string,
    fromUnit: string,
    toUnit: string
  ): any {
    if (dataType === 'blood-pressure' && typeof value === 'object') {
      // Blood pressure has systolic and diastolic values
      return {
        systolic: this.convert(value.systolic || 0, fromUnit, toUnit),
        diastolic: this.convert(value.diastolic || 0, fromUnit, toUnit)
      };
    }

    if (dataType === 'sleep-stages' && typeof value === 'object') {
      // Sleep stages are in minutes, no conversion needed typically
      return value;
    }

    if (dataType === 'uv-exposure' && typeof value === 'object') {
      // UV exposure has duration that might need conversion
      const converted = { ...value };
      if (value.exposureDuration && fromUnit.includes('min') && toUnit.includes('hour')) {
        converted.exposureDuration = value.exposureDuration / 60;
      } else if (value.exposureDuration && fromUnit.includes('hour') && toUnit.includes('min')) {
        converted.exposureDuration = value.exposureDuration * 60;
      }
      return converted;
    }

    return value;
  }

  private static roundToPrecision(value: number, dataType: string): number {
    // Define precision based on data type
    const precisionMap: Record<string, number> = {
      'height': 1, // 1 decimal place
      'weight': 1,
      'bmi': 1,
      'body-fat': 1,
      'waist-circumference': 1,
      'dietary-energy': 0, // Whole numbers for calories
      'protein': 1,
      'carbohydrates': 1,
      'dietary-fats': 1,
      'water': 0, // Whole numbers for volume
      'walking-speed': 2, // 2 decimal places for speed
      'basal-body-temperature': 1
    };

    const precision = precisionMap[dataType] || 2;
    return Math.round(value * Math.pow(10, precision)) / Math.pow(10, precision);
  }

  private static getUnitCategory(unit: string): string {
    const categoryMap: Record<string, string> = {
      'cm': 'length', 'in': 'length', 'm': 'length', 'ft': 'length',
      'kg': 'weight', 'lb': 'weight', 'g': 'weight', 'oz': 'weight',
      'mL': 'volume', 'L': 'volume', 'fl_oz': 'volume', 'cup': 'volume',
      'kcal': 'energy', 'kJ': 'energy', 'cal': 'energy',
      'mmHg': 'pressure', 'kPa': 'pressure', 'psi': 'pressure',
      'm/s': 'speed', 'km/h': 'speed', 'mph': 'speed', 'ft/s': 'speed',
      'celsius': 'temperature', 'fahrenheit': 'temperature'
    };

    return categoryMap[unit] || 'unknown';
  }
}

// Data format standardizer
export class DataFormatStandardizer {
  /**
   * Standardize timestamp format across platforms
   */
  static standardizeTimestamp(timestamp: string): string {
    try {
      const date = new Date(timestamp);
      return date.toISOString();
    } catch (error) {
      console.warn('Failed to standardize timestamp:', timestamp);
      return timestamp;
    }
  }

  /**
   * Standardize source name format
   */
  static standardizeSourceName(sourceName: string): string {
    // Remove common prefixes and suffixes, normalize casing
    return sourceName
      .replace(/^(com\.|org\.|net\.)/i, '')
      .replace(/\.(app|health|fitness)$/i, '')
      .split('.')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .join(' ');
  }

  /**
   * Standardize health data sample format
   */
  static standardizeHealthDataSample(
    sample: HealthDataSample,
    options: {
      unitSystem?: UnitSystem;
      timestampFormat?: 'iso' | 'unix';
      normalizeSource?: boolean;
    } = {}
  ): HealthDataSample {
    let standardized = { ...sample };

    // Standardize timestamp
    if (options.timestampFormat === 'iso' || !options.timestampFormat) {
      standardized.timestamp = this.standardizeTimestamp(sample.timestamp);
    } else if (options.timestampFormat === 'unix') {
      standardized.timestamp = new Date(sample.timestamp).getTime().toString();
    }

    // Normalize source name
    if (options.normalizeSource && sample.source) {
      standardized.source = this.standardizeSourceName(sample.source);
    }

    // Convert units if specified
    if (options.unitSystem) {
      standardized = UnitConverter.convertHealthDataSample(standardized, options.unitSystem);
    }

    return standardized;
  }

  /**
   * Standardize multiple health data samples
   */
  static standardizeHealthDataSamples(
    samples: HealthDataSample[],
    options: {
      unitSystem?: UnitSystem;
      timestampFormat?: 'iso' | 'unix';
      normalizeSource?: boolean;
      sortByTimestamp?: boolean;
      removeDuplicates?: boolean;
    } = {}
  ): HealthDataSample[] {
    let standardized = samples.map(sample => 
      this.standardizeHealthDataSample(sample, options)
    );

    // Remove duplicates if requested
    if (options.removeDuplicates) {
      standardized = this.removeDuplicateSamples(standardized);
    }

    // Sort by timestamp if requested
    if (options.sortByTimestamp) {
      standardized.sort((a, b) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      );
    }

    return standardized;
  }

  private static removeDuplicateSamples(samples: HealthDataSample[]): HealthDataSample[] {
    const seen = new Set<string>();
    return samples.filter(sample => {
      const key = `${sample.dataType}-${sample.timestamp}-${sample.value}-${sample.source}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }
}

// Export utility functions for easy access
export const convertUnit = UnitConverter.convert.bind(UnitConverter);
export const convertToMetric = (sample: HealthDataSample) => 
  UnitConverter.convertHealthDataSample(sample, 'metric');
export const convertToImperial = (sample: HealthDataSample) => 
  UnitConverter.convertHealthDataSample(sample, 'imperial');
export const standardizeData = DataFormatStandardizer.standardizeHealthDataSample.bind(DataFormatStandardizer);