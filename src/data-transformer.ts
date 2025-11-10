/**
 * Data transformation and normalization layer for cross-platform health data
 * Provides unified interfaces for converting between platform-specific formats and standardized types
 */

import {
  HealthDataSample,
  BaseHealthSample
} from './definitions';
import { UnitSystem } from './unit-converter';

// Platform-specific data types
export interface IOSHealthKitSample {
  startDate: string;
  endDate: string;
  value?: number | string | object;
  metadata?: { [key: string]: any };
  sourceRevision?: {
    source: {
      name: string;
      bundleIdentifier: string;
    };
    version?: string;
  };
  device?: {
    name: string;
    model: string;
    hardwareVersion?: string;
    softwareVersion?: string;
  };
  uuid?: string;
}

export interface AndroidHealthConnectRecord {
  startTime: string;
  endTime: string;
  value?: number | string | object;
  metadata?: {
    id: string;
    clientRecordId?: string;
    clientRecordVersion?: number;
    lastModifiedTime: string;
    dataOrigin: {
      packageName: string;
    };
  };
  zoneOffset?: string;
}

// Data transformer interface
export interface DataTransformer {
  /**
   * Transform platform-specific data to unified format
   */
  transformToUnified(
    platformData: IOSHealthKitSample | AndroidHealthConnectRecord,
    dataType: string,
    platform: 'ios' | 'android',
    options?: TransformationOptions
  ): HealthDataSample;

  /**
   * Transform unified data to platform-specific format
   */
  transformFromUnified(
    unifiedData: HealthDataSample,
    platform: 'ios' | 'android',
    options?: TransformationOptions
  ): IOSHealthKitSample | AndroidHealthConnectRecord;

  /**
   * Validate transformed data integrity
   */
  validateTransformation(
    original: any,
    transformed: any,
    dataType: string
  ): boolean;
}

// Transformation options
export interface TransformationOptions {
  targetUnitSystem?: UnitSystem;
  standardizeFormat?: boolean;
  normalizeSource?: boolean;
  validateData?: boolean;
}

// iOS HealthKit data transformer
export class IOSHealthKitTransformer implements DataTransformer {
  private static readonly IOS_HEALTHKIT_TYPES: Record<string, string> = {
    // Biometric types
    'height': 'HKQuantityTypeIdentifierHeight',
    'weight': 'HKQuantityTypeIdentifierBodyMass',
    'bmi': 'HKQuantityTypeIdentifierBodyMassIndex',
    'body-fat': 'HKQuantityTypeIdentifierBodyFatPercentage',
    'lean-body-mass': 'HKQuantityTypeIdentifierLeanBodyMass',
    'waist-circumference': 'HKQuantityTypeIdentifierWaistCircumference',
    
    // Vital signs types
    'blood-pressure-systolic': 'HKQuantityTypeIdentifierBloodPressureSystolic',
    'blood-pressure-diastolic': 'HKQuantityTypeIdentifierBloodPressureDiastolic',
    'heart-rate-variability': 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN',
    'resting-heart-rate': 'HKQuantityTypeIdentifierRestingHeartRate',
    'respiratory-rate': 'HKQuantityTypeIdentifierRespiratoryRate',
    'oxygen-saturation': 'HKQuantityTypeIdentifierOxygenSaturation',
    
    // Nutrition types
    'dietary-energy': 'HKQuantityTypeIdentifierDietaryEnergyConsumed',
    'protein': 'HKQuantityTypeIdentifierDietaryProtein',
    'carbohydrates': 'HKQuantityTypeIdentifierDietaryCarbohydrates',
    'dietary-fats': 'HKQuantityTypeIdentifierDietaryFatTotal',
    'water': 'HKQuantityTypeIdentifierDietaryWater',
    
    // Sleep types
    'sleep-analysis': 'HKCategoryTypeIdentifierSleepAnalysis',
    'time-in-bed': 'HKCategoryTypeIdentifierSleepAnalysis',
    
    // Reproductive health types
    'menstrual-flow': 'HKCategoryTypeIdentifierMenstrualFlow',
    'ovulation-test': 'HKCategoryTypeIdentifierOvulationTestResult',
    'basal-body-temperature': 'HKQuantityTypeIdentifierBasalBodyTemperature',
    'cervical-mucus-quality': 'HKCategoryTypeIdentifierCervicalMucusQuality',
    
    // Clinical types
    'blood-glucose': 'HKQuantityTypeIdentifierBloodGlucose',
    'cholesterol': 'HKQuantityTypeIdentifierBloodGlucose', // Placeholder - HealthKit has separate cholesterol types
    
    // Mobility types
    'walking-speed': 'HKQuantityTypeIdentifierWalkingSpeed',
    'step-length': 'HKQuantityTypeIdentifierStepLength',
    'walking-asymmetry': 'HKQuantityTypeIdentifierWalkingAsymmetryPercentage',
    
    // Environmental types
    'uv-exposure': 'HKQuantityTypeIdentifierUVExposure',
    'audio-exposure': 'HKQuantityTypeIdentifierEnvironmentalAudioExposure'
  };

  transformToUnified(
    platformData: IOSHealthKitSample,
    dataType: string,
    platform: 'ios',
    options: TransformationOptions = {}
  ): HealthDataSample {
    const baseData: BaseHealthSample = {
      timestamp: platformData.startDate,
      source: platformData.sourceRevision?.source.name || 'Unknown',
      sourceBundleId: platformData.sourceRevision?.source.bundleIdentifier,
      device: platformData.device ? 
        `${platformData.device.name} ${platformData.device.model}` : undefined
    };

    // Transform based on data type category
    if (this.isBiometricType(dataType)) {
      return this.transformBiometricData(platformData, dataType, baseData);
    } else if (this.isVitalSignsType(dataType)) {
      return this.transformVitalSignsData(platformData, dataType, baseData);
    } else if (this.isNutritionType(dataType)) {
      return this.transformNutritionData(platformData, dataType, baseData);
    } else if (this.isSleepType(dataType)) {
      return this.transformSleepData(platformData, dataType, baseData);
    } else if (this.isReproductiveType(dataType)) {
      return this.transformReproductiveData(platformData, dataType, baseData);
    } else if (this.isClinicalType(dataType)) {
      return this.transformClinicalData(platformData, dataType, baseData);
    } else if (this.isMobilityType(dataType)) {
      return this.transformMobilityData(platformData, dataType, baseData);
    } else if (this.isEnvironmentalType(dataType)) {
      return this.transformEnvironmentalData(platformData, dataType, baseData);
    }

    // Default transformation for unknown types
    return {
      ...baseData,
      dataType,
      value: platformData.value || 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  transformFromUnified(
    unifiedData: HealthDataSample,
    platform: 'ios',
    options: TransformationOptions = {}
  ): IOSHealthKitSample {
    return {
      startDate: unifiedData.timestamp,
      endDate: unifiedData.timestamp,
      value: unifiedData.value,
      sourceRevision: {
        source: {
          name: unifiedData.source,
          bundleIdentifier: unifiedData.sourceBundleId || 'unknown'
        }
      },
      metadata: {
        dataType: unifiedData.dataType,
        unit: unifiedData.unit
      }
    };
  }

  validateTransformation(original: IOSHealthKitSample, transformed: HealthDataSample, dataType: string): boolean {
    // Basic validation checks
    if (!transformed.timestamp || !transformed.source) {
      return false;
    }

    // Validate timestamp consistency
    if (new Date(original.startDate).getTime() !== new Date(transformed.timestamp).getTime()) {
      return false;
    }

    // Validate value consistency for numeric types
    if (typeof original.value === 'number' && typeof transformed.value === 'number') {
      if (Math.abs(original.value - transformed.value) > 0.001) {
        return false;
      }
    }

    return true;
  }

  private transformBiometricData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    const value = typeof platformData.value === 'number' ? platformData.value : 0;
    const unit = this.extractUnit(platformData, dataType);

    return {
      ...baseData,
      dataType,
      value,
      unit
    };
  }

  private transformVitalSignsData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (dataType === 'blood-pressure') {
      // Blood pressure requires special handling for systolic/diastolic
      const metadata = platformData.metadata || {};
      return {
        ...baseData,
        dataType,
        value: {
          systolic: metadata.systolic || 0,
          diastolic: metadata.diastolic || 0
        },
        unit: 'mmHg'
      };
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformNutritionData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    const metadata = platformData.metadata || {};
    
    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformSleepData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    const metadata = platformData.metadata || {};
    
    if (dataType === 'sleep-stages') {
      return {
        ...baseData,
        dataType,
        value: {
          stages: metadata.stages || {},
          totalSleepTime: metadata.totalSleepTime || 0,
          timeInBed: metadata.timeInBed || 0
        },
        unit: 'minutes'
      };
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformReproductiveData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    return {
      ...baseData,
      dataType,
      value: platformData.value || '',
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformClinicalData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    const metadata = platformData.metadata || {};
    
    if (dataType === 'lab-results') {
      return {
        ...baseData,
        dataType,
        value: {
          testName: metadata.testName || 'Unknown',
          value: typeof platformData.value === 'number' ? platformData.value : 0,
          referenceRange: metadata.referenceRange,
          status: metadata.status || 'normal'
        },
        unit: this.extractUnit(platformData, dataType)
      };
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformMobilityData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformEnvironmentalData(
    platformData: IOSHealthKitSample,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    const metadata = platformData.metadata || {};
    
    if (dataType === 'uv-exposure') {
      return {
        ...baseData,
        dataType,
        value: {
          uvIndex: typeof platformData.value === 'number' ? platformData.value : 0,
          exposureDuration: metadata.duration || 0,
          location: metadata.location
        },
        unit: 'UV Index'
      };
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private extractUnit(platformData: IOSHealthKitSample, dataType: string): string {
    // Extract unit from metadata or use default based on data type
    const metadata = platformData.metadata || {};
    if (metadata.unit) {
      return metadata.unit;
    }

    // Default units for different data types
    const defaultUnits: Record<string, string> = {
      'height': 'cm',
      'weight': 'kg',
      'bmi': 'kg/m²',
      'body-fat': '%',
      'lean-body-mass': 'kg',
      'waist-circumference': 'cm',
      'blood-pressure': 'mmHg',
      'heart-rate-variability': 'ms',
      'resting-heart-rate': 'bpm',
      'respiratory-rate': 'breaths/min',
      'oxygen-saturation': '%',
      'dietary-energy': 'kcal',
      'protein': 'g',
      'carbohydrates': 'g',
      'dietary-fats': 'g',
      'water': 'mL',
      'blood-glucose': 'mg/dL',
      'walking-speed': 'm/s',
      'step-length': 'cm',
      'walking-asymmetry': '%',
      'uv-exposure': 'UV Index',
      'audio-exposure': 'dB'
    };

    return defaultUnits[dataType] || '';
  }

  private isBiometricType(dataType: string): boolean {
    return ['height', 'weight', 'bmi', 'body-fat', 'lean-body-mass', 'waist-circumference'].includes(dataType);
  }

  private isVitalSignsType(dataType: string): boolean {
    return ['blood-pressure', 'heart-rate-variability', 'resting-heart-rate', 'respiratory-rate', 'oxygen-saturation'].includes(dataType);
  }

  private isNutritionType(dataType: string): boolean {
    return ['dietary-energy', 'protein', 'carbohydrates', 'dietary-fats', 'fiber', 'sugar', 'sodium', 'water'].includes(dataType);
  }

  private isSleepType(dataType: string): boolean {
    return ['sleep-analysis', 'sleep-stages', 'time-in-bed'].includes(dataType);
  }

  private isReproductiveType(dataType: string): boolean {
    return ['menstrual-flow', 'ovulation-test', 'basal-body-temperature', 'cervical-mucus-quality'].includes(dataType);
  }

  private isClinicalType(dataType: string): boolean {
    return ['blood-glucose', 'cholesterol', 'lab-results', 'medical-records'].includes(dataType);
  }

  private isMobilityType(dataType: string): boolean {
    return ['walking-speed', 'step-length', 'walking-asymmetry', 'wheelchair-use'].includes(dataType);
  }

  private isEnvironmentalType(dataType: string): boolean {
    return ['uv-exposure', 'audio-exposure', 'noise-levels', 'air-quality'].includes(dataType);
  }
}

// Android Health Connect data transformer
export class AndroidHealthConnectTransformer implements DataTransformer {
  private static readonly ANDROID_HEALTH_CONNECT_TYPES: Record<string, string> = {
    // Biometric types
    'height': 'HeightRecord',
    'weight': 'WeightRecord',
    'body-fat': 'BodyFatRecord',
    'lean-body-mass': 'LeanBodyMassRecord',
    
    // Vital signs types
    'blood-pressure': 'BloodPressureRecord',
    'heart-rate-variability': 'HeartRateVariabilityRmssdRecord',
    'resting-heart-rate': 'RestingHeartRateRecord',
    'respiratory-rate': 'RespiratoryRateRecord',
    'oxygen-saturation': 'OxygenSaturationRecord',
    
    // Nutrition types
    'dietary-energy': 'TotalCaloriesBurnedRecord',
    'nutrition': 'NutritionRecord',
    'water': 'HydrationRecord',
    
    // Sleep types
    'sleep-analysis': 'SleepSessionRecord',
    'sleep-stages': 'SleepStageRecord',
    
    // Reproductive health types
    'menstrual-flow': 'MenstruationFlowRecord',
    'ovulation-test': 'OvulationTestRecord',
    'basal-body-temperature': 'BasalBodyTemperatureRecord',
    
    // Clinical types
    'blood-glucose': 'BloodGlucoseRecord',
    
    // Mobility types
    'walking-speed': 'SpeedRecord',
    'step-length': 'StepsCadenceRecord',
    
    // Environmental types - Health Connect has limited environmental data support
    'audio-exposure': 'HeartRateRecord' // Placeholder - limited support
  };

  transformToUnified(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    platform: 'android'
  ): HealthDataSample {
    const baseData: BaseHealthSample = {
      timestamp: platformData.startTime,
      source: platformData.metadata?.dataOrigin.packageName || 'Unknown',
      sourceBundleId: platformData.metadata?.dataOrigin.packageName,
      device: undefined // Health Connect doesn't provide device info directly
    };

    // Transform based on data type category
    if (this.isBiometricType(dataType)) {
      return this.transformBiometricData(platformData, dataType, baseData);
    } else if (this.isVitalSignsType(dataType)) {
      return this.transformVitalSignsData(platformData, dataType, baseData);
    } else if (this.isNutritionType(dataType)) {
      return this.transformNutritionData(platformData, dataType, baseData);
    } else if (this.isSleepType(dataType)) {
      return this.transformSleepData(platformData, dataType, baseData);
    } else if (this.isReproductiveType(dataType)) {
      return this.transformReproductiveData(platformData, dataType, baseData);
    } else if (this.isClinicalType(dataType)) {
      return this.transformClinicalData(platformData, dataType, baseData);
    } else if (this.isMobilityType(dataType)) {
      return this.transformMobilityData(platformData, dataType, baseData);
    } else if (this.isEnvironmentalType(dataType)) {
      return this.transformEnvironmentalData(platformData, dataType, baseData);
    }

    // Default transformation for unknown types
    return {
      ...baseData,
      dataType,
      value: platformData.value || 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  transformFromUnified(
    unifiedData: HealthDataSample,
    platform: 'android'
  ): AndroidHealthConnectRecord {
    return {
      startTime: unifiedData.timestamp,
      endTime: unifiedData.timestamp,
      value: unifiedData.value,
      metadata: {
        id: `unified_${Date.now()}`,
        lastModifiedTime: new Date().toISOString(),
        dataOrigin: {
          packageName: unifiedData.sourceBundleId || 'unknown'
        }
      }
    };
  }

  validateTransformation(original: AndroidHealthConnectRecord, transformed: HealthDataSample, dataType: string): boolean {
    // Basic validation checks
    if (!transformed.timestamp || !transformed.source) {
      return false;
    }

    // Validate timestamp consistency
    if (new Date(original.startTime).getTime() !== new Date(transformed.timestamp).getTime()) {
      return false;
    }

    // Validate value consistency for numeric types
    if (typeof original.value === 'number' && typeof transformed.value === 'number') {
      if (Math.abs(original.value - transformed.value) > 0.001) {
        return false;
      }
    }

    return true;
  }

  private transformBiometricData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    let value = 0;
    let unit = '';

    // Handle different Android Health Connect record structures
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'height' && recordValue.height) {
        value = recordValue.height.inMeters || 0;
        unit = 'm';
      } else if (dataType === 'weight' && recordValue.weight) {
        value = recordValue.weight.inKilograms || 0;
        unit = 'kg';
      } else if (dataType === 'body-fat' && recordValue.percentage) {
        value = recordValue.percentage || 0;
        unit = '%';
      } else if (dataType === 'lean-body-mass' && recordValue.mass) {
        value = recordValue.mass.inKilograms || 0;
        unit = 'kg';
      }
    } else if (typeof platformData.value === 'number') {
      value = platformData.value;
      unit = this.extractUnit(platformData, dataType);
    }

    return {
      ...baseData,
      dataType,
      value,
      unit
    };
  }

  private transformVitalSignsData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (dataType === 'blood-pressure' && typeof platformData.value === 'object') {
      const recordValue = platformData.value as any;
      return {
        ...baseData,
        dataType,
        value: {
          systolic: recordValue.systolic?.inMillimetersOfMercury || 0,
          diastolic: recordValue.diastolic?.inMillimetersOfMercury || 0
        },
        unit: 'mmHg'
      };
    }

    if (dataType === 'heart-rate-variability' && typeof platformData.value === 'object') {
      const recordValue = platformData.value as any;
      return {
        ...baseData,
        dataType,
        value: recordValue.heartRateVariabilityMillis || 0,
        unit: 'ms'
      };
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformNutritionData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'water' && recordValue.volume) {
        return {
          ...baseData,
          dataType,
          value: recordValue.volume.inLiters || 0,
          unit: 'L'
        };
      }
      
      if (dataType === 'nutrition' && recordValue.nutrients) {
        return {
          ...baseData,
          dataType,
          value: recordValue.nutrients,
          unit: 'various'
        };
      }
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformSleepData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'sleep-analysis' && recordValue.stages) {
        return {
          ...baseData,
          dataType,
          value: {
            stages: recordValue.stages,
            totalSleepTime: recordValue.totalSleepTime || 0,
            timeInBed: recordValue.timeInBed || 0
          },
          unit: 'minutes'
        };
      }
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformReproductiveData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'menstrual-flow' && recordValue.flow) {
        return {
          ...baseData,
          dataType,
          value: recordValue.flow,
          unit: ''
        };
      }
      
      if (dataType === 'basal-body-temperature' && recordValue.temperature) {
        return {
          ...baseData,
          dataType,
          value: recordValue.temperature.inCelsius || 0,
          unit: '°C'
        };
      }
    }

    return {
      ...baseData,
      dataType,
      value: platformData.value || '',
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformClinicalData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'blood-glucose' && recordValue.level) {
        return {
          ...baseData,
          dataType,
          value: recordValue.level.inMilligramsPerDeciliter || 0,
          unit: 'mg/dL'
        };
      }
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformMobilityData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    if (typeof platformData.value === 'object' && platformData.value !== null) {
      const recordValue = platformData.value as any;
      
      if (dataType === 'walking-speed' && recordValue.speed) {
        return {
          ...baseData,
          dataType,
          value: recordValue.speed.inMetersPerSecond || 0,
          unit: 'm/s'
        };
      }
    }

    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private transformEnvironmentalData(
    platformData: AndroidHealthConnectRecord,
    dataType: string,
    baseData: BaseHealthSample
  ): HealthDataSample {
    // Android Health Connect has limited environmental data support
    return {
      ...baseData,
      dataType,
      value: typeof platformData.value === 'number' ? platformData.value : 0,
      unit: this.extractUnit(platformData, dataType)
    };
  }

  private extractUnit(platformData: AndroidHealthConnectRecord, dataType: string): string {
    // Default units for different data types in Android Health Connect
    const defaultUnits: Record<string, string> = {
      'height': 'm',
      'weight': 'kg',
      'body-fat': '%',
      'lean-body-mass': 'kg',
      'blood-pressure': 'mmHg',
      'heart-rate-variability': 'ms',
      'resting-heart-rate': 'bpm',
      'respiratory-rate': 'breaths/min',
      'oxygen-saturation': '%',
      'dietary-energy': 'kcal',
      'water': 'L',
      'blood-glucose': 'mg/dL',
      'walking-speed': 'm/s'
    };

    return defaultUnits[dataType] || '';
  }

  private isBiometricType(dataType: string): boolean {
    return ['height', 'weight', 'bmi', 'body-fat', 'lean-body-mass', 'waist-circumference'].includes(dataType);
  }

  private isVitalSignsType(dataType: string): boolean {
    return ['blood-pressure', 'heart-rate-variability', 'resting-heart-rate', 'respiratory-rate', 'oxygen-saturation'].includes(dataType);
  }

  private isNutritionType(dataType: string): boolean {
    return ['dietary-energy', 'protein', 'carbohydrates', 'dietary-fats', 'fiber', 'sugar', 'sodium', 'water'].includes(dataType);
  }

  private isSleepType(dataType: string): boolean {
    return ['sleep-analysis', 'sleep-stages', 'time-in-bed'].includes(dataType);
  }

  private isReproductiveType(dataType: string): boolean {
    return ['menstrual-flow', 'ovulation-test', 'basal-body-temperature', 'cervical-mucus-quality'].includes(dataType);
  }

  private isClinicalType(dataType: string): boolean {
    return ['blood-glucose', 'cholesterol', 'lab-results', 'medical-records'].includes(dataType);
  }

  private isMobilityType(dataType: string): boolean {
    return ['walking-speed', 'step-length', 'walking-asymmetry', 'wheelchair-use'].includes(dataType);
  }

  private isEnvironmentalType(dataType: string): boolean {
    return ['uv-exposure', 'audio-exposure', 'noise-levels', 'air-quality'].includes(dataType);
  }
}

// Unified data transformer factory
export class DataTransformerFactory {
  private static iosTransformer: IOSHealthKitTransformer | null = null;
  private static androidTransformer: AndroidHealthConnectTransformer | null = null;

  static getTransformer(platform: 'ios' | 'android'): DataTransformer {
    if (platform === 'ios') {
      if (!this.iosTransformer) {
        this.iosTransformer = new IOSHealthKitTransformer();
      }
      return this.iosTransformer;
    } else {
      if (!this.androidTransformer) {
        this.androidTransformer = new AndroidHealthConnectTransformer();
      }
      return this.androidTransformer;
    }
  }

  /**
   * Transform platform-specific data to unified format
   */
  static transformToUnified(
    platformData: IOSHealthKitSample | AndroidHealthConnectRecord,
    dataType: string,
    platform: 'ios' | 'android'
  ): HealthDataSample {
    const transformer = this.getTransformer(platform);
    return transformer.transformToUnified(platformData, dataType, platform);
  }

  /**
   * Transform unified data to platform-specific format
   */
  static transformFromUnified(
    unifiedData: HealthDataSample,
    platform: 'ios' | 'android'
  ): IOSHealthKitSample | AndroidHealthConnectRecord {
    const transformer = this.getTransformer(platform);
    return transformer.transformFromUnified(unifiedData, platform);
  }

  /**
   * Validate transformation integrity
   */
  static validateTransformation(
    original: IOSHealthKitSample | AndroidHealthConnectRecord,
    transformed: HealthDataSample,
    dataType: string,
    platform: 'ios' | 'android'
  ): boolean {
    const transformer = this.getTransformer(platform);
    return transformer.validateTransformation(original, transformed, dataType);
  }
}