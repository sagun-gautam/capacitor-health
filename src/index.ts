import { registerPlugin, Capacitor } from '@capacitor/core';

import type {
  HealthPlugin,
  UnifiedHealthQuery,
  HealthDataResponse,
  PermissionsRequest,
  PermissionResponse,
  PermissionCategory,
  BiometricQuery,
  BiometricResponse,
  VitalSignsQuery,
  VitalSignsResponse,
  NutritionQuery,
  NutritionResponse,
  SleepQuery,
  SleepResponse,
  ReproductiveHealthQuery,
  ReproductiveHealthResponse,
  ClinicalQuery,
  ClinicalResponse,
  MobilityQuery,
  MobilityResponse,
  EnvironmentalQuery,
  EnvironmentalResponse
} from './definitions';
import { UnifiedHealthQueryEngine } from './unified-query-engine';
import { PermissionManager } from './permission-manager';
import { HealthErrorHandler, ErrorContext } from './error-handler';
import { InputValidator, HealthDataSanitizer } from './data-validator';
import { CachedHealthQueryEngine, HealthDataCache } from './health-cache';
import { HealthQueryOptimizer, BatchHealthQuery, PaginationConfig } from './query-optimizer';

const HealthPluginNative = registerPlugin<HealthPlugin>('HealthPlugin', {});

// Detect platform
const platform = Capacitor.getPlatform() as 'ios' | 'android' | 'web';

// Create unified query engine instance with caching and optimization
let queryEngine: UnifiedHealthQueryEngine | null = null;
let cachedQueryEngine: CachedHealthQueryEngine | null = null;
let queryOptimizer: HealthQueryOptimizer | null = null;

function getQueryEngine(): UnifiedHealthQueryEngine {
  if (!queryEngine) {
    queryEngine = new UnifiedHealthQueryEngine(
      (query) => HealthPluginNative.queryBiometricData(query),
      (query) => HealthPluginNative.queryVitalSigns(query),
      (query) => HealthPluginNative.queryNutritionData(query),
      (query) => HealthPluginNative.querySleepData(query),
      (query) => HealthPluginNative.queryReproductiveHealth(query),
      (query) => HealthPluginNative.queryClinicalData(query),
      (query) => HealthPluginNative.queryMobilityData(query),
      (query) => HealthPluginNative.queryEnvironmentalData(query)
    );
  }
  return queryEngine;
}

function getCachedQueryEngine(): CachedHealthQueryEngine {
  if (!cachedQueryEngine) {
    cachedQueryEngine = new CachedHealthQueryEngine({
      defaultTTL: 30 * 60 * 1000, // 30 minutes
      maxEntries: 500,
      enableCompression: false,
      persistToDisk: true,
      cleanupInterval: 5 * 60 * 1000 // 5 minutes
    });
  }
  return cachedQueryEngine;
}

function getQueryOptimizer(): HealthQueryOptimizer {
  if (!queryOptimizer) {
    queryOptimizer = new HealthQueryOptimizer({
      maxConcurrentQueries: 5,
      queryTimeoutMs: 30000,
      batchSizeLimit: 20
    });
  }
  return queryOptimizer;
}

// Enhanced Health plugin with comprehensive error handling and data validation
export const Health: HealthPlugin = {
  ...HealthPluginNative,

  // Override queryUnifiedHealthData with caching, validation and error handling
  async queryUnifiedHealthData(request: UnifiedHealthQuery): Promise<HealthDataResponse> {
    const context: ErrorContext = {
      operation: 'queryUnifiedHealthData',
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      // Validate and sanitize query
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'unified', context);
      
      // Use cached query engine for performance
      const cachedEngine = getCachedQueryEngine();
      const dataTypes = validatedQuery.dataTypes.map(dt => dt.toLowerCase().replace('read_', '').replace(/_/g, '-'));
      
      const response = await cachedEngine.executeCachedQuery(
        validatedQuery,
        async () => {
          const engine = getQueryEngine();
          return await engine.executeQuery(validatedQuery);
        },
        dataTypes
      );
      
      // Sanitize response data
      const sanitizedData = HealthDataSanitizer.sanitizeHealthData(
        response.data,
        'unified',
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, data: sanitizedData };
    }, context);
  },

  // New method: Execute batch queries with optimization
  async queryBatchHealthData(batchQuery: BatchHealthQuery): Promise<any> {
    const context: ErrorContext = {
      operation: 'queryBatchHealthData',
      platform: platform as any,
      parameters: batchQuery
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const optimizer = getQueryOptimizer();
      
      return await optimizer.executeBatch(batchQuery, async (query) => {
        return await this.queryUnifiedHealthData(query);
      });
    }, context);
  },

  // New method: Execute paginated queries for large datasets
  async queryPaginatedHealthData(
    query: UnifiedHealthQuery, 
    pagination: PaginationConfig
  ): Promise<any> {
    const context: ErrorContext = {
      operation: 'queryPaginatedHealthData',
      platform: platform as any,
      parameters: { query, pagination }
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const optimizer = getQueryOptimizer();
      
      return await optimizer.executePaginatedQuery(query, pagination, async (paginatedQuery) => {
        return await this.queryUnifiedHealthData(paginatedQuery);
      });
    }, context);
  },

  // New method: Get cache statistics
  getCacheStats(): any {
    const cachedEngine = getCachedQueryEngine();
    return cachedEngine.getCacheStats();
  },

  // New method: Clear cache
  clearHealthDataCache(): void {
    const cachedEngine = getCachedQueryEngine();
    cachedEngine.clearCache();
  },

  // New method: Invalidate cache for specific data types
  invalidateCacheForDataTypes(dataTypes: string[]): number {
    const cachedEngine = getCachedQueryEngine();
    return cachedEngine.invalidateDataTypes(dataTypes);
  },

  // Enhanced biometric data query with validation
  async queryBiometricData(request: BiometricQuery): Promise<BiometricResponse> {
    const context: ErrorContext = {
      operation: 'queryBiometricData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'biometric', context);
      const response = await HealthPluginNative.queryBiometricData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced vital signs query with validation
  async queryVitalSigns(request: VitalSignsQuery): Promise<VitalSignsResponse> {
    const context: ErrorContext = {
      operation: 'queryVitalSigns',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'vital-signs', context);
      const response = await HealthPluginNative.queryVitalSigns(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced nutrition data query with validation
  async queryNutritionData(request: NutritionQuery): Promise<NutritionResponse> {
    const context: ErrorContext = {
      operation: 'queryNutritionData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'nutrition', context);
      const response = await HealthPluginNative.queryNutritionData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced sleep data query with validation
  async querySleepData(request: SleepQuery): Promise<SleepResponse> {
    const context: ErrorContext = {
      operation: 'querySleepData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'sleep', context);
      const response = await HealthPluginNative.querySleepData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced reproductive health query with validation
  async queryReproductiveHealth(request: ReproductiveHealthQuery): Promise<ReproductiveHealthResponse> {
    const context: ErrorContext = {
      operation: 'queryReproductiveHealth',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'reproductive', context);
      const response = await HealthPluginNative.queryReproductiveHealth(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced clinical data query with validation
  async queryClinicalData(request: ClinicalQuery): Promise<ClinicalResponse> {
    const context: ErrorContext = {
      operation: 'queryClinicalData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'clinical', context);
      const response = await HealthPluginNative.queryClinicalData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced mobility data query with validation
  async queryMobilityData(request: MobilityQuery): Promise<MobilityResponse> {
    const context: ErrorContext = {
      operation: 'queryMobilityData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'mobility', context);
      const response = await HealthPluginNative.queryMobilityData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced environmental data query with validation
  async queryEnvironmentalData(request: EnvironmentalQuery): Promise<EnvironmentalResponse> {
    const context: ErrorContext = {
      operation: 'queryEnvironmentalData',
      dataType: request.dataType,
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      const validatedQuery = InputValidator.validateAndSanitizeQuery(request, 'environmental', context);
      const response = await HealthPluginNative.queryEnvironmentalData(validatedQuery);
      
      const sanitizedSamples = HealthDataSanitizer.sanitizeHealthData(
        response.samples,
        request.dataType,
        { removeDuplicates: true, sortByTimestamp: true, validateRanges: true }
      );
      
      return { ...response, samples: sanitizedSamples };
    }, context);
  },

  // Enhanced permission request with validation and error handling
  async requestHealthPermissions(request: PermissionsRequest): Promise<PermissionResponse> {
    const context: ErrorContext = {
      operation: 'requestHealthPermissions',
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      try {
        // Validate request
        const validatedRequest = InputValidator.validatePermissionsRequest(request, context);

        // Expand categories into individual permissions
        const expandedPermissions = PermissionManager.expandPermissions(validatedRequest);

        // Optimize permissions with platform-specific grouping
        const currentPlatform = platform === 'ios' || platform === 'android' ? platform : undefined;
        const optimizedPermissions = PermissionManager.optimizePermissions(
          expandedPermissions,
          currentPlatform
        );

        // Call native implementation with optimized permissions
        const response = await HealthPluginNative.requestHealthPermissions({
          permissions: optimizedPermissions
        });

        // Enhance response with additional metadata
        const enhancedResponse: PermissionResponse = {
          ...response,
          grantedPermissions: Object.entries(response.permissions)
            .filter(([_, granted]) => granted)
            .map(([perm]) => perm as any),
          deniedPermissions: Object.entries(response.permissions)
            .filter(([_, granted]) => !granted)
            .map(([perm]) => perm as any)
        };

        return enhancedResponse;
      } catch (error) {
        // Handle platform-specific errors
        throw HealthErrorHandler.handlePlatformError(error, platform as any, context);
      }
    }, context);
  },

  // Enhanced permission check with validation and error handling
  async checkHealthPermissions(request: PermissionsRequest): Promise<PermissionResponse> {
    const context: ErrorContext = {
      operation: 'checkHealthPermissions',
      platform: platform as any,
      parameters: request
    };

    return HealthErrorHandler.executeWithRetry(async () => {
      try {
        // Validate request
        const validatedRequest = InputValidator.validatePermissionsRequest(request, context);

        // Expand categories into individual permissions
        const expandedPermissions = PermissionManager.expandPermissions(validatedRequest);

        // Optimize permissions with platform-specific handling
        const currentPlatform = platform === 'ios' || platform === 'android' ? platform : undefined;
        const optimizedPermissions = PermissionManager.optimizePermissions(
          expandedPermissions,
          currentPlatform
        );

        // Call native implementation
        const response = await HealthPluginNative.checkHealthPermissions({
          permissions: optimizedPermissions
        });

        // Enhance response with additional metadata
        return {
          ...response,
          grantedPermissions: Object.entries(response.permissions)
            .filter(([_, granted]) => granted)
            .map(([perm]) => perm as any),
          deniedPermissions: Object.entries(response.permissions)
            .filter(([_, granted]) => !granted)
            .map(([perm]) => perm as any)
        };
      } catch (error) {
        // Handle platform-specific errors
        throw HealthErrorHandler.handlePlatformError(error, platform as any, context);
      }
    }, context);
  },

  // Convenience method for requesting by category
  async requestHealthPermissionsByCategory(categories: PermissionCategory[]): Promise<PermissionResponse> {
    return this.requestHealthPermissions({ categories });
  }
};

export * from './definitions';
export { UnifiedHealthQueryEngine } from './unified-query-engine';
export { DataQualityEngine } from './data-quality-engine';
export { PermissionManager } from './permission-manager';
export { HealthErrorHandler, ErrorRecoveryUtils, DetailedHealthErrorType } from './error-handler';
export { HealthDataValidator, HealthDataSanitizer, InputValidator } from './data-validator';
export { 
  DataTransformerFactory, 
  IOSHealthKitTransformer, 
  AndroidHealthConnectTransformer,
  IOSHealthKitSample,
  AndroidHealthConnectRecord,
  TransformationOptions
} from './data-transformer';
export { 
  UnitConverter, 
  DataFormatStandardizer, 
  UnitSystem,
  convertUnit,
  convertToMetric,
  convertToImperial,
  standardizeData
} from './unit-converter';
export { 
  EnhancedDataTransformer,
  EnhancedTransformationOptions,
  ConversionSummary,
  transformToMetric,
  transformToImperial,
  standardizeHealthData,
  getConversionPreview
} from './enhanced-data-transformer';
export { 
  HealthDataCache, 
  CachedHealthQueryEngine,
  CacheConfig,
  CacheStats
} from './health-cache';
export { 
  HealthQueryOptimizer,
  BatchHealthQuery,
  BatchHealthResponse,
  PaginationConfig,
  PaginatedHealthResponse,
  OptimizationStats
} from './query-optimizer';
