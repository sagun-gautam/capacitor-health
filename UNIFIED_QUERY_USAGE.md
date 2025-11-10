# Unified Query Engine Usage Guide

The Unified Query Engine provides a powerful way to query multiple health data types in a single request with advanced filtering, aggregation, and quality analysis capabilities.

## Basic Usage

### Simple Query Across Multiple Data Types

```typescript
import { Health } from '@capacitor-health/plugin';

// Query multiple health data types at once
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: [
    'READ_WEIGHT',
    'READ_HEIGHT',
    'READ_BLOOD_PRESSURE',
    'READ_HEART_RATE_VARIABILITY',
    'READ_SLEEP_ANALYSIS'
  ],
  includeSource: true
});

console.log(`Retrieved ${response.data.length} samples`);
console.log(`Data quality: ${response.metadata.dataQuality.overall}`);
console.log(`Sources: ${response.metadata.sources.map(s => s.name).join(', ')}`);
```

## Advanced Features

### Time-Based Aggregation

```typescript
// Get daily averages for the past month
const dailyAverages = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_BLOOD_PRESSURE'],
  aggregation: 'daily',
  includeSource: true
});

// Get weekly summaries
const weeklySummaries = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-03-31T23:59:59.999Z',
  dataTypes: ['READ_STEPS', 'READ_ACTIVE_CALORIES'],
  aggregation: 'weekly'
});
```

### Filtering Data

```typescript
// Filter by value range
const filteredData = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT'],
  filter: {
    minValue: 60,
    maxValue: 100
  }
});

// Filter by data source
const appleHealthOnly = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_HEART_RATE', 'READ_STEPS'],
  filter: {
    sources: ['com.apple.health']
  }
});

// Filter by data quality
const highQualityOnly = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_BLOOD_PRESSURE', 'READ_BLOOD_GLUCOSE'],
  filter: {
    dataQuality: 'high'
  }
});

// Exclude specific sources
const excludeManualEntry = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_NUTRITION'],
  filter: {
    excludeSources: ['manual-entry', 'unknown']
  }
});
```

### Sorting Results

```typescript
// Sort by timestamp (newest first)
const recentFirst = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_HEIGHT'],
  sort: {
    field: 'timestamp',
    order: 'desc'
  }
});

// Sort by value (highest first)
const highestFirst = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_BLOOD_PRESSURE'],
  sort: {
    field: 'value',
    order: 'desc'
  }
});

// Sort by data source
const sortedBySource = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_STEPS', 'READ_HEART_RATE'],
  sort: {
    field: 'source',
    order: 'asc'
  }
});
```

### Limiting Results

```typescript
// Get only the 10 most recent samples
const latest10 = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT'],
  sort: {
    field: 'timestamp',
    order: 'desc'
  },
  limit: 10
});
```

## Data Quality Analysis

### Understanding Quality Metrics

The response metadata includes comprehensive quality metrics:

```typescript
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_BLOOD_PRESSURE'],
  includeSource: true
});

const quality = response.metadata.dataQuality;
console.log('Quality Metrics:');
console.log(`  Completeness: ${(quality.completeness * 100).toFixed(1)}%`);
console.log(`  Accuracy: ${(quality.accuracy * 100).toFixed(1)}%`);
console.log(`  Timeliness: ${(quality.timeliness * 100).toFixed(1)}%`);
console.log(`  Consistency: ${(quality.consistency * 100).toFixed(1)}%`);
console.log(`  Reliability: ${(quality.reliability * 100).toFixed(1)}%`);
console.log(`  Overall: ${quality.overall}`);
```

### Source Attribution

Each data source includes detailed information:

```typescript
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_STEPS', 'READ_HEART_RATE'],
  includeSource: true
});

response.metadata.sources.forEach(source => {
  console.log(`Source: ${source.name}`);
  console.log(`  Bundle ID: ${source.bundleId}`);
  console.log(`  Device: ${source.device || 'N/A'}`);
  console.log(`  Reliability: ${((source.reliability || 0) * 100).toFixed(1)}%`);
  console.log(`  Sample Count: ${source.sampleCount}`);
  console.log(`  Last Sync: ${source.lastSyncTime}`);
});
```

## Advanced Usage with Query Engine

For more advanced use cases, you can access the query engine directly:

```typescript
import { Health, UnifiedHealthQueryEngine, DataQualityEngine } from '@capacitor-health/plugin';

// Get the query engine instance (internal use)
// Note: This is typically handled automatically by the Health plugin

// Analyze data quality
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_BLOOD_PRESSURE']
});

// The quality engine provides additional analysis methods
const qualityEngine = new DataQualityEngine();

// Identify specific quality issues
const issues = qualityEngine.identifyQualityIssues(response.data);
console.log('Quality Issues:', issues);

// Get recommendations for improvement
const recommendations = qualityEngine.getQualityRecommendations(
  response.metadata.dataQuality
);
console.log('Recommendations:', recommendations);
```

## Combining Multiple Features

```typescript
// Complex query with all features
const comprehensiveQuery = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  
  // Query multiple data types
  dataTypes: [
    'READ_WEIGHT',
    'READ_HEIGHT',
    'READ_BLOOD_PRESSURE',
    'READ_HEART_RATE_VARIABILITY',
    'READ_SLEEP_ANALYSIS',
    'READ_STEPS',
    'READ_ACTIVE_CALORIES'
  ],
  
  // Aggregate by day
  aggregation: 'daily',
  
  // Filter for high quality data only
  filter: {
    dataQuality: 'high',
    excludeSources: ['manual-entry']
  },
  
  // Sort by timestamp (newest first)
  sort: {
    field: 'timestamp',
    order: 'desc'
  },
  
  // Limit to 30 most recent days
  limit: 30,
  
  // Include source attribution
  includeSource: true
});

// Process results
console.log(`Retrieved ${comprehensiveQuery.data.length} daily summaries`);
console.log(`Overall quality: ${comprehensiveQuery.metadata.dataQuality.overall}`);
console.log(`Data from ${comprehensiveQuery.metadata.sources.length} sources`);
```

## Best Practices

1. **Request Only What You Need**: Specify only the data types you actually need to improve performance.

2. **Use Aggregation for Large Datasets**: When querying long time periods, use aggregation to reduce data volume.

3. **Filter Early**: Apply filters in the query rather than filtering results in your app.

4. **Monitor Data Quality**: Check quality metrics to ensure reliable health insights.

5. **Handle Missing Data**: Not all data types may be available for all users.

```typescript
const response = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_HEIGHT']
});

// Check if we got data for all requested types
const receivedTypes = new Set(response.data.map(s => s.dataType));
const requestedTypes = ['weight', 'height'];

requestedTypes.forEach(type => {
  if (!receivedTypes.has(type)) {
    console.log(`No data available for ${type}`);
  }
});
```

## Error Handling

```typescript
try {
  const response = await Health.queryUnifiedHealthData({
    startDate: '2024-01-01T00:00:00.000Z',
    endDate: '2024-01-31T23:59:59.999Z',
    dataTypes: ['READ_WEIGHT', 'READ_BLOOD_PRESSURE']
  });
  
  // Check data quality
  if (response.metadata.dataQuality.overall === 'low') {
    console.warn('Data quality is low, results may be unreliable');
  }
  
  // Process data
  processHealthData(response.data);
  
} catch (error) {
  console.error('Failed to query health data:', error);
  // Handle error appropriately
}
```

## Performance Tips

1. **Use Appropriate Time Ranges**: Shorter time ranges return faster.
2. **Leverage Caching**: The engine caches frequently accessed data.
3. **Batch Requests**: Query multiple types together rather than separately.
4. **Use Limits**: Apply limits to prevent loading excessive data.
5. **Choose Appropriate Aggregation**: Daily aggregation is usually sufficient for trends.

```typescript
// Good: Efficient query
const efficient = await Health.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['READ_WEIGHT', 'READ_HEIGHT'],
  aggregation: 'daily',
  limit: 31
});

// Less efficient: Raw data for long period
const lessEfficient = await Health.queryUnifiedHealthData({
  startDate: '2023-01-01T00:00:00.000Z',
  endDate: '2024-12-31T23:59:59.999Z',
  dataTypes: ['READ_STEPS'], // Could return thousands of samples
  aggregation: 'raw'
});
```
