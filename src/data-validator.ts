import {
  UnifiedHealthQuery,
  BaseHealthQuery,
  BiometricQuery,
  VitalSignsQuery,
  NutritionQuery,
  SleepQuery,
  BaseHealthSample,
  PermissionsRequest
} from './definitions';
import { DetailedHealthErrorType, HealthErrorHandler, ErrorContext } from './error-handler';

/**
 * Validation result interface
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Data sanitization options
 */
export interface SanitizationOptions {
  removeOutliers?: boolean;
  normalizeUnits?: boolean;
  validateRanges?: boolean;
  removeDuplicates?: boolean;
  sortByTimestamp?: boolean;
}

/**
 * Health data value ranges for validation
 */
export const HEALTH_DATA_RANGES = {
  // Biometric ranges
  height: { min: 0.3, max: 3.0, unit: 'm' }, // 30cm to 3m
  weight: { min: 0.5, max: 1000, unit: 'kg' }, // 0.5kg to 1000kg
  bmi: { min: 5, max: 100, unit: 'kg/m²' },
  bodyFat: { min: 0, max: 100, unit: '%' },
  leanBodyMass: { min: 0.5, max: 500, unit: 'kg' },
  waistCircumference: { min: 10, max: 300, unit: 'cm' },

  // Vital signs ranges
  bloodPressureSystolic: { min: 50, max: 300, unit: 'mmHg' },
  bloodPressureDiastolic: { min: 30, max: 200, unit: 'mmHg' },
  heartRate: { min: 20, max: 300, unit: 'bpm' },
  heartRateVariability: { min: 0, max: 1000, unit: 'ms' },
  respiratoryRate: { min: 1, max: 100, unit: 'breaths/min' },
  oxygenSaturation: { min: 50, max: 100, unit: '%' },

  // Nutrition ranges (daily values)
  dietaryEnergy: { min: 0, max: 20000, unit: 'kcal' },
  protein: { min: 0, max: 1000, unit: 'g' },
  carbohydrates: { min: 0, max: 2000, unit: 'g' },
  dietaryFats: { min: 0, max: 1000, unit: 'g' },
  water: { min: 0, max: 20, unit: 'L' },

  // Sleep ranges
  sleepDuration: { min: 0, max: 24, unit: 'hours' },
  sleepEfficiency: { min: 0, max: 100, unit: '%' },

  // Clinical ranges
  bloodGlucose: { min: 20, max: 1000, unit: 'mg/dL' },
  cholesterol: { min: 50, max: 1000, unit: 'mg/dL' },

  // Environmental ranges
  uvIndex: { min: 0, max: 15, unit: 'index' },
  audioExposure: { min: 0, max: 200, unit: 'dB' },
  airQuality: { min: 0, max: 500, unit: 'AQI' }
};

/**
 * Comprehensive data validator for health queries and samples
 */
export class HealthDataValidator {
  /**
   * Validate unified health query
   */
  static validateUnifiedQuery(query: UnifiedHealthQuery): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    // Validate date range
    const dateValidation = this.validateDateRange(query.startDate, query.endDate);
    if (!dateValidation.valid) {
      result.valid = false;
      result.errors.push(...dateValidation.errors);
    }

    // Validate data types
    if (!query.dataTypes || query.dataTypes.length === 0) {
      result.valid = false;
      result.errors.push('At least one data type must be specified');
    } else {
      const invalidDataTypes = query.dataTypes.filter(dt => !this.isValidHealthPermission(dt));
      if (invalidDataTypes.length > 0) {
        result.valid = false;
        result.errors.push(`Invalid data types: ${invalidDataTypes.join(', ')}`);
      }
    }

    // Validate aggregation type
    if (query.aggregation && !['raw', 'hourly', 'daily', 'weekly', 'monthly'].includes(query.aggregation)) {
      result.valid = false;
      result.errors.push('Invalid aggregation type. Must be one of: raw, hourly, daily, weekly, monthly');
    }

    // Validate limit
    if (query.limit !== undefined) {
      if (query.limit < 1 || query.limit > 10000) {
        result.valid = false;
        result.errors.push('Limit must be between 1 and 10000');
      }
    }

    // Validate filter options
    if (query.filter) {
      const filterValidation = this.validateFilter(query.filter);
      if (!filterValidation.valid) {
        result.valid = false;
        result.errors.push(...filterValidation.errors);
      }
    }

    // Validate sort options
    if (query.sort) {
      const sortValidation = this.validateSort(query.sort);
      if (!sortValidation.valid) {
        result.valid = false;
        result.errors.push(...sortValidation.errors);
      }
    }

    return result;
  }

  /**
   * Validate biometric query
   */
  static validateBiometricQuery(query: BiometricQuery): ValidationResult {
    const result = this.validateBaseQuery(query);

    // Validate data type
    const validBiometricTypes = ['height', 'weight', 'bmi', 'body-fat', 'lean-body-mass', 'waist-circumference'];
    if (!validBiometricTypes.includes(query.dataType)) {
      result.valid = false;
      result.errors.push(`Invalid biometric data type: ${query.dataType}`);
    }

    // Validate unit
    if (query.unit && !['metric', 'imperial'].includes(query.unit)) {
      result.valid = false;
      result.errors.push('Unit must be either "metric" or "imperial"');
    }

    return result;
  }

  /**
   * Validate vital signs query
   */
  static validateVitalSignsQuery(query: VitalSignsQuery): ValidationResult {
    const result = this.validateBaseQuery(query);

    // Validate data type
    const validVitalSignsTypes = ['blood-pressure', 'heart-rate-variability', 'resting-heart-rate', 'respiratory-rate', 'oxygen-saturation'];
    if (!validVitalSignsTypes.includes(query.dataType)) {
      result.valid = false;
      result.errors.push(`Invalid vital signs data type: ${query.dataType}`);
    }

    return result;
  }

  /**
   * Validate nutrition query
   */
  static validateNutritionQuery(query: NutritionQuery): ValidationResult {
    const result = this.validateBaseQuery(query);

    // Validate data type
    const validNutritionTypes = [
      'dietary-energy', 'protein', 'carbohydrates', 'dietary-fats', 'fiber', 
      'sugar', 'sodium', 'water', 'vitamin-c', 'vitamin-d', 'calcium', 'iron'
    ];
    if (!validNutritionTypes.includes(query.dataType)) {
      result.valid = false;
      result.errors.push(`Invalid nutrition data type: ${query.dataType}`);
    }

    // Validate meal type
    if (query.mealType && !['breakfast', 'lunch', 'dinner', 'snack'].includes(query.mealType)) {
      result.valid = false;
      result.errors.push('Invalid meal type. Must be one of: breakfast, lunch, dinner, snack');
    }

    return result;
  }

  /**
   * Validate sleep query
   */
  static validateSleepQuery(query: SleepQuery): ValidationResult {
    const result = this.validateBaseQuery(query);

    // Validate data type
    const validSleepTypes = ['sleep-analysis', 'sleep-stages', 'time-in-bed'];
    if (!validSleepTypes.includes(query.dataType)) {
      result.valid = false;
      result.errors.push(`Invalid sleep data type: ${query.dataType}`);
    }

    return result;
  }

  /**
   * Validate permissions request
   */
  static validatePermissionsRequest(request: PermissionsRequest): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    // Must have either permissions or categories
    if ((!request.permissions || request.permissions.length === 0) && 
        (!request.categories || request.categories.length === 0)) {
      result.valid = false;
      result.errors.push('Must specify either permissions or categories');
      return result;
    }

    // Validate individual permissions
    if (request.permissions) {
      const invalidPermissions = request.permissions.filter(p => !this.isValidHealthPermission(p));
      if (invalidPermissions.length > 0) {
        result.valid = false;
        result.errors.push(`Invalid permissions: ${invalidPermissions.join(', ')}`);
      }
    }

    // Validate categories
    if (request.categories) {
      const validCategories = ['activity', 'biometric', 'vital-signs', 'nutrition', 'sleep', 'reproductive', 'clinical', 'mobility', 'environmental'];
      const invalidCategories = request.categories.filter(c => !validCategories.includes(c));
      if (invalidCategories.length > 0) {
        result.valid = false;
        result.errors.push(`Invalid categories: ${invalidCategories.join(', ')}`);
      }
    }

    return result;
  }

  /**
   * Validate base health query
   */
  private static validateBaseQuery(query: BaseHealthQuery): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    // Validate date range
    const dateValidation = this.validateDateRange(query.startDate, query.endDate);
    if (!dateValidation.valid) {
      result.valid = false;
      result.errors.push(...dateValidation.errors);
    }

    // Validate limit
    if (query.limit !== undefined) {
      if (query.limit < 1 || query.limit > 10000) {
        result.valid = false;
        result.errors.push('Limit must be between 1 and 10000');
      }
    }

    return result;
  }

  /**
   * Validate date range
   */
  private static validateDateRange(startDate: string, endDate: string): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    // Check if dates are valid ISO strings
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime())) {
      result.valid = false;
      result.errors.push('Invalid start date format. Use ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ)');
    }

    if (isNaN(end.getTime())) {
      result.valid = false;
      result.errors.push('Invalid end date format. Use ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ)');
    }

    if (result.valid) {
      // Check if start date is before end date
      if (start >= end) {
        result.valid = false;
        result.errors.push('Start date must be before end date');
      }

      // Check if date range is reasonable (not more than 10 years)
      const maxRangeMs = 10 * 365 * 24 * 60 * 60 * 1000; // 10 years in milliseconds
      if (end.getTime() - start.getTime() > maxRangeMs) {
        result.warnings.push('Date range exceeds 10 years. This may result in large datasets and slower performance.');
      }

      // Check if dates are in the future
      const now = new Date();
      if (start > now) {
        result.warnings.push('Start date is in the future');
      }
      if (end > now) {
        result.warnings.push('End date is in the future');
      }
    }

    return result;
  }

  /**
   * Validate filter options
   */
  private static validateFilter(filter: any): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    if (filter.minValue !== undefined && filter.maxValue !== undefined) {
      if (filter.minValue >= filter.maxValue) {
        result.valid = false;
        result.errors.push('minValue must be less than maxValue');
      }
    }

    if (filter.dataQuality && !['high', 'medium', 'low'].includes(filter.dataQuality)) {
      result.valid = false;
      result.errors.push('dataQuality must be one of: high, medium, low');
    }

    return result;
  }

  /**
   * Validate sort options
   */
  private static validateSort(sort: any): ValidationResult {
    const result: ValidationResult = { valid: true, errors: [], warnings: [] };

    const validFields = ['timestamp', 'value', 'source', 'dataType'];
    if (!validFields.includes(sort.field)) {
      result.valid = false;
      result.errors.push(`Invalid sort field: ${sort.field}. Must be one of: ${validFields.join(', ')}`);
    }

    if (!['asc', 'desc'].includes(sort.order)) {
      result.valid = false;
      result.errors.push('Sort order must be either "asc" or "desc"');
    }

    return result;
  }

  /**
   * Check if health permission is valid
   */
  private static isValidHealthPermission(permission: string): boolean {
    const validPermissions = [
      // Existing permissions
      'READ_STEPS', 'READ_WORKOUTS', 'READ_ACTIVE_CALORIES', 'READ_TOTAL_CALORIES', 'READ_DISTANCE', 'READ_HEART_RATE', 'READ_ROUTE', 'READ_MINDFULNESS',
      // Biometric permissions
      'READ_HEIGHT', 'READ_WEIGHT', 'READ_BMI', 'READ_BODY_FAT', 'READ_LEAN_BODY_MASS', 'READ_WAIST_CIRCUMFERENCE',
      // Vital signs permissions
      'READ_BLOOD_PRESSURE', 'READ_HEART_RATE_VARIABILITY', 'READ_RESTING_HEART_RATE', 'READ_RESPIRATORY_RATE', 'READ_OXYGEN_SATURATION',
      // Nutrition permissions
      'READ_DIETARY_ENERGY', 'READ_PROTEIN', 'READ_CARBOHYDRATES', 'READ_DIETARY_FATS', 'READ_FIBER', 'READ_SUGAR', 'READ_SODIUM', 'READ_WATER', 'READ_VITAMIN_C', 'READ_VITAMIN_D', 'READ_CALCIUM', 'READ_IRON',
      // Sleep permissions
      'READ_SLEEP_ANALYSIS', 'READ_SLEEP_STAGES', 'READ_TIME_IN_BED', 'READ_SLEEP_HEART_RATE', 'READ_SLEEP_RESPIRATORY_RATE',
      // Reproductive health permissions
      'READ_MENSTRUAL_FLOW', 'READ_OVULATION_TEST', 'READ_BASAL_BODY_TEMPERATURE', 'READ_CERVICAL_MUCUS_QUALITY', 'READ_PREGNANCY',
      // Clinical permissions
      'READ_BLOOD_GLUCOSE', 'READ_CHOLESTEROL', 'READ_LAB_RESULTS', 'READ_MEDICAL_RECORDS', 'READ_MEDICAL_PROCEDURES', 'READ_MEDICATIONS',
      // Mobility permissions
      'READ_WALKING_SPEED', 'READ_STEP_LENGTH', 'READ_DOUBLE_SUPPORT_TIME', 'READ_WALKING_ASYMMETRY', 'READ_WHEELCHAIR_USE',
      // Environmental permissions
      'READ_UV_EXPOSURE', 'READ_AUDIO_EXPOSURE', 'READ_NOISE_LEVELS', 'READ_AIR_QUALITY'
    ];

    return validPermissions.includes(permission);
  }
}

/**
 * Health data sanitizer for ensuring data integrity
 */
export class HealthDataSanitizer {
  /**
   * Sanitize health data samples
   */
  static sanitizeHealthData<T extends BaseHealthSample>(
    samples: T[],
    dataType: string,
    options: SanitizationOptions = {}
  ): T[] {
    let sanitized = [...samples];

    // Remove duplicates
    if (options.removeDuplicates !== false) {
      sanitized = this.removeDuplicates(sanitized);
    }

    // Sort by timestamp
    if (options.sortByTimestamp !== false) {
      sanitized = this.sortByTimestamp(sanitized);
    }

    // Validate ranges
    if (options.validateRanges !== false) {
      sanitized = this.validateValueRanges(sanitized, dataType);
    }

    // Remove outliers
    if (options.removeOutliers) {
      sanitized = this.removeOutliers(sanitized);
    }

    return sanitized;
  }

  /**
   * Remove duplicate samples based on timestamp and source
   */
  private static removeDuplicates<T extends BaseHealthSample>(samples: T[]): T[] {
    const seen = new Set<string>();
    return samples.filter(sample => {
      const key = `${sample.timestamp}-${sample.source}-${JSON.stringify(sample)}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  /**
   * Sort samples by timestamp
   */
  private static sortByTimestamp<T extends BaseHealthSample>(samples: T[]): T[] {
    return samples.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  }

  /**
   * Validate value ranges and remove invalid samples
   */
  private static validateValueRanges<T extends BaseHealthSample>(samples: T[], dataType: string): T[] {
    const range = this.getDataTypeRange(dataType);
    if (!range) {
      return samples; // No validation range defined for this data type
    }

    return samples.filter(sample => {
      const value = this.extractNumericValue(sample);
      if (value === null) {
        return true; // Keep non-numeric values
      }

      return value >= range.min && value <= range.max;
    });
  }

  /**
   * Remove statistical outliers using IQR method
   */
  private static removeOutliers<T extends BaseHealthSample>(samples: T[]): T[] {
    const values = samples
      .map(sample => this.extractNumericValue(sample))
      .filter(value => value !== null) as number[];

    if (values.length < 4) {
      return samples; // Need at least 4 values for outlier detection
    }

    values.sort((a, b) => a - b);
    
    const q1Index = Math.floor(values.length * 0.25);
    const q3Index = Math.floor(values.length * 0.75);
    const q1 = values[q1Index];
    const q3 = values[q3Index];
    const iqr = q3 - q1;
    
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    return samples.filter(sample => {
      const value = this.extractNumericValue(sample);
      if (value === null) {
        return true; // Keep non-numeric values
      }
      return value >= lowerBound && value <= upperBound;
    });
  }

  /**
   * Extract numeric value from health sample
   */
  private static extractNumericValue(sample: BaseHealthSample): number | null {
    const sampleWithValue = sample as any;
    if ('value' in sampleWithValue && typeof sampleWithValue.value === 'number') {
      return sampleWithValue.value;
    }
    return null;
  }

  /**
   * Get validation range for data type
   */
  private static getDataTypeRange(dataType: string): { min: number; max: number } | null {
    const normalizedType = dataType.toLowerCase().replace(/[_-]/g, '');
    
    for (const [key, range] of Object.entries(HEALTH_DATA_RANGES)) {
      if (normalizedType.includes(key.toLowerCase())) {
        return { min: range.min, max: range.max };
      }
    }
    
    return null;
  }

  /**
   * Sanitize query parameters
   */
  static sanitizeQueryParameters(params: Record<string, any>): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(params)) {
      if (value === null || value === undefined) {
        continue; // Skip null/undefined values
      }

      switch (key) {
        case 'startDate':
        case 'endDate':
          // Ensure dates are valid ISO strings
          const date = new Date(value);
          if (!isNaN(date.getTime())) {
            sanitized[key] = date.toISOString();
          }
          break;

        case 'limit':
          // Ensure limit is a positive integer within bounds
          const limit = parseInt(value, 10);
          if (!isNaN(limit) && limit > 0 && limit <= 10000) {
            sanitized[key] = limit;
          }
          break;

        case 'dataTypes':
          // Ensure data types are valid
          if (Array.isArray(value)) {
            const validTypes = value.filter(type => 
              typeof type === 'string' && HealthDataValidator['isValidHealthPermission'](type)
            );
            if (validTypes.length > 0) {
              sanitized[key] = validTypes;
            }
          }
          break;

        default:
          // For other parameters, perform basic sanitization
          if (typeof value === 'string') {
            sanitized[key] = value.trim();
          } else {
            sanitized[key] = value;
          }
      }
    }

    return sanitized;
  }
}

/**
 * Input validation utilities
 */
export class InputValidator {
  /**
   * Validate and sanitize any health query input
   */
  static validateAndSanitizeQuery<T extends BaseHealthQuery>(
    query: T,
    queryType: string,
    context?: ErrorContext
  ): T {
    let validation: ValidationResult;

    // Validate based on query type
    switch (queryType) {
      case 'unified':
        validation = HealthDataValidator.validateUnifiedQuery(query as any);
        break;
      case 'biometric':
        validation = HealthDataValidator.validateBiometricQuery(query as any);
        break;
      case 'vital-signs':
        validation = HealthDataValidator.validateVitalSignsQuery(query as any);
        break;
      case 'nutrition':
        validation = HealthDataValidator.validateNutritionQuery(query as any);
        break;
      case 'sleep':
        validation = HealthDataValidator.validateSleepQuery(query as any);
        break;
      default:
        validation = HealthDataValidator['validateBaseQuery'](query);
    }

    // Throw error if validation fails
    if (!validation.valid) {
      throw HealthErrorHandler.createError(
        DetailedHealthErrorType.INVALID_PARAMETERS,
        `Query validation failed: ${validation.errors.join(', ')}`,
        context
      );
    }

    // Log warnings if any
    if (validation.warnings.length > 0) {
      console.warn('[HealthPlugin Validation]', validation.warnings);
    }

    // Sanitize query parameters
    const sanitizedParams = HealthDataSanitizer.sanitizeQueryParameters(query as any);
    
    return { ...query, ...sanitizedParams };
  }

  /**
   * Validate permissions request
   */
  static validatePermissionsRequest(
    request: PermissionsRequest,
    context?: ErrorContext
  ): PermissionsRequest {
    const validation = HealthDataValidator.validatePermissionsRequest(request);

    if (!validation.valid) {
      throw HealthErrorHandler.createError(
        DetailedHealthErrorType.INVALID_PARAMETERS,
        `Permissions request validation failed: ${validation.errors.join(', ')}`,
        context
      );
    }

    return request;
  }
}