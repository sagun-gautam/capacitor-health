import { registerPlugin } from '@capacitor/core';

import type { HealthPlugin, UnifiedHealthQuery, HealthDataResponse } from './definitions';
import { UnifiedHealthQueryEngine } from './unified-query-engine';

const HealthPluginNative = registerPlugin<HealthPlugin>('HealthPlugin', {});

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

// Enhanced Health plugin with unified query support
export const Health: HealthPlugin = {
  ...HealthPluginNative,
  
  // Override queryUnifiedHealthData with our implementation
  async queryUnifiedHealthData(request: UnifiedHealthQuery): Promise<HealthDataResponse> {
    const engine = getQueryEngine();
    return engine.executeQuery(request);
  }
};

export * from './definitions';
export { UnifiedHealthQueryEngine } from './unified-query-engine';
export { DataQualityEngine } from './data-quality-engine';
