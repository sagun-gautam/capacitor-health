# Performance Optimization and Caching Usage Guide

This document demonstrates how to use the new performance optimization and caching features in the Capacitor Health Plugin.

## Features Overview

### 1. Intelligent Data Caching with TTL
- Automatic caching of health data queries with data-type-specific TTL
- Cache invalidation strategies based on data freshness requirements
- Persistent cache storage with cleanup mechanisms

### 2. Query Optimization and Batch Processing
- Batch query processing for multiple data types
- Query merging and optimization to reduce API calls
- Pagination support for large health datasets

## Basic Usage

### Using Cached Queries

```typescript
import { Health } from '@capacitor-community/health';

// Regular query - automatically cached
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-02T00:00:00.000Z',
  dataTypes: ['READ_STEPS', 'READ_HEART_RATE', 'READ_WEIGHT'],
  aggregation: 'daily',
  includeSource: true
});

// Subsequent identical queries will be served from cache
// Cache TTL varies by data type:
// - Steps: 30 minutes
// - Heart rate: 5 minutes  
// - Weight: 4 hours
```

### Batch Query Processing

```typescript
import { Health, BatchHealthQuery } from '@capacitor-community/health';

const batchQuery: BatchHealthQuery = {
  queries: [
    {
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-01-02T00:00:00.000Z',
      dataTypes: ['READ_STEPS', 'READ_ACTIVE_CALORIES'],
      aggregation: 'hourly'
    },
    {
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-01-02T00:00:00.000Z',
      dataTypes: ['READ_HEART_RATE', 'READ_BLOOD_PRESSURE'],
      aggregation: 'raw'
    },
    {
      startDate: '2024-01-01T00:00:00.000Z',
      endDate: '2024-01-02T00:00:00.000Z',
      dataTypes: ['READ_SLEEP_ANALYSIS', 'READ_SLEEP_STAGES'],
      aggregation: 'daily'
    }
  ],
  maxConcurrency: 3,
  failFast: false,
  timeout: 30000
};

const batchResponse = await Health.queryBatchHealthData(batchQuery);

console.log(`Batch completed: ${batchResponse.successCount} successful, ${batchResponse.errorCount} failed`);
console.log(`Total execution time: ${batchResponse.totalExecutionTime}ms`);
console.log(`Optimizations applied: ${batchResponse.metadata.optimizations.join(', ')}`);

// Process individual results
batchResponse.results.forEach((result, index) => {
  if (result.response) {
    console.log(`Query ${index + 1} succeeded with ${result.response.data.length} samples`);
  } else if (result.error) {
    console.log(`Query ${index + 1} failed: ${result.error.message}`);
  }
});
```

### Paginated Queries for Large Datasets

```typescript
import { Health, PaginationConfig } from '@capacitor-community/health';

const paginationConfig: PaginationConfig = {
  pageSize: 1000,
  maxPages: 10,
  sortBy: 'timestamp',
  sortOrder: 'desc'
};

const paginatedResponse = await Health.queryPaginatedHealthData(
  {
    startDate: '2024-01-01T00:00:00.000Z',
    endDate: '2024-12-31T23:59:59.999Z',
    dataTypes: ['READ_STEPS', 'READ_HEART_RATE'],
    aggregation: 'raw'
  },
  paginationConfig
);

console.log(`Page 1 of ${paginatedResponse.pagination.totalPages}`);
console.log(`Total items: ${paginatedResponse.pagination.totalItems}`);
console.log(`Has next page: ${paginatedResponse.pagination.hasNextPage}`);

// Process paginated data
paginatedResponse.data.forEach(sample => {
  console.log(`${sample.dataType}: ${sample.value} at ${sample.timestamp}`);
});
```

## Cache Management

### Get Cache Statistics

```typescript
const cacheStats = Health.getCacheStats();

console.log(`Cache entries: ${cacheStats.totalEntries}`);
console.log(`Hit rate: ${(cacheStats.hitRate * 100).toFixed(2)}%`);
console.log(`Memory usage: ${(cacheStats.memoryUsage / 1024).toFixed(2)} KB`);
```

### Clear Cache

```typescript
// Clear all cached data
Health.clearHealthDataCache();

// Or invalidate specific data types
const invalidatedCount = Health.invalidateCacheForDataTypes([
  'steps', 'heart-rate', 'blood-pressure'
]);
console.log(`Invalidated ${invalidatedCount} cache entries`);
```

## Advanced Configuration

### Custom Cache Configuration

```typescript
import { HealthDataCache, CacheConfig } from '@capacitor-community/health';

const customCacheConfig: CacheConfig = {
  defaultTTL: 60 * 60 * 1000, // 1 hour default
  maxEntries: 2000,
  enableCompression: true,
  persistToDisk: true,
  cleanupInterval: 10 * 60 * 1000 // 10 minutes
};

// Create custom cached query engine
const customCache = new HealthDataCache(customCacheConfig);
```

### Query Optimization

```typescript
import { HealthQueryOptimizer } from '@capacitor-community/health';

const optimizer = new HealthQueryOptimizer({
  maxConcurrentQueries: 8,
  queryTimeoutMs: 45000,
  batchSizeLimit: 50
});

// Optimize a batch of queries
const queries = [
  // ... multiple UnifiedHealthQuery objects
];

const { optimizedQueries, stats } = optimizer.optimizeBatch(queries);

console.log(`Reduced queries from ${stats.originalQueryCount} to ${stats.optimizedQueryCount}`);
console.log(`Estimated time saved: ${stats.estimatedTimeSaved}ms`);
console.log(`Optimizations: ${stats.optimizationsApplied.join(', ')}`);
```

## Data Type Specific TTL

The caching system uses intelligent TTL based on data type characteristics:

### Fast-changing data (shorter TTL)
- Heart rate: 5 minutes
- Blood pressure: 10 minutes  
- Blood glucose: 15 minutes
- Oxygen saturation: 10 minutes

### Moderate-changing data (medium TTL)
- Steps: 30 minutes
- Active calories: 30 minutes
- Workouts: 1 hour
- Sleep analysis: 2 hours

### Slow-changing data (longer TTL)
- Height: 24 hours
- Weight: 4 hours
- Body fat: 12 hours
- Medical records: 7 days

## Performance Benefits

### Query Optimization
- **Query Merging**: Compatible queries are automatically merged to reduce API calls
- **Date Range Optimization**: Overlapping date ranges are consolidated
- **Priority Ordering**: Time-sensitive data types are prioritized
- **Duplicate Removal**: Identical queries are deduplicated

### Caching Benefits
- **Reduced API Calls**: Frequently accessed data is served from cache
- **Faster Response Times**: Cache hits return data instantly
- **Intelligent Invalidation**: Cache is invalidated based on data freshness requirements
- **Persistent Storage**: Cache survives app restarts

### Batch Processing
- **Concurrent Execution**: Multiple queries run in parallel
- **Error Isolation**: Individual query failures don't affect the batch
- **Progress Tracking**: Monitor batch execution progress
- **Timeout Protection**: Prevent hanging queries

## Best Practices

1. **Use Batch Queries** for multiple data types to benefit from optimization
2. **Monitor Cache Stats** to tune cache configuration
3. **Invalidate Cache** when you know data has changed externally
4. **Use Pagination** for large date ranges to avoid memory issues
5. **Set Appropriate Timeouts** based on your app's requirements

## Error Handling

```typescript
try {
  const response = await Health.queryBatchHealthData(batchQuery);
  
  // Check for partial failures
  if (response.errorCount > 0) {
    console.warn(`${response.errorCount} queries failed out of ${response.results.length}`);
    
    // Handle individual errors
    response.results.forEach((result, index) => {
      if (result.error) {
        console.error(`Query ${index + 1} error:`, result.error.message);
      }
    });
  }
} catch (error) {
  console.error('Batch query failed completely:', error);
}
```

This performance optimization system provides significant improvements in query speed, reduces API calls, and provides better user experience through intelligent caching and batch processing.