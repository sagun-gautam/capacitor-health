export interface HealthPlugin {
  /**
   * Checks if health API is available.
   * Android: If false is returned, the Google Health Connect app is probably not installed.
   * See showHealthConnectInPlayStore()
   *
   */
  isHealthAvailable(): Promise<{ available: boolean }>;

  /**
   * Returns for each given permission, if it was granted by the underlying health API.
   * Supports both individual permissions and permission categories for efficient checking.
   * 
   * Android: Returns actual permission status from Health Connect
   * iOS: Returns authorization status where available (limited by HealthKit API)
   * 
   * @param permissions permissions to query (can specify individual permissions or categories)
   */
  checkHealthPermissions(permissions: PermissionsRequest): Promise<PermissionResponse>;

  /**
   * Requests the permissions from the user.
   * Supports both individual permissions and permission categories for efficient requesting.
   *
   * Android: Apps can ask only a few times for permissions, after that the user has to grant them manually in
   * the Health Connect app. See openHealthConnectSettings(). Returns detailed status for each permission.
   *
   * iOS: If the permissions are already granted or denied, this method will just return without asking the user. 
   * In iOS we can't reliably detect if a user granted or denied a permission. The return value reflects the 
   * assumption that all permissions were granted.
   *
   * @param permissions permissions to request (can specify individual permissions or categories)
   */
  requestHealthPermissions(permissions: PermissionsRequest): Promise<PermissionResponse>;

  /**
   * Request permissions by category for efficient user consent management.
   * This is a convenience method that internally calls requestHealthPermissions with expanded permissions.
   * 
   * @param categories permission categories to request
   */
  requestHealthPermissionsByCategory(categories: PermissionCategory[]): Promise<PermissionResponse>;

  /**
   * Opens the apps settings, which is kind of wrong, because health permissions are configured under:
   * Settings > Apps > (Apple) Health > Access and Devices > [app-name]
   * But we can't go there directly.
   */
  openAppleHealthSettings(): Promise<void>;

  /**
   * Opens the Google Health Connect app
   */
  openHealthConnectSettings(): Promise<void>;

  /**
   * Opens the Google Health Connect app in PlayStore
   */
  showHealthConnectInPlayStore(): Promise<void>;

  /**
   * Query aggregated data
   * @param request
   */
  queryAggregated(request: QueryAggregatedRequest): Promise<QueryAggregatedResponse>;

  /**
   * Query workouts
   * @param request
   */
  queryWorkouts(request: QueryWorkoutRequest): Promise<QueryWorkoutResponse>;

  /**
   * Query unified health data across multiple data types
   * @param request
   */
  queryUnifiedHealthData(request: UnifiedHealthQuery): Promise<HealthDataResponse>;

  /**
   * Query biometric data
   * @param request
   */
  queryBiometricData(request: BiometricQuery): Promise<BiometricResponse>;

  /**
   * Query vital signs data
   * @param request
   */
  queryVitalSigns(request: VitalSignsQuery): Promise<VitalSignsResponse>;

  /**
   * Query nutrition data
   * @param request
   */
  queryNutritionData(request: NutritionQuery): Promise<NutritionResponse>;

  /**
   * Query sleep data
   * @param request
   */
  querySleepData(request: SleepQuery): Promise<SleepResponse>;

  /**
   * Query reproductive health data
   * @param request
   */
  queryReproductiveHealth(request: ReproductiveHealthQuery): Promise<ReproductiveHealthResponse>;

  /**
   * Query clinical data
   * @param request
   */
  queryClinicalData(request: ClinicalQuery): Promise<ClinicalResponse>;

  /**
   * Query mobility data
   * @param request
   */
  queryMobilityData(request: MobilityQuery): Promise<MobilityResponse>;

  /**
   * Query environmental data
   * @param request
   */
  queryEnvironmentalData(request: EnvironmentalQuery): Promise<EnvironmentalResponse>;

  /**
   * Execute batch queries with optimization for better performance
   * @param batchQuery
   */
  queryBatchHealthData(batchQuery: any): Promise<any>;

  /**
   * Execute paginated queries for large datasets
   * @param query
   * @param pagination
   */
  queryPaginatedHealthData(query: UnifiedHealthQuery, pagination: any): Promise<any>;

  /**
   * Get cache statistics for monitoring performance
   */
  getCacheStats(): any;

  /**
   * Clear all cached health data
   */
  clearHealthDataCache(): void;

  /**
   * Invalidate cache for specific data types
   * @param dataTypes
   */
  invalidateCacheForDataTypes(dataTypes: string[]): number;
}

export declare type HealthPermission =
  // Existing permissions
  | 'READ_STEPS'
  | 'READ_WORKOUTS'
  | 'READ_ACTIVE_CALORIES'
  | 'READ_TOTAL_CALORIES'
  | 'READ_DISTANCE'
  | 'READ_HEART_RATE'
  | 'READ_ROUTE'
  | 'READ_MINDFULNESS'
  // Biometric permissions
  | 'READ_HEIGHT'
  | 'READ_WEIGHT'
  | 'READ_BMI'
  | 'READ_BODY_FAT'
  | 'READ_LEAN_BODY_MASS'
  | 'READ_WAIST_CIRCUMFERENCE'
  // Vital signs permissions
  | 'READ_BLOOD_PRESSURE'
  | 'READ_HEART_RATE_VARIABILITY'
  | 'READ_RESTING_HEART_RATE'
  | 'READ_RESPIRATORY_RATE'
  | 'READ_OXYGEN_SATURATION'
  // Nutrition permissions
  | 'READ_DIETARY_ENERGY'
  | 'READ_PROTEIN'
  | 'READ_CARBOHYDRATES'
  | 'READ_DIETARY_FATS'
  | 'READ_FIBER'
  | 'READ_SUGAR'
  | 'READ_SODIUM'
  | 'READ_WATER'
  | 'READ_VITAMIN_C'
  | 'READ_VITAMIN_D'
  | 'READ_CALCIUM'
  | 'READ_IRON'
  // Sleep permissions
  | 'READ_SLEEP_ANALYSIS'
  | 'READ_SLEEP_STAGES'
  | 'READ_TIME_IN_BED'
  | 'READ_SLEEP_HEART_RATE'
  | 'READ_SLEEP_RESPIRATORY_RATE'
  // Reproductive health permissions
  | 'READ_MENSTRUAL_FLOW'
  | 'READ_OVULATION_TEST'
  | 'READ_BASAL_BODY_TEMPERATURE'
  | 'READ_CERVICAL_MUCUS_QUALITY'
  | 'READ_PREGNANCY'
  // Clinical permissions
  | 'READ_BLOOD_GLUCOSE'
  | 'READ_CHOLESTEROL'
  | 'READ_LAB_RESULTS'
  | 'READ_MEDICAL_RECORDS'
  | 'READ_MEDICAL_PROCEDURES'
  | 'READ_MEDICATIONS'
  // Mobility permissions
  | 'READ_WALKING_SPEED'
  | 'READ_STEP_LENGTH'
  | 'READ_DOUBLE_SUPPORT_TIME'
  | 'READ_WALKING_ASYMMETRY'
  | 'READ_WHEELCHAIR_USE'
  // Environmental permissions
  | 'READ_UV_EXPOSURE'
  | 'READ_AUDIO_EXPOSURE'
  | 'READ_NOISE_LEVELS'
  | 'READ_AIR_QUALITY';

// Permission categories for efficient grouping
export declare type PermissionCategory =
  | 'activity'
  | 'biometric'
  | 'vital-signs'
  | 'nutrition'
  | 'sleep'
  | 'reproductive'
  | 'clinical'
  | 'mobility'
  | 'environmental';

// Permission category mappings
export const PERMISSION_CATEGORIES: Record<PermissionCategory, HealthPermission[]> = {
  'activity': [
    'READ_STEPS',
    'READ_WORKOUTS',
    'READ_ACTIVE_CALORIES',
    'READ_TOTAL_CALORIES',
    'READ_DISTANCE',
    'READ_HEART_RATE',
    'READ_ROUTE',
    'READ_MINDFULNESS'
  ],
  'biometric': [
    'READ_HEIGHT',
    'READ_WEIGHT',
    'READ_BMI',
    'READ_BODY_FAT',
    'READ_LEAN_BODY_MASS',
    'READ_WAIST_CIRCUMFERENCE'
  ],
  'vital-signs': [
    'READ_BLOOD_PRESSURE',
    'READ_HEART_RATE_VARIABILITY',
    'READ_RESTING_HEART_RATE',
    'READ_RESPIRATORY_RATE',
    'READ_OXYGEN_SATURATION'
  ],
  'nutrition': [
    'READ_DIETARY_ENERGY',
    'READ_PROTEIN',
    'READ_CARBOHYDRATES',
    'READ_DIETARY_FATS',
    'READ_FIBER',
    'READ_SUGAR',
    'READ_SODIUM',
    'READ_WATER',
    'READ_VITAMIN_C',
    'READ_VITAMIN_D',
    'READ_CALCIUM',
    'READ_IRON'
  ],
  'sleep': [
    'READ_SLEEP_ANALYSIS',
    'READ_SLEEP_STAGES',
    'READ_TIME_IN_BED',
    'READ_SLEEP_HEART_RATE',
    'READ_SLEEP_RESPIRATORY_RATE'
  ],
  'reproductive': [
    'READ_MENSTRUAL_FLOW',
    'READ_OVULATION_TEST',
    'READ_BASAL_BODY_TEMPERATURE',
    'READ_CERVICAL_MUCUS_QUALITY',
    'READ_PREGNANCY'
  ],
  'clinical': [
    'READ_BLOOD_GLUCOSE',
    'READ_CHOLESTEROL',
    'READ_LAB_RESULTS',
    'READ_MEDICAL_RECORDS',
    'READ_MEDICAL_PROCEDURES',
    'READ_MEDICATIONS'
  ],
  'mobility': [
    'READ_WALKING_SPEED',
    'READ_STEP_LENGTH',
    'READ_DOUBLE_SUPPORT_TIME',
    'READ_WALKING_ASYMMETRY',
    'READ_WHEELCHAIR_USE'
  ],
  'environmental': [
    'READ_UV_EXPOSURE',
    'READ_AUDIO_EXPOSURE',
    'READ_NOISE_LEVELS',
    'READ_AIR_QUALITY'
  ]
};

export interface PermissionsRequest {
  permissions?: HealthPermission[];
  categories?: PermissionCategory[];
}

export interface PermissionStatus {
  permission: HealthPermission;
  granted: boolean;
  canRequest: boolean;
  shouldShowRationale?: boolean;
}

export interface PermissionResponse {
  permissions: { [key: string]: boolean };
  statuses?: PermissionStatus[];
  deniedPermissions?: HealthPermission[];
  grantedPermissions?: HealthPermission[];
}

export interface QueryWorkoutRequest {
  startDate: string;
  endDate: string;
  includeHeartRate: boolean;
  includeRoute: boolean;
  includeSteps: boolean;
}

export interface HeartRateSample {
  timestamp: string;
  bpm: number;
}

export interface RouteSample {
  timestamp: string;
  lat: number;
  lng: number;
  alt?: number;
}

export interface QueryWorkoutResponse {
  workouts: Workout[];
}

export interface Workout {
  startDate: string;
  endDate: string;
  workoutType: string;
  sourceName: string;
  id?: string;
  duration: number;
  distance?: number;
  steps?: number;
  calories: number;
  sourceBundleId: string;
  route?: RouteSample[];
  heartRate?: HeartRateSample[];
}

export interface QueryAggregatedRequest {
  startDate: string;
  endDate: string;
  dataType: 'steps' | 'active-calories' | 'mindfulness';
  bucket: string;
}

export interface QueryAggregatedResponse {
  aggregatedData: AggregatedSample[];
}

export interface AggregatedSample {
  startDate: string;
  endDate: string;
  value: number;
}

// Enhanced data type categories
export declare type HealthDataCategory =
  | 'biometric'
  | 'vital-signs'
  | 'nutrition'
  | 'sleep'
  | 'reproductive'
  | 'clinical'
  | 'mobility'
  | 'environmental';

// Base interfaces for health data
export interface BaseHealthQuery {
  startDate: string;
  endDate: string;
  limit?: number;
  includeSource?: boolean;
}

export interface BaseHealthSample {
  timestamp: string;
  source: string;
  sourceBundleId?: string;
  device?: string;
}

// Unified query interface
export interface UnifiedHealthQuery {
  startDate: string;
  endDate: string;
  dataTypes: HealthPermission[];
  aggregation?: 'raw' | 'hourly' | 'daily' | 'weekly' | 'monthly';
  includeSource?: boolean;
  limit?: number;
  filter?: HealthDataFilter;
  sort?: HealthDataSort;
}

// Filter options for health data queries
export interface HealthDataFilter {
  minValue?: number;
  maxValue?: number;
  sources?: string[];
  dataQuality?: 'high' | 'medium' | 'low';
  excludeSources?: string[];
}

// Sort options for health data queries
export interface HealthDataSort {
  field: 'timestamp' | 'value' | 'source' | 'dataType';
  order: 'asc' | 'desc';
}

// Enhanced response with metadata
export interface HealthDataResponse {
  data: HealthDataSample[];
  metadata: HealthDataMetadata;
}

export interface HealthDataSample extends BaseHealthSample {
  dataType: string;
  value: number | string | object;
  unit?: string;
}

// Biometric Data Interfaces
export interface BiometricQuery extends BaseHealthQuery {
  dataType: 'height' | 'weight' | 'bmi' | 'body-fat' | 'lean-body-mass' | 'waist-circumference';
  unit?: 'metric' | 'imperial';
}

export interface BiometricSample extends BaseHealthSample {
  value: number;
  unit: string;
  bodyLocation?: string; // For measurements like waist circumference
}

export interface BiometricResponse {
  samples: BiometricSample[];
  metadata: {
    dataType: string;
    unit: string;
    count: number;
  };
}

// Vital Signs Interfaces
export interface VitalSignsQuery extends BaseHealthQuery {
  dataType: 'blood-pressure' | 'heart-rate-variability' | 'resting-heart-rate' | 'respiratory-rate' | 'oxygen-saturation';
}

export interface BloodPressureSample extends BaseHealthSample {
  systolic: number;
  diastolic: number;
  unit: 'mmHg';
  measurementMethod?: 'automatic' | 'manual';
}

export interface HeartRateVariabilitySample extends BaseHealthSample {
  rmssd: number;
  sdnn?: number;
  pnn50?: number;
  unit: 'ms';
}

export interface VitalSignsSample extends BaseHealthSample {
  value: number;
  unit: string;
  measurementContext?: string;
}

export interface VitalSignsResponse {
  samples: (BloodPressureSample | HeartRateVariabilitySample | VitalSignsSample)[];
  metadata: {
    dataType: string;
    unit: string;
    count: number;
  };
}

// Nutrition Interfaces
export interface NutritionQuery extends BaseHealthQuery {
  dataType: 'dietary-energy' | 'protein' | 'carbohydrates' | 'dietary-fats' | 'fiber' | 'sugar' | 'sodium' | 'water' | 'vitamin-c' | 'vitamin-d' | 'calcium' | 'iron';
  mealType?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  aggregateByMeal?: boolean;
}

export interface NutritionSample extends BaseHealthSample {
  value: number;
  unit: string;
  mealType?: string;
  foodItem?: string;
}

export interface NutritionResponse {
  samples: NutritionSample[];
  metadata: {
    dataType: string;
    unit: string;
    count: number;
    dailyTotal?: number;
  };
}

// Sleep Interfaces
export interface SleepQuery extends BaseHealthQuery {
  dataType: 'sleep-analysis' | 'sleep-stages' | 'time-in-bed';
  includeHeartRate?: boolean;
  includeRespiratoryRate?: boolean;
}

export interface SleepAnalysisSample extends BaseHealthSample {
  sleepStage: 'awake' | 'light' | 'deep' | 'rem' | 'asleep';
  duration: number; // in minutes
  efficiency?: number; // percentage
}

export interface SleepStageSample extends BaseHealthSample {
  stages: {
    awake: number;
    light: number;
    deep: number;
    rem: number;
  };
  totalSleepTime: number;
  timeInBed: number;
  sleepEfficiency?: number;
}

export interface SleepResponse {
  samples: (SleepAnalysisSample | SleepStageSample)[];
  metadata: {
    dataType: string;
    count: number;
    averageSleepDuration?: number;
    averageEfficiency?: number;
  };
}

// Reproductive Health Interfaces
export interface ReproductiveHealthQuery extends BaseHealthQuery {
  dataType: 'menstrual-flow' | 'ovulation-test' | 'basal-body-temperature' | 'cervical-mucus-quality' | 'pregnancy';
}

export interface MenstrualFlowSample extends BaseHealthSample {
  flow: 'none' | 'light' | 'medium' | 'heavy';
  isStartOfCycle?: boolean;
}

export interface OvulationTestSample extends BaseHealthSample {
  result: 'negative' | 'positive' | 'peak' | 'high';
}

export interface BasalBodyTemperatureSample extends BaseHealthSample {
  temperature: number;
  unit: 'celsius' | 'fahrenheit';
}

export interface CervicalMucusQualitySample extends BaseHealthSample {
  quality: 'dry' | 'sticky' | 'creamy' | 'watery' | 'egg-white';
}

export interface ReproductiveHealthResponse {
  samples: (MenstrualFlowSample | OvulationTestSample | BasalBodyTemperatureSample | CervicalMucusQualitySample)[];
  metadata: {
    dataType: string;
    count: number;
    cycleLength?: number;
  };
}

// Clinical Data Interfaces
export interface ClinicalQuery extends BaseHealthQuery {
  dataType: 'blood-glucose' | 'cholesterol' | 'lab-results' | 'medical-records' | 'medical-procedures' | 'medications';
  labType?: string;
  recordType?: string;
}

export interface LabResultSample extends BaseHealthSample {
  testName: string;
  value: number;
  unit: string;
  referenceRange?: {
    min: number;
    max: number;
  };
  status: 'normal' | 'high' | 'low' | 'critical';
}

export interface BloodGlucoseSample extends BaseHealthSample {
  value: number;
  unit: 'mg/dL' | 'mmol/L';
  mealContext?: 'fasting' | 'before-meal' | 'after-meal' | 'bedtime';
}

export interface CholesterolSample extends BaseHealthSample {
  totalCholesterol?: number;
  ldlCholesterol?: number;
  hdlCholesterol?: number;
  triglycerides?: number;
  unit: 'mg/dL' | 'mmol/L';
}

export interface MedicalRecordSample extends BaseHealthSample {
  recordType: string;
  description: string;
  diagnosis?: string;
  procedure?: string;
}

export interface ClinicalResponse {
  samples: (LabResultSample | BloodGlucoseSample | CholesterolSample | MedicalRecordSample)[];
  metadata: {
    dataType: string;
    count: number;
    unit?: string;
  };
}

// Mobility Interfaces
export interface MobilityQuery extends BaseHealthQuery {
  dataType: 'walking-speed' | 'step-length' | 'double-support-time' | 'walking-asymmetry' | 'wheelchair-use';
}

export interface MobilitySample extends BaseHealthSample {
  value: number;
  unit: string;
  walkingCondition?: 'steady-state' | 'variable';
}

export interface WalkingAsymmetrySample extends BaseHealthSample {
  percentage: number;
  unit: '%';
}

export interface WheelchairUseSample extends BaseHealthSample {
  pushCount: number;
  duration: number; // in minutes
}

export interface MobilityResponse {
  samples: (MobilitySample | WalkingAsymmetrySample | WheelchairUseSample)[];
  metadata: {
    dataType: string;
    unit: string;
    count: number;
    averageValue?: number;
  };
}

// Environmental Interfaces
export interface EnvironmentalQuery extends BaseHealthQuery {
  dataType: 'uv-exposure' | 'audio-exposure' | 'noise-levels' | 'air-quality';
}

export interface UVExposureSample extends BaseHealthSample {
  uvIndex: number;
  exposureDuration: number; // in minutes
  location?: {
    latitude: number;
    longitude: number;
  };
}

export interface AudioExposureSample extends BaseHealthSample {
  level: number;
  unit: 'dB';
  duration: number; // in minutes
  exposureType: 'headphone' | 'environmental';
}

export interface AirQualitySample extends BaseHealthSample {
  aqi: number; // Air Quality Index
  pollutants?: {
    pm25?: number;
    pm10?: number;
    ozone?: number;
    no2?: number;
  };
  location?: {
    latitude: number;
    longitude: number;
  };
}

export interface EnvironmentalResponse {
  samples: (UVExposureSample | AudioExposureSample | AirQualitySample)[];
  metadata: {
    dataType: string;
    count: number;
    unit?: string;
    averageExposure?: number;
  };
}

// Error Handling
export enum HealthErrorType {
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  DATA_NOT_AVAILABLE = 'DATA_NOT_AVAILABLE',
  PLATFORM_NOT_SUPPORTED = 'PLATFORM_NOT_SUPPORTED',
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  NETWORK_ERROR = 'NETWORK_ERROR',
  DATA_CORRUPTION = 'DATA_CORRUPTION',
  INVALID_PARAMETERS = 'INVALID_PARAMETERS'
}

export interface HealthError {
  type: HealthErrorType;
  message: string;
  dataType?: string;
  platform?: 'ios' | 'android';
  retryable: boolean;
}

// Data Quality and Source Attribution
export interface DataSource {
  name: string;
  bundleId: string;
  version?: string;
  device?: string;
  reliability?: number; // 0-1 scale based on source reputation
  sampleCount?: number; // Number of samples from this source
  lastSyncTime?: string; // Last time data was synced from this source
}

export interface DataQualityMetrics {
  completeness: number; // 0-1 scale
  accuracy: number; // 0-1 scale
  timeliness: number; // 0-1 scale
  consistency: number; // 0-1 scale
  reliability: number; // 0-1 scale based on source quality
  overall: 'high' | 'medium' | 'low';
}

// Source reliability ratings
export interface SourceReliability {
  bundleId: string;
  rating: number; // 0-1 scale
  reason: string;
}

// Enhanced metadata for comprehensive health data
export interface HealthDataMetadata {
  totalCount: number;
  sources: DataSource[];
  dataQuality: DataQualityMetrics;
  lastSync: string;
  dateRange: {
    start: string;
    end: string;
  };
  aggregationType?: 'raw' | 'hourly' | 'daily' | 'weekly' | 'monthly';
}