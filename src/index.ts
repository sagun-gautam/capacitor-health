import { registerPlugin, Capacitor } from '@capacitor/core';

import type {
  HealthPlugin,
  UnifiedHealthQuery,
  HealthDataResponse,
  PermissionsRequest,
  PermissionResponse,
  PermissionCategory
} from './definitions';
import { UnifiedHealthQueryEngine } from './unified-query-engine';
import { PermissionManager } from './permission-manager';

const HealthPluginNative = registerPlugin<HealthPlugin>('HealthPlugin', {});

// Detect platform
const platform = Capacitor.getPlatform() as 'ios' | 'android' | 'web';

// Create unified query engine instance
let queryEngine: UnifiedHealthQueryEngine | null = null;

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

// Enhanced Health plugin with unified query support and improved permission management
export const Health: HealthPlugin = {
  ...HealthPluginNative,

  // Override queryUnifiedHealthData with our implementation
  async queryUnifiedHealthData(request: UnifiedHealthQuery): Promise<HealthDataResponse> {
    const engine = getQueryEngine();
    return engine.executeQuery(request);
  },

  // Enhanced permission request with category support and platform-specific optimization
  async requestHealthPermissions(request: PermissionsRequest): Promise<PermissionResponse> {
    // Validate request
    const validation = PermissionManager.validateRequest(request);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Expand categories into individual permissions
    const expandedPermissions = PermissionManager.expandPermissions(request);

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

    // Enhance response with additional metadata and platform-specific guidance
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
  },

  // Enhanced permission check with category support and platform-specific optimization
  async checkHealthPermissions(request: PermissionsRequest): Promise<PermissionResponse> {
    // Validate request
    const validation = PermissionManager.validateRequest(request);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Expand categories into individual permissions
    const expandedPermissions = PermissionManager.expandPermissions(request);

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
