import type {
  UnifiedHealthQuery,
  HealthDataResponse,
  HealthDataSample,
  HealthPermission,
  BiometricQuery,
  VitalSignsQuery,
  NutritionQuery,
  SleepQuery,
  ReproductiveHealthQuery,
  ClinicalQuery,
  MobilityQuery,
  EnvironmentalQuery,
  DataQualityMetrics,
  HealthDataMetadata,
  HealthDataFilter,
  HealthDataSort
} from './definitions';
import { DataQualityEngine } from './data-quality-engine';
import { HealthErrorHandler, DetailedHealthErrorType, ErrorContext } from './error-handler';

/**
 * Maps health permissions to their respective data categories
 */
const PERMISSION_TO_CATEGORY_MAP: Record<string, string> = {
  // Biometric
  'READ_HEIGHT': 'biometric',
  'READ_WEIGHT': 'biometric',
  'READ_BMI': 'biometric',
  'READ_BODY_FAT': 'biometric',
  'READ_LEAN_BODY_MASS': 'biometric',
  'READ_WAIST_CIRCUMFERENCE': 'biometric',
  // Vital Signs
  'READ_BLOOD_PRESSURE': 'vital-signs',
  'READ_HEART_RATE_VARIABILITY': 'vital-signs',
  'READ_RESTING_HEART_RATE': 'vital-signs',
  'READ_RESPIRATORY_RATE': 'vital-signs',
  'READ_OXYGEN_SATURATION': 'vital-signs',
  // Nutrition
  'READ_DIETARY_ENERGY': 'nutrition',
  'READ_PROTEIN': 'nutrition',
  'READ_CARBOHYDRATES': 'nutrition',
  'READ_DIETARY_FATS': 'nutrition',
  'READ_FIBER': 'nutrition',
  'READ_SUGAR': 'nutrition',
  'READ_SODIUM': 'nutrition',
  'READ_WATER': 'nutrition',
  'READ_VITAMIN_C': 'nutrition',
  'READ_VITAMIN_D': 'nutrition',
  'READ_CALCIUM': 'nutrition',
  'READ_IRON': 'nutrition',
  // Sleep
  'READ_SLEEP_ANALYSIS': 'sleep',
  'READ_SLEEP_STAGES': 'sleep',
  'READ_TIME_IN_BED': 'sleep',
  'READ_SLEEP_HEART_RATE': 'sleep',
  'READ_SLEEP_RESPIRATORY_RATE': 'sleep',
  // Reproductive
  'READ_MENSTRUAL_FLOW': 'reproductive',
  'READ_OVULATION_TEST': 'reproductive',
  'READ_BASAL_BODY_TEMPERATURE': 'reproductive',
  'READ_CERVICAL_MUCUS_QUALITY': 'reproductive',
  'READ_PREGNANCY': 'reproductive',
  // Clinical
  'READ_BLOOD_GLUCOSE': 'clinical',
  'READ_CHOLESTEROL': 'clinical',
  'READ_LAB_RESULTS': 'clinical',
  'READ_MEDICAL_RECORDS': 'clinical',
  'READ_MEDICAL_PROCEDURES': 'clinical',
  'READ_MEDICATIONS': 'clinical',
  // Mobility
  'READ_WALKING_SPEED': 'mobility',
  'READ_STEP_LENGTH': 'mobility',
  'READ_DOUBLE_SUPPORT_TIME': 'mobility',
  'READ_WALKING_ASYMMETRY': 'mobility',
  'READ_WHEELCHAIR_USE': 'mobility',
  // Environmental
  'READ_UV_EXPOSURE': 'environmental',
  'READ_AUDIO_EXPOSURE': 'environmental',
  'READ_NOISE_LEVELS': 'environmental',
  'READ_AIR_QUALITY': 'environmental'
};

/**
 * Maps health permissions to their data type strings
 */
const PERMISSION_TO_DATA_TYPE_MAP: Record<string, string> = {
  'READ_HEIGHT': 'height',
  'READ_WEIGHT': 'weight',
  'READ_BMI': 'bmi',
  'READ_BODY_FAT': 'body-fat',
  'READ_LEAN_BODY_MASS': 'lean-body-mass',
  'READ_WAIST_CIRCUMFERENCE': 'waist-circumference',
  'READ_BLOOD_PRESSURE': 'blood-pressure',
  'READ_HEART_RATE_VARIABILITY': 'heart-rate-variability',
  'READ_RESTING_HEART_RATE': 'resting-heart-rate',
  'READ_RESPIRATORY_RATE': 'respiratory-rate',
  'READ_OXYGEN_SATURATION': 'oxygen-saturation',
  'READ_DIETARY_ENERGY': 'dietary-energy',
  'READ_PROTEIN': 'protein',
  'READ_CARBOHYDRATES': 'carbohydrates',
  'READ_DIETARY_FATS': 'dietary-fats',
  'READ_FIBER': 'fiber',
  'READ_SUGAR': 'sugar',
  'READ_SODIUM': 'sodium',
  'READ_WATER': 'water',
  'READ_VITAMIN_C': 'vitamin-c',
  'READ_VITAMIN_D': 'vitamin-d',
  'READ_CALCIUM': 'calcium',
  'READ_IRON': 'iron',
  'READ_SLEEP_ANALYSIS': 'sleep-analysis',
  'READ_SLEEP_STAGES': 'sleep-stages',
  'READ_TIME_IN_BED': 'time-in-bed',
  'READ_MENSTRUAL_FLOW': 'menstrual-flow',
  'READ_OVULATION_TEST': 'ovulation-test',
  'READ_BASAL_BODY_TEMPERATURE': 'basal-body-temperature',
  'READ_CERVICAL_MUCUS_QUALITY': 'cervical-mucus-quality',
  'READ_BLOOD_GLUCOSE': 'blood-glucose',
  'READ_CHOLESTEROL': 'cholesterol',
  'READ_WALKING_SPEED': 'walking-speed',
  'READ_STEP_LENGTH': 'step-length',
  'READ_WALKING_ASYMMETRY': 'walking-asymmetry',
  'READ_UV_EXPOSURE': 'uv-exposure',
  'READ_AUDIO_EXPOSURE': 'audio-exposure'
};

/**
 * Unified Health Query Engine
 * Handles multiple data types in single requests with platform-specific routing
 */
export class UnifiedHealthQueryEngine {
  private queryBiometricData: (query: BiometricQuery) => Promise<any>;
  private queryVitalSigns: (query: VitalSignsQuery) => Promise<any>;
  private queryNutritionData: (query: NutritionQuery) => Promise<any>;
  private querySleepData: (query: SleepQuery) => Promise<any>;
  private queryReproductiveHealth: (query: ReproductiveHealthQuery) => Promise<any>;
  private queryClinicalData: (query: ClinicalQuery) => Promise<any>;
  private queryMobilityData: (query: MobilityQuery) => Promise<any>;
  private queryEnvironmentalData: (query: EnvironmentalQuery) => Promise<any>;
  private qualityEngine: DataQualityEngine;

  constructor(
    queryBiometricData: (query: BiometricQuery) => Promise<any>,
    queryVitalSigns: (query: VitalSignsQuery) => Promise<any>,
    queryNutritionData: (query: NutritionQuery) => Promise<any>,
    querySleepData: (query: SleepQuery) => Promise<any>,
    queryReproductiveHealth: (query: ReproductiveHealthQuery) => Promise<any>,
    queryClinicalData: (query: ClinicalQuery) => Promise<any>,
    queryMobilityData: (query: MobilityQuery) => Promise<any>,
    queryEnvironmentalData: (query: EnvironmentalQuery) => Promise<any>
  ) {
    this.queryBiometricData = queryBiometricData;
    this.queryVitalSigns = queryVitalSigns;
    this.queryNutritionData = queryNutritionData;
    this.querySleepData = querySleepData;
    this.queryReproductiveHealth = queryReproductiveHealth;
    this.queryClinicalData = queryClinicalData;
    this.queryMobilityData = queryMobilityData;
    this.queryEnvironmentalData = queryEnvironmentalData;
    this.qualityEngine = new DataQualityEngine();
  }

  /**
   * Execute unified health data query across multiple data types
   */
  async executeQuery(query: UnifiedHealthQuery): Promise<HealthDataResponse> {
    // Group permissions by category
    const categorizedPermissions = this.categorizePermissions(query.dataTypes);

    // Execute queries for each category in parallel
    const queryPromises: Promise<HealthDataSample[]>[] = [];

    for (const [category, permissions] of Object.entries(categorizedPermissions)) {
      queryPromises.push(this.queryCategory(category, permissions, query));
    }

    // Wait for all queries to complete
    const results = await Promise.all(queryPromises);

    // Flatten and combine all results
    let allSamples: HealthDataSample[] = [];
    for (const result of results) {
      allSamples = allSamples.concat(result);
    }

    // Apply filtering if specified
    if (query.filter) {
      allSamples = this.filterData(allSamples, query.filter);
    }

    // Apply aggregation if requested
    const aggregatedSamples = query.aggregation && query.aggregation !== 'raw'
      ? this.aggregateData(allSamples, query.aggregation)
      : allSamples;

    // Apply sorting if specified
    const sortedSamples = query.sort
      ? this.sortData(aggregatedSamples, query.sort)
      : aggregatedSamples;

    // Apply limit if specified
    const limitedSamples = query.limit
      ? sortedSamples.slice(0, query.limit)
      : sortedSamples;

    // Build metadata
    const metadata = this.buildMetadata(limitedSamples, query);

    return {
      data: limitedSamples,
      metadata
    };
  }

  /**
   * Categorize permissions by their data category
   */
  private categorizePermissions(permissions: HealthPermission[]): Record<string, HealthPermission[]> {
    const categorized: Record<string, HealthPermission[]> = {};

    for (const permission of permissions) {
      const category = PERMISSION_TO_CATEGORY_MAP[permission];
      if (category) {
        if (!categorized[category]) {
          categorized[category] = [];
        }
        categorized[category].push(permission);
      }
    }

    return categorized;
  }

  /**
   * Query a specific category of health data
   */
  private async queryCategory(
    category: string,
    permissions: HealthPermission[],
    query: UnifiedHealthQuery
  ): Promise<HealthDataSample[]> {
    const samples: HealthDataSample[] = [];

    for (const permission of permissions) {
      try {
        const dataType = PERMISSION_TO_DATA_TYPE_MAP[permission];
        if (!dataType) continue;

        const categoryQuery = {
          startDate: query.startDate,
          endDate: query.endDate,
          dataType: dataType as any,
          includeSource: query.includeSource,
          limit: query.limit
        };

        let response: any;

        switch (category) {
          case 'biometric':
            response = await this.queryBiometricData(categoryQuery as BiometricQuery);
            break;
          case 'vital-signs':
            response = await this.queryVitalSigns(categoryQuery as VitalSignsQuery);
            break;
          case 'nutrition':
            response = await this.queryNutritionData(categoryQuery as NutritionQuery);
            break;
          case 'sleep':
            response = await this.querySleepData(categoryQuery as SleepQuery);
            break;
          case 'reproductive':
            response = await this.queryReproductiveHealth(categoryQuery as ReproductiveHealthQuery);
            break;
          case 'clinical':
            response = await this.queryClinicalData(categoryQuery as ClinicalQuery);
            break;
          case 'mobility':
            response = await this.queryMobilityData(categoryQuery as MobilityQuery);
            break;
          case 'environmental':
            response = await this.queryEnvironmentalData(categoryQuery as EnvironmentalQuery);
            break;
        }

        if (response && response.samples) {
          // Transform category-specific samples to unified format
          const transformedSamples = this.transformToUnified(response.samples, dataType);
          samples.push(...transformedSamples);
        }
      } catch (error) {
        // Create error context for better error handling
        const context: ErrorContext = {
          operation: `query${category}Data`,
          dataType: PERMISSION_TO_DATA_TYPE_MAP[permission] || permission,
          platform: 'unknown' as any,
          parameters: { permission, category }
        };

        // Handle and log the error appropriately
        const healthError = HealthErrorHandler.createError(
          DetailedHealthErrorType.DATA_NOT_AVAILABLE,
          `Failed to query ${category} data for ${permission}`,
          context,
          error instanceof Error ? error : undefined
        );

        HealthErrorHandler.logError(healthError, context);
        
        // Continue with other permissions even if one fails
        // This allows partial success in unified queries
      }
    }

    return samples;
  }

  /**
   * Transform category-specific samples to unified format
   */
  private transformToUnified(samples: any[], dataType: string): HealthDataSample[] {
    return samples.map(sample => {
      // Extract common fields
      const unified: HealthDataSample = {
        timestamp: sample.timestamp || sample.startDate,
        source: sample.source || sample.sourceName || 'Unknown',
        sourceBundleId: sample.sourceBundleId,
        device: sample.device,
        dataType: dataType,
        value: this.extractValue(sample),
        unit: sample.unit
      };

      return unified;
    });
  }

  /**
   * Extract value from various sample formats
   */
  private extractValue(sample: any): number | string | object {
    // Handle different value formats
    if (sample.value !== undefined) {
      return sample.value;
    }

    // Handle blood pressure (systolic/diastolic)
    if (sample.systolic !== undefined && sample.diastolic !== undefined) {
      return {
        systolic: sample.systolic,
        diastolic: sample.diastolic
      };
    }

    // Handle HRV metrics
    if (sample.rmssd !== undefined) {
      return {
        rmssd: sample.rmssd,
        sdnn: sample.sdnn,
        pnn50: sample.pnn50
      };
    }

    // Handle sleep stages
    if (sample.stages !== undefined) {
      return sample.stages;
    }

    // Handle complex objects
    if (typeof sample === 'object') {
      return sample;
    }

    return 0;
  }

  /**
   * Aggregate data based on time period
   */
  private aggregateData(
    samples: HealthDataSample[],
    aggregation: 'hourly' | 'daily' | 'weekly' | 'monthly'
  ): HealthDataSample[] {
    // Group samples by time bucket and data type
    const buckets = new Map<string, HealthDataSample[]>();

    for (const sample of samples) {
      const bucketKey = this.getBucketKey(sample.timestamp, aggregation, sample.dataType);
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, []);
      }
      buckets.get(bucketKey)!.push(sample);
    }

    // Aggregate each bucket
    const aggregated: HealthDataSample[] = [];
    for (const bucketSamples of buckets.values()) {
      const aggregatedSample = this.aggregateBucket(bucketSamples);
      aggregated.push(aggregatedSample);
    }

    return aggregated.sort((a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
  }

  /**
   * Get bucket key for time-based aggregation
   */
  private getBucketKey(timestamp: string, aggregation: string, dataType: string): string {
    const date = new Date(timestamp);

    switch (aggregation) {
      case 'hourly':
        return `${dataType}-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}`;
      case 'daily':
        return `${dataType}-${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      case 'weekly': {
        const weekNum = Math.floor(date.getDate() / 7);
        return `${dataType}-${date.getFullYear()}-${date.getMonth()}-week${weekNum}`;
      }
      case 'monthly':
        return `${dataType}-${date.getFullYear()}-${date.getMonth()}`;
      default:
        return `${dataType}-${timestamp}`;
    }
  }

  /**
   * Aggregate samples in a bucket
   */
  private aggregateBucket(samples: HealthDataSample[]): HealthDataSample {
    if (samples.length === 0) {
      throw new Error('Cannot aggregate empty bucket');
    }

    const firstSample = samples[0];

    // For numeric values, calculate average
    if (typeof firstSample.value === 'number') {
      const sum = samples.reduce((acc, s) => acc + (s.value as number), 0);
      return {
        ...firstSample,
        value: sum / samples.length,
        timestamp: samples[0].timestamp
      };
    }

    // For non-numeric values, return the first sample
    return firstSample;
  }

  /**
   * Build metadata for the response
   */
  private buildMetadata(samples: HealthDataSample[], query: UnifiedHealthQuery): HealthDataMetadata {
    // Use data quality engine for enhanced source attribution
    const sources = this.qualityEngine.extractDetailedSources(samples);
    const dataQuality = this.qualityEngine.calculateQualityMetrics(
      samples,
      query.dataTypes.length,
      { start: query.startDate, end: query.endDate }
    );

    return {
      totalCount: samples.length,
      sources,
      dataQuality,
      lastSync: new Date().toISOString(),
      dateRange: {
        start: query.startDate,
        end: query.endDate
      },
      aggregationType: query.aggregation
    };
  }

  /**
   * Filter health data samples based on filter criteria
   */
  private filterData(samples: HealthDataSample[], filter: HealthDataFilter): HealthDataSample[] {
    return samples.filter(sample => {
      // Filter by value range (for numeric values)
      if (typeof sample.value === 'number') {
        if (filter.minValue !== undefined && sample.value < filter.minValue) {
          return false;
        }
        if (filter.maxValue !== undefined && sample.value > filter.maxValue) {
          return false;
        }
      }

      // Filter by source inclusion
      if (filter.sources && filter.sources.length > 0) {
        const sampleSource = sample.sourceBundleId || sample.source;
        if (!filter.sources.some(s => sampleSource.includes(s))) {
          return false;
        }
      }

      // Filter by source exclusion
      if (filter.excludeSources && filter.excludeSources.length > 0) {
        const sampleSource = sample.sourceBundleId || sample.source;
        if (filter.excludeSources.some(s => sampleSource.includes(s))) {
          return false;
        }
      }

      // Filter by data quality (based on source availability)
      if (filter.dataQuality) {
        const hasSource = sample.source && sample.source !== 'Unknown';
        const hasDevice = !!sample.device;
        const hasBundleId = !!sample.sourceBundleId;

        let quality: 'high' | 'medium' | 'low';
        if (hasSource && hasDevice && hasBundleId) {
          quality = 'high';
        } else if (hasSource && (hasDevice || hasBundleId)) {
          quality = 'medium';
        } else {
          quality = 'low';
        }

        if (quality !== filter.dataQuality) {
          return false;
        }
      }

      return true;
    });
  }

  /**
   * Sort health data samples based on sort criteria
   */
  private sortData(samples: HealthDataSample[], sort: HealthDataSort): HealthDataSample[] {
    const sorted = [...samples];

    sorted.sort((a, b) => {
      let comparison = 0;

      switch (sort.field) {
        case 'timestamp':
          comparison = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
          break;

        case 'value':
          // Only compare numeric values
          if (typeof a.value === 'number' && typeof b.value === 'number') {
            comparison = a.value - b.value;
          }
          break;

        case 'source':
          comparison = (a.source || '').localeCompare(b.source || '');
          break;

        case 'dataType':
          comparison = a.dataType.localeCompare(b.dataType);
          break;
      }

      return sort.order === 'desc' ? -comparison : comparison;
    });

    return sorted;
  }

  /**
   * Get aggregation statistics for a dataset
   */
  getAggregationStats(samples: HealthDataSample[]): {
    count: number;
    numericStats?: {
      min: number;
      max: number;
      avg: number;
      sum: number;
    };
  } {
    const numericSamples = samples.filter(s => typeof s.value === 'number');

    if (numericSamples.length === 0) {
      return { count: samples.length };
    }

    const values = numericSamples.map(s => s.value as number);
    const sum = values.reduce((acc, v) => acc + v, 0);

    return {
      count: samples.length,
      numericStats: {
        min: Math.min(...values),
        max: Math.max(...values),
        avg: sum / values.length,
        sum
      }
    };
  }

  /**
   * Group samples by a specific field
   */
  groupBy(samples: HealthDataSample[], field: 'dataType' | 'source' | 'date'): Map<string, HealthDataSample[]> {
    const groups = new Map<string, HealthDataSample[]>();

    for (const sample of samples) {
      let key: string;

      switch (field) {
        case 'dataType':
          key = sample.dataType;
          break;
        case 'source':
          key = sample.source;
          break;
        case 'date':
          key = new Date(sample.timestamp).toISOString().split('T')[0];
          break;
      }

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(sample);
    }

    return groups;
  }

  /**
   * Get the data quality engine instance for advanced quality analysis
   */
  getQualityEngine(): DataQualityEngine {
    return this.qualityEngine;
  }

  /**
   * Analyze data quality and get recommendations
   */
  analyzeDataQuality(samples: HealthDataSample[], query: UnifiedHealthQuery): {
    metrics: DataQualityMetrics;
    issues: string[];
    recommendations: string[];
  } {
    const metrics = this.qualityEngine.calculateQualityMetrics(
      samples,
      query.dataTypes.length,
      { start: query.startDate, end: query.endDate }
    );
    const issues = this.qualityEngine.identifyQualityIssues(samples);
    const recommendations = this.qualityEngine.getQualityRecommendations(metrics);

    return {
      metrics,
      issues,
      recommendations
    };
  }
}
