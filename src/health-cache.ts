import type {
  HealthDataSample,
  HealthDataResponse,
  UnifiedHealthQuery,
  BiometricQuery,
  VitalSignsQuery,
  NutritionQuery,
  SleepQuery,
  ReproductiveHealthQuery,
  ClinicalQuery,
  MobilityQuery,
  EnvironmentalQuery,
  HealthPermission
} from './definitions';

/**
 * Cache entry with TTL and metadata
 */
interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
  queryHash: string;
  dataTypes: string[];
  hitCount: number;
  lastAccessed: number;
}

/**
 * Cache configuration options
 */
export interface CacheConfig {
  defaultTTL: number; // Default TTL in milliseconds
  maxEntries: number; // Maximum number of cache entries
  enableCompression: boolean; // Enable data compression
  persistToDisk: boolean; // Persist cache to local storage
  cleanupInterval: number; // Cleanup interval in milliseconds
}

/**
 * Cache statistics for monitoring
 */
export interface CacheStats {
  totalEntries: number;
  hitRate: number;
  missRate: number;
  totalHits: number;
  totalMisses: number;
  memoryUsage: number; // Estimated memory usage in bytes
  oldestEntry: number; // Timestamp of oldest entry
  newestEntry: number; // Timestamp of newest entry
}

/**
 * Data type specific TTL configurations
 */
const DATA_TYPE_TTL_CONFIG: Record<string, number> = {
  // Fast-changing data (shorter TTL)
  'heart-rate': 5 * 60 * 1000, // 5 minutes
  'blood-pressure': 10 * 60 * 1000, // 10 minutes
  'blood-glucose': 15 * 60 * 1000, // 15 minutes
  'oxygen-saturation': 10 * 60 * 1000, // 10 minutes
  
  // Moderate-changing data (medium TTL)
  'steps': 30 * 60 * 1000, // 30 minutes
  'active-calories': 30 * 60 * 1000, // 30 minutes
  'workouts': 60 * 60 * 1000, // 1 hour
  'sleep-analysis': 2 * 60 * 60 * 1000, // 2 hours
  'sleep-stages': 2 * 60 * 60 * 1000, // 2 hours
  
  // Slow-changing data (longer TTL)
  'height': 24 * 60 * 60 * 1000, // 24 hours
  'weight': 4 * 60 * 60 * 1000, // 4 hours
  'bmi': 4 * 60 * 60 * 1000, // 4 hours
  'body-fat': 12 * 60 * 60 * 1000, // 12 hours
  'lean-body-mass': 12 * 60 * 60 * 1000, // 12 hours
  
  // Nutrition data (medium TTL)
  'dietary-energy': 60 * 60 * 1000, // 1 hour
  'protein': 60 * 60 * 1000, // 1 hour
  'carbohydrates': 60 * 60 * 1000, // 1 hour
  'water': 30 * 60 * 1000, // 30 minutes
  
  // Clinical data (longer TTL)
  'lab-results': 24 * 60 * 60 * 1000, // 24 hours
  'medical-records': 7 * 24 * 60 * 60 * 1000, // 7 days
  'medications': 12 * 60 * 60 * 1000, // 12 hours
  
  // Environmental data (medium TTL)
  'uv-exposure': 60 * 60 * 1000, // 1 hour
  'audio-exposure': 30 * 60 * 1000, // 30 minutes
  'air-quality': 60 * 60 * 1000, // 1 hour
};

/**
 * Health Data Cache with intelligent TTL and invalidation strategies
 */
export class HealthDataCache {
  private cache = new Map<string, CacheEntry>();
  private config: CacheConfig;
  private stats = {
    totalHits: 0,
    totalMisses: 0,
    totalEntries: 0
  };
  private cleanupTimer?: NodeJS.Timeout;

  constructor(config: Partial<CacheConfig> = {}) {
    this.config = {
      defaultTTL: 30 * 60 * 1000, // 30 minutes default
      maxEntries: 1000,
      enableCompression: false,
      persistToDisk: false,
      cleanupInterval: 5 * 60 * 1000, // 5 minutes
      ...config
    };

    this.startCleanupTimer();
    this.loadFromDisk();
  }

  /**
   * Get cached data if available and not expired
   */
  get<T>(queryHash: string): T | null {
    const entry = this.cache.get(queryHash);
    
    if (!entry) {
      this.stats.totalMisses++;
      return null;
    }

    // Check if entry has expired
    if (this.isExpired(entry)) {
      this.cache.delete(queryHash);
      this.stats.totalMisses++;
      return null;
    }

    // Update access statistics
    entry.hitCount++;
    entry.lastAccessed = Date.now();
    this.stats.totalHits++;

    return entry.data;
  }

  /**
   * Store data in cache with intelligent TTL
   */
  set<T>(queryHash: string, data: T, dataTypes: string[] = [], customTTL?: number): void {
    // Calculate intelligent TTL based on data types
    const ttl = customTTL || this.calculateIntelligentTTL(dataTypes);
    
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl,
      queryHash,
      dataTypes,
      hitCount: 0,
      lastAccessed: Date.now()
    };

    // Check if we need to evict entries
    if (this.cache.size >= this.config.maxEntries) {
      this.evictLeastRecentlyUsed();
    }

    this.cache.set(queryHash, entry);
    this.stats.totalEntries = this.cache.size;

    // Persist to disk if enabled
    if (this.config.persistToDisk) {
      this.saveToDisk();
    }
  }

  /**
   * Invalidate cache entries based on data types
   */
  invalidateByDataTypes(dataTypes: string[]): number {
    let invalidatedCount = 0;
    
    for (const [key, entry] of this.cache.entries()) {
      // Check if any of the entry's data types match the invalidation types
      if (entry.dataTypes.some(type => dataTypes.includes(type))) {
        this.cache.delete(key);
        invalidatedCount++;
      }
    }

    this.stats.totalEntries = this.cache.size;
    return invalidatedCount;
  }

  /**
   * Invalidate cache entries based on time range
   */
  invalidateByTimeRange(startDate: string, endDate: string): number {
    let invalidatedCount = 0;
    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();
    
    for (const [key, entry] of this.cache.entries()) {
      // Check if entry timestamp falls within the range
      if (entry.timestamp >= start && entry.timestamp <= end) {
        this.cache.delete(key);
        invalidatedCount++;
      }
    }

    this.stats.totalEntries = this.cache.size;
    return invalidatedCount;
  }

  /**
   * Clear all cache entries
   */
  clear(): void {
    this.cache.clear();
    this.stats.totalEntries = 0;
    
    if (this.config.persistToDisk) {
      this.clearDiskCache();
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const entries = Array.from(this.cache.values());
    const memoryUsage = this.estimateMemoryUsage();
    
    return {
      totalEntries: this.cache.size,
      hitRate: this.stats.totalHits / (this.stats.totalHits + this.stats.totalMisses) || 0,
      missRate: this.stats.totalMisses / (this.stats.totalHits + this.stats.totalMisses) || 0,
      totalHits: this.stats.totalHits,
      totalMisses: this.stats.totalMisses,
      memoryUsage,
      oldestEntry: entries.length > 0 ? Math.min(...entries.map(e => e.timestamp)) : 0,
      newestEntry: entries.length > 0 ? Math.max(...entries.map(e => e.timestamp)) : 0
    };
  }

  /**
   * Generate cache key for health queries
   */
  static generateQueryHash(query: any): string {
    // Create a normalized query object for consistent hashing
    const normalizedQuery = {
      startDate: query.startDate,
      endDate: query.endDate,
      dataType: query.dataType || 'unified',
      dataTypes: query.dataTypes?.sort() || [],
      aggregation: query.aggregation || 'raw',
      limit: query.limit,
      includeSource: query.includeSource || false,
      filter: query.filter ? JSON.stringify(query.filter) : undefined,
      sort: query.sort ? JSON.stringify(query.sort) : undefined
    };

    // Create hash from normalized query
    return this.hashObject(normalizedQuery);
  }

  /**
   * Check if cache entry should be refreshed based on data freshness requirements
   */
  shouldRefresh(queryHash: string, dataTypes: string[]): boolean {
    const entry = this.cache.get(queryHash);
    
    if (!entry) {
      return true; // No cache entry, should fetch fresh data
    }

    // Check if any data type requires more frequent updates
    const criticalDataTypes = ['heart-rate', 'blood-pressure', 'blood-glucose', 'oxygen-saturation'];
    const hasCriticalData = dataTypes.some(type => criticalDataTypes.includes(type));
    
    if (hasCriticalData) {
      // For critical data, refresh if older than 25% of TTL
      const refreshThreshold = entry.ttl * 0.25;
      return (Date.now() - entry.timestamp) > refreshThreshold;
    }

    // For non-critical data, refresh if older than 50% of TTL
    const refreshThreshold = entry.ttl * 0.5;
    return (Date.now() - entry.timestamp) > refreshThreshold;
  }

  /**
   * Preload frequently accessed data types
   */
  async preloadFrequentData(
    dataTypes: string[],
    dateRange: { start: string; end: string },
    queryFunction: (query: any) => Promise<any>
  ): Promise<void> {
    const preloadPromises = dataTypes.map(async (dataType) => {
      const query = {
        startDate: dateRange.start,
        endDate: dateRange.end,
        dataType,
        includeSource: true
      };

      const queryHash = HealthDataCache.generateQueryHash(query);
      
      // Only preload if not already cached
      if (!this.get(queryHash)) {
        try {
          const data = await queryFunction(query);
          this.set(queryHash, data, [dataType]);
        } catch (error) {
          // Silently fail preloading to avoid disrupting main functionality
          console.warn(`Failed to preload data for ${dataType}:`, error);
        }
      }
    });

    await Promise.all(preloadPromises);
  }

  /**
   * Calculate intelligent TTL based on data types
   */
  private calculateIntelligentTTL(dataTypes: string[]): number {
    if (dataTypes.length === 0) {
      return this.config.defaultTTL;
    }

    // Find the shortest TTL among the data types (most restrictive)
    let shortestTTL = this.config.defaultTTL;
    
    for (const dataType of dataTypes) {
      const typeTTL = DATA_TYPE_TTL_CONFIG[dataType];
      if (typeTTL && typeTTL < shortestTTL) {
        shortestTTL = typeTTL;
      }
    }

    return shortestTTL;
  }

  /**
   * Check if cache entry has expired
   */
  private isExpired(entry: CacheEntry): boolean {
    return (Date.now() - entry.timestamp) > entry.ttl;
  }

  /**
   * Evict least recently used entries
   */
  private evictLeastRecentlyUsed(): void {
    let oldestEntry: [string, CacheEntry] | null = null;
    let oldestTime = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccessed < oldestTime) {
        oldestTime = entry.lastAccessed;
        oldestEntry = [key, entry];
      }
    }

    if (oldestEntry) {
      this.cache.delete(oldestEntry[0]);
    }
  }

  /**
   * Start cleanup timer for expired entries
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredEntries();
    }, this.config.cleanupInterval);
  }

  /**
   * Clean up expired cache entries
   */
  private cleanupExpiredEntries(): void {
    const expiredKeys: string[] = [];
    
    for (const [key, entry] of this.cache.entries()) {
      if (this.isExpired(entry)) {
        expiredKeys.push(key);
      }
    }

    for (const key of expiredKeys) {
      this.cache.delete(key);
    }

    this.stats.totalEntries = this.cache.size;
  }

  /**
   * Estimate memory usage of cache
   */
  private estimateMemoryUsage(): number {
    let totalSize = 0;
    
    for (const entry of this.cache.values()) {
      // Rough estimation of memory usage
      totalSize += JSON.stringify(entry.data).length * 2; // UTF-16 encoding
      totalSize += entry.queryHash.length * 2;
      totalSize += entry.dataTypes.join(',').length * 2;
      totalSize += 64; // Overhead for entry metadata
    }

    return totalSize;
  }

  /**
   * Create hash from object
   */
  private static hashObject(obj: any): string {
    const str = JSON.stringify(obj);
    let hash = 0;
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    
    return hash.toString(36);
  }

  /**
   * Save cache to disk (localStorage)
   */
  private saveToDisk(): void {
    if (typeof localStorage === 'undefined') return;
    
    try {
      const cacheData = Array.from(this.cache.entries());
      localStorage.setItem('health-cache', JSON.stringify(cacheData));
      localStorage.setItem('health-cache-stats', JSON.stringify(this.stats));
    } catch (error) {
      console.warn('Failed to save cache to disk:', error);
    }
  }

  /**
   * Load cache from disk (localStorage)
   */
  private loadFromDisk(): void {
    if (!this.config.persistToDisk || typeof localStorage === 'undefined') return;
    
    try {
      const cacheData = localStorage.getItem('health-cache');
      const statsData = localStorage.getItem('health-cache-stats');
      
      if (cacheData) {
        const entries: [string, CacheEntry][] = JSON.parse(cacheData);
        
        // Filter out expired entries during load
        for (const [key, entry] of entries) {
          if (!this.isExpired(entry)) {
            this.cache.set(key, entry);
          }
        }
      }
      
      if (statsData) {
        this.stats = { ...this.stats, ...JSON.parse(statsData) };
      }
      
      this.stats.totalEntries = this.cache.size;
    } catch (error) {
      console.warn('Failed to load cache from disk:', error);
    }
  }

  /**
   * Clear disk cache
   */
  private clearDiskCache(): void {
    if (typeof localStorage === 'undefined') return;
    
    try {
      localStorage.removeItem('health-cache');
      localStorage.removeItem('health-cache-stats');
    } catch (error) {
      console.warn('Failed to clear disk cache:', error);
    }
  }

  /**
   * Destroy cache and cleanup resources
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    this.clear();
  }
}

/**
 * Cached Health Query Engine
 * Wraps query functions with intelligent caching
 */
export class CachedHealthQueryEngine {
  private cache: HealthDataCache;

  constructor(cacheConfig?: Partial<CacheConfig>) {
    this.cache = new HealthDataCache(cacheConfig);
  }

  /**
   * Execute cached query with fallback to actual query function
   */
  async executeCachedQuery<T>(
    query: any,
    queryFunction: () => Promise<T>,
    dataTypes: string[] = []
  ): Promise<T> {
    const queryHash = HealthDataCache.generateQueryHash(query);
    
    // Try to get from cache first
    const cachedResult = this.cache.get<T>(queryHash);
    if (cachedResult) {
      return cachedResult;
    }

    // Execute actual query
    const result = await queryFunction();
    
    // Cache the result
    this.cache.set(queryHash, result, dataTypes);
    
    return result;
  }

  /**
   * Invalidate cache for specific data types
   */
  invalidateDataTypes(dataTypes: string[]): number {
    return this.cache.invalidateByDataTypes(dataTypes);
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): CacheStats {
    return this.cache.getStats();
  }

  /**
   * Clear all cached data
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get the underlying cache instance
   */
  getCache(): HealthDataCache {
    return this.cache;
  }
}