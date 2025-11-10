import type {
  HealthDataSample,
  DataSource,
  DataQualityMetrics,
  SourceReliability
} from './definitions';

/**
 * Known reliable health data sources with their reliability ratings
 */
const KNOWN_SOURCES: Record<string, SourceReliability> = {
  // Apple Health sources
  'com.apple.health': {
    bundleId: 'com.apple.health',
    rating: 0.95,
    reason: 'Official Apple Health app'
  },
  'com.apple.Health': {
    bundleId: 'com.apple.Health',
    rating: 0.95,
    reason: 'Official Apple Health app'
  },
  // Google Health Connect
  'com.google.android.apps.healthdata': {
    bundleId: 'com.google.android.apps.healthdata',
    rating: 0.95,
    reason: 'Official Google Health Connect'
  },
  // Popular fitness apps
  'com.fitbit.FitbitMobile': {
    bundleId: 'com.fitbit.FitbitMobile',
    rating: 0.90,
    reason: 'Fitbit official app'
  },
  'com.nike.omega': {
    bundleId: 'com.nike.omega',
    rating: 0.85,
    reason: 'Nike Run Club'
  },
  'com.strava': {
    bundleId: 'com.strava',
    rating: 0.85,
    reason: 'Strava fitness tracking'
  },
  'com.myfitnesspal.android': {
    bundleId: 'com.myfitnesspal.android',
    rating: 0.80,
    reason: 'MyFitnessPal nutrition tracking'
  },
  // Medical device manufacturers
  'com.omron': {
    bundleId: 'com.omron',
    rating: 0.95,
    reason: 'Omron medical devices'
  },
  'com.withings': {
    bundleId: 'com.withings',
    rating: 0.90,
    reason: 'Withings health devices'
  }
};

/**
 * Data Quality Engine
 * Handles source attribution and quality scoring for health data
 */
export class DataQualityEngine {
  private customSourceRatings: Map<string, SourceReliability>;

  constructor() {
    this.customSourceRatings = new Map();
  }

  /**
   * Add or update a custom source reliability rating
   */
  setSourceReliability(source: SourceReliability): void {
    this.customSourceRatings.set(source.bundleId, source);
  }

  /**
   * Get reliability rating for a source
   */
  getSourceReliability(bundleId: string): number {
    // Check custom ratings first
    if (this.customSourceRatings.has(bundleId)) {
      return this.customSourceRatings.get(bundleId)!.rating;
    }

    // Check known sources
    if (KNOWN_SOURCES[bundleId]) {
      return KNOWN_SOURCES[bundleId].rating;
    }

    // Check for partial matches (e.g., com.apple.* should get high rating)
    for (const [knownId, source] of Object.entries(KNOWN_SOURCES)) {
      if (bundleId.startsWith(knownId) || knownId.startsWith(bundleId)) {
        return source.rating * 0.9; // Slightly lower for partial matches
      }
    }

    // Default rating for unknown sources
    return 0.5;
  }

  /**
   * Enhance samples with source reliability information
   */
  enhanceSamplesWithReliability(samples: HealthDataSample[]): HealthDataSample[] {
    return samples.map(sample => {
      const bundleId = sample.sourceBundleId || '';
      const reliability = this.getSourceReliability(bundleId);
      
      return {
        ...sample,
        sourceReliability: reliability
      };
    });
  }

  /**
   * Extract detailed source information from samples
   */
  extractDetailedSources(samples: HealthDataSample[]): DataSource[] {
    const sourceMap = new Map<string, DataSource>();
    const sourceSampleCounts = new Map<string, number>();
    const sourceLastSync = new Map<string, string>();

    for (const sample of samples) {
      const key = sample.sourceBundleId || sample.source;
      
      // Count samples per source
      sourceSampleCounts.set(key, (sourceSampleCounts.get(key) || 0) + 1);
      
      // Track latest sync time
      const currentLastSync = sourceLastSync.get(key);
      if (!currentLastSync || new Date(sample.timestamp) > new Date(currentLastSync)) {
        sourceLastSync.set(key, sample.timestamp);
      }
      
      // Build source info
      if (!sourceMap.has(key)) {
        const reliability = this.getSourceReliability(sample.sourceBundleId || '');
        
        sourceMap.set(key, {
          name: sample.source,
          bundleId: sample.sourceBundleId || '',
          device: sample.device,
          reliability,
          sampleCount: 0,
          lastSyncTime: sample.timestamp
        });
      }
    }

    // Update sample counts and last sync times
    const sources = Array.from(sourceMap.values());
    for (const source of sources) {
      const key = source.bundleId || source.name;
      source.sampleCount = sourceSampleCounts.get(key) || 0;
      source.lastSyncTime = sourceLastSync.get(key);
    }

    // Sort by reliability and sample count
    return sources.sort((a, b) => {
      const reliabilityDiff = (b.reliability || 0) - (a.reliability || 0);
      if (Math.abs(reliabilityDiff) > 0.1) {
        return reliabilityDiff;
      }
      return (b.sampleCount || 0) - (a.sampleCount || 0);
    });
  }

  /**
   * Calculate comprehensive data quality metrics
   */
  calculateQualityMetrics(
    samples: HealthDataSample[],
    requestedDataTypes: number,
    dateRange: { start: string; end: string }
  ): DataQualityMetrics {
    const completeness = this.calculateCompleteness(samples, requestedDataTypes);
    const accuracy = this.calculateAccuracy(samples);
    const timeliness = this.calculateTimeliness(samples, dateRange);
    const consistency = this.calculateConsistency(samples);
    const reliability = this.calculateReliability(samples);

    const overall = (completeness + accuracy + timeliness + consistency + reliability) / 5;

    return {
      completeness,
      accuracy,
      timeliness,
      consistency,
      reliability,
      overall: overall > 0.7 ? 'high' : overall > 0.4 ? 'medium' : 'low'
    };
  }

  /**
   * Calculate completeness score
   * Based on coverage of requested data types
   */
  private calculateCompleteness(samples: HealthDataSample[], requestedTypes: number): number {
    if (requestedTypes === 0) return 0;
    
    const receivedTypes = new Set(samples.map(s => s.dataType)).size;
    return Math.min(1, receivedTypes / requestedTypes);
  }

  /**
   * Calculate accuracy score
   * Based on presence of source metadata
   */
  private calculateAccuracy(samples: HealthDataSample[]): number {
    if (samples.length === 0) return 0;

    let score = 0;
    for (const sample of samples) {
      let sampleScore = 0;
      
      // Has source name
      if (sample.source && sample.source !== 'Unknown') {
        sampleScore += 0.3;
      }
      
      // Has bundle ID
      if (sample.sourceBundleId) {
        sampleScore += 0.3;
      }
      
      // Has device info
      if (sample.device) {
        sampleScore += 0.2;
      }
      
      // Has valid value
      if (sample.value !== undefined && sample.value !== null) {
        sampleScore += 0.2;
      }
      
      score += sampleScore;
    }

    return score / samples.length;
  }

  /**
   * Calculate timeliness score
   * Based on data recency relative to query range
   */
  private calculateTimeliness(
    samples: HealthDataSample[],
    dateRange: { start: string; end: string }
  ): number {
    if (samples.length === 0) return 0;

    const now = Date.now();
    const rangeEnd = new Date(dateRange.end).getTime();
    const rangeStart = new Date(dateRange.start).getTime();
    const rangeDuration = rangeEnd - rangeStart;

    let totalScore = 0;
    for (const sample of samples) {
      const sampleTime = new Date(sample.timestamp).getTime();
      
      // Data within the requested range gets higher score
      if (sampleTime >= rangeStart && sampleTime <= rangeEnd) {
        // More recent data within range gets higher score
        const ageWithinRange = rangeEnd - sampleTime;
        const recencyScore = 1 - (ageWithinRange / rangeDuration) * 0.3;
        totalScore += recencyScore;
      } else {
        // Data outside range gets lower score based on how old it is
        const age = now - sampleTime;
        const dayMs = 24 * 60 * 60 * 1000;
        const ageScore = Math.max(0, 1 - (age / (30 * dayMs)));
        totalScore += ageScore * 0.5;
      }
    }

    return totalScore / samples.length;
  }

  /**
   * Calculate consistency score
   * Based on data distribution and source diversity
   */
  private calculateConsistency(samples: HealthDataSample[]): number {
    if (samples.length === 0) return 0;

    // Check temporal consistency (even distribution over time)
    const timestamps = samples.map(s => new Date(s.timestamp).getTime()).sort((a, b) => a - b);
    
    if (timestamps.length < 2) return 0.5;

    const intervals: number[] = [];
    for (let i = 1; i < timestamps.length; i++) {
      intervals.push(timestamps[i] - timestamps[i - 1]);
    }

    // Calculate coefficient of variation for intervals
    const avgInterval = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const variance = intervals.reduce((acc, interval) => {
      return acc + Math.pow(interval - avgInterval, 2);
    }, 0) / intervals.length;
    const stdDev = Math.sqrt(variance);
    const cv = avgInterval > 0 ? stdDev / avgInterval : 0;

    // Lower CV means more consistent intervals
    const temporalConsistency = Math.max(0, 1 - cv);

    // Check source consistency (not too many different sources)
    const sources = new Set(samples.map(s => s.sourceBundleId || s.source));
    const sourceConsistency = Math.min(1, 3 / Math.max(1, sources.size));

    return (temporalConsistency + sourceConsistency) / 2;
  }

  /**
   * Calculate reliability score
   * Based on source reputation and data quality
   */
  private calculateReliability(samples: HealthDataSample[]): number {
    if (samples.length === 0) return 0;

    let totalReliability = 0;
    for (const sample of samples) {
      const bundleId = sample.sourceBundleId || '';
      const sourceReliability = this.getSourceReliability(bundleId);
      totalReliability += sourceReliability;
    }

    return totalReliability / samples.length;
  }

  /**
   * Identify potential data quality issues
   */
  identifyQualityIssues(samples: HealthDataSample[]): string[] {
    const issues: string[] = [];

    if (samples.length === 0) {
      issues.push('No data samples available');
      return issues;
    }

    // Check for missing source information
    const samplesWithoutSource = samples.filter(s => !s.source || s.source === 'Unknown');
    if (samplesWithoutSource.length > samples.length * 0.3) {
      issues.push(`${Math.round(samplesWithoutSource.length / samples.length * 100)}% of samples lack source information`);
    }

    // Check for low reliability sources
    const lowReliabilitySamples = samples.filter(s => {
      const reliability = this.getSourceReliability(s.sourceBundleId || '');
      return reliability < 0.5;
    });
    if (lowReliabilitySamples.length > samples.length * 0.2) {
      issues.push(`${Math.round(lowReliabilitySamples.length / samples.length * 100)}% of samples from low-reliability sources`);
    }

    // Check for data gaps
    const timestamps = samples.map(s => new Date(s.timestamp).getTime()).sort((a, b) => a - b);
    if (timestamps.length >= 2) {
      const avgInterval = (timestamps[timestamps.length - 1] - timestamps[0]) / (timestamps.length - 1);
      const dayMs = 24 * 60 * 60 * 1000;
      
      for (let i = 1; i < timestamps.length; i++) {
        const gap = timestamps[i] - timestamps[i - 1];
        if (gap > avgInterval * 3 && gap > dayMs) {
          issues.push(`Data gap detected: ${Math.round(gap / dayMs)} days between samples`);
          break;
        }
      }
    }

    // Check for duplicate timestamps
    const timestampCounts = new Map<string, number>();
    for (const sample of samples) {
      const ts = sample.timestamp;
      timestampCounts.set(ts, (timestampCounts.get(ts) || 0) + 1);
    }
    const duplicates = Array.from(timestampCounts.values()).filter(count => count > 1).length;
    if (duplicates > 0) {
      issues.push(`${duplicates} duplicate timestamps detected`);
    }

    return issues;
  }

  /**
   * Get recommendations for improving data quality
   */
  getQualityRecommendations(metrics: DataQualityMetrics): string[] {
    const recommendations: string[] = [];

    if (metrics.completeness < 0.7) {
      recommendations.push('Request additional permissions to access more health data types');
    }

    if (metrics.accuracy < 0.7) {
      recommendations.push('Ensure health apps are properly configured to share data with source attribution');
    }

    if (metrics.timeliness < 0.7) {
      recommendations.push('Sync health data more frequently to get recent measurements');
    }

    if (metrics.consistency < 0.7) {
      recommendations.push('Encourage regular data collection for more consistent health tracking');
    }

    if (metrics.reliability < 0.7) {
      recommendations.push('Use certified health devices and official apps for better data reliability');
    }

    if (recommendations.length === 0) {
      recommendations.push('Data quality is good - continue current practices');
    }

    return recommendations;
  }
}
