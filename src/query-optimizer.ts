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
  HealthDataFilter,
  HealthDataSort
} from './definitions';

/**
 * Batch query request for multiple data types
 */
export interface BatchHealthQuery {
  queries: UnifiedHealthQuery[];
  maxConcurrency?: number;
  priorityOrder?: 'timestamp' | 'dataType' | 'custom';
  customPriorities?: Record<string, number>;
  failFast?: boolean; // Stop on first error
  timeout?: number; // Overall timeout in milliseconds
}

/**
 * Batch query response with individual results
 */
export interface BatchHealthResponse {
  results: Array<{
    query: UnifiedHealthQuery;
    response?: HealthDataResponse;
    error?: Error;
    executionTime: number;
  }>;
  totalExecutionTime: number;
  successCount: number;
  errorCount: number;
  metadata: {
    batchId: string;
    timestamp: string;
    optimizations: string[];
  };
}

/**
 * Pagination configuration for large datasets
 */
export interface PaginationConfig {
  pageSize: number;
  maxPages?: number;
  sortBy?: 'timestamp' | 'value' | 'dataType';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Paginated query response
 */
export interface PaginatedHealthResponse {
  data: HealthDataSample[];
  pagination: {
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalItems: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
  metadata: HealthDataResponse['metadata'];
}

/**
 * Query optimization statistics
 */
export interface OptimizationStats {
  originalQueryCount: number;
  optimizedQueryCount: number;
  reductionPercentage: number;
  estimatedTimeSaved: number; // in milliseconds
  optimizationsApplied: string[];
}

/**
 * Query execution plan
 */
interface QueryExecutionPlan {
  batches: Array<{
    queries: UnifiedHealthQuery[];
    estimatedTime: number;
    priority: number;
  }>;
  totalEstimatedTime: number;
  optimizations: string[];
}

/**
 * Health Query Optimizer
 * Optimizes and batches health data queries for better performance
 */
export class HealthQueryOptimizer {
  private readonly maxConcurrentQueries: number;
  private readonly queryTimeoutMs: number;
  private readonly batchSizeLimit: number;

  constructor(options: {
    maxConcurrentQueries?: number;
    queryTimeoutMs?: number;
    batchSizeLimit?: number;
  } = {}) {
    this.maxConcurrentQueries = options.maxConcurrentQueries || 5;
    this.queryTimeoutMs = options.queryTimeoutMs || 30000; // 30 seconds
    this.batchSizeLimit = options.batchSizeLimit || 20;
  }

  /**
   * Optimize a batch of queries by merging compatible queries and reordering
   */
  optimizeBatch(queries: UnifiedHealthQuery[]): {
    optimizedQueries: UnifiedHealthQuery[];
    stats: OptimizationStats;
  } {
    const startTime = Date.now();
    const originalCount = queries.length;
    const optimizations: string[] = [];

    // Step 1: Merge queries with overlapping time ranges and data types
    let optimizedQueries = this.mergeCompatibleQueries(queries);
    if (optimizedQueries.length < queries.length) {
      optimizations.push('query-merging');
    }

    // Step 2: Group queries by data category for efficient batching
    optimizedQueries = this.groupQueriesByCategory(optimizedQueries);
    optimizations.push('category-grouping');

    // Step 3: Optimize date ranges to reduce redundant queries
    optimizedQueries = this.optimizeDateRanges(optimizedQueries);
    if (optimizedQueries.length < queries.length) {
      optimizations.push('date-range-optimization');
    }

    // Step 4: Remove duplicate queries
    optimizedQueries = this.removeDuplicateQueries(optimizedQueries);
    if (optimizedQueries.length < queries.length) {
      optimizations.push('duplicate-removal');
    }

    const optimizedCount = optimizedQueries.length;
    const reductionPercentage = ((originalCount - optimizedCount) / originalCount) * 100;
    const estimatedTimeSaved = (originalCount - optimizedCount) * 500; // Estimate 500ms per query

    return {
      optimizedQueries,
      stats: {
        originalQueryCount: originalCount,
        optimizedQueryCount: optimizedCount,
        reductionPercentage,
        estimatedTimeSaved,
        optimizationsApplied: optimizations
      }
    };
  }

  /**
   * Create execution plan for optimized batch processing
   */
  createExecutionPlan(queries: UnifiedHealthQuery[]): QueryExecutionPlan {
    // Prioritize queries by data type importance and time sensitivity
    const prioritizedQueries = this.prioritizeQueries(queries);

    // Group into batches based on concurrency limits
    const batches: Array<{
      queries: UnifiedHealthQuery[];
      estimatedTime: number;
      priority: number;
    }> = [];

    let currentBatch: UnifiedHealthQuery[] = [];
    let currentPriority = 0;

    for (const query of prioritizedQueries) {
      const queryPriority = this.calculateQueryPriority(query);
      
      if (currentBatch.length === 0) {
        currentPriority = queryPriority;
      }

      // Start new batch if priority changes significantly or batch is full
      if (Math.abs(queryPriority - currentPriority) > 2 || 
          currentBatch.length >= this.maxConcurrentQueries) {
        if (currentBatch.length > 0) {
          batches.push({
            queries: [...currentBatch],
            estimatedTime: this.estimateBatchTime(currentBatch),
            priority: currentPriority
          });
        }
        currentBatch = [];
        currentPriority = queryPriority;
      }

      currentBatch.push(query);
    }

    // Add final batch
    if (currentBatch.length > 0) {
      batches.push({
        queries: currentBatch,
        estimatedTime: this.estimateBatchTime(currentBatch),
        priority: currentPriority
      });
    }

    const totalEstimatedTime = batches.reduce((sum, batch) => sum + batch.estimatedTime, 0);

    return {
      batches,
      totalEstimatedTime,
      optimizations: ['priority-ordering', 'batch-grouping', 'concurrency-optimization']
    };
  }

  /**
   * Execute batch queries with optimization and error handling
   */
  async executeBatch(
    batchQuery: BatchHealthQuery,
    queryExecutor: (query: UnifiedHealthQuery) => Promise<HealthDataResponse>
  ): Promise<BatchHealthResponse> {
    const batchId = this.generateBatchId();
    const startTime = Date.now();

    // Optimize the batch first
    const { optimizedQueries, stats } = this.optimizeBatch(batchQuery.queries);
    
    // Create execution plan
    const executionPlan = this.createExecutionPlan(optimizedQueries);

    const results: BatchHealthResponse['results'] = [];
    let successCount = 0;
    let errorCount = 0;

    // Execute batches sequentially, queries within batch concurrently
    for (const batch of executionPlan.batches) {
      const batchPromises = batch.queries.map(async (query) => {
        const queryStartTime = Date.now();
        
        try {
          const response = await Promise.race([
            queryExecutor(query),
            this.createTimeoutPromise(batchQuery.timeout || this.queryTimeoutMs)
          ]);

          const executionTime = Date.now() - queryStartTime;
          successCount++;

          return {
            query,
            response,
            executionTime
          };
        } catch (error) {
          const executionTime = Date.now() - queryStartTime;
          errorCount++;

          const result = {
            query,
            error: error instanceof Error ? error : new Error(String(error)),
            executionTime
          };

          // Stop execution if failFast is enabled
          if (batchQuery.failFast) {
            throw error;
          }

          return result;
        }
      });

      try {
        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);
      } catch (error) {
        if (batchQuery.failFast) {
          // Add error result for the failed query and stop
          results.push({
            query: batch.queries[0], // Approximate - we don't know which one failed
            error: error instanceof Error ? error : new Error(String(error)),
            executionTime: Date.now() - startTime
          });
          break;
        }
      }
    }

    const totalExecutionTime = Date.now() - startTime;

    return {
      results,
      totalExecutionTime,
      successCount,
      errorCount,
      metadata: {
        batchId,
        timestamp: new Date().toISOString(),
        optimizations: [...stats.optimizationsApplied, ...executionPlan.optimizations]
      }
    };
  }

  /**
   * Execute paginated query for large datasets
   */
  async executePaginatedQuery(
    query: UnifiedHealthQuery,
    pagination: PaginationConfig,
    queryExecutor: (query: UnifiedHealthQuery) => Promise<HealthDataResponse>
  ): Promise<PaginatedHealthResponse> {
    // Calculate date range per page
    const startDate = new Date(query.startDate);
    const endDate = new Date(query.endDate);
    const totalTimeRange = endDate.getTime() - startDate.getTime();
    
    // Estimate total pages based on time range and typical data density
    const estimatedSamplesPerDay = this.estimateSamplesPerDay(query.dataTypes);
    const totalDays = totalTimeRange / (24 * 60 * 60 * 1000);
    const estimatedTotalSamples = estimatedSamplesPerDay * totalDays;
    const estimatedTotalPages = Math.ceil(estimatedTotalSamples / pagination.pageSize);
    
    const maxPages = pagination.maxPages || estimatedTotalPages;
    const actualTotalPages = Math.min(estimatedTotalPages, maxPages);

    // For now, implement simple time-based pagination
    // In a real implementation, you might want cursor-based pagination
    const timePerPage = totalTimeRange / actualTotalPages;
    
    const allData: HealthDataSample[] = [];
    let currentPage = 1;

    while (currentPage <= actualTotalPages && allData.length < pagination.pageSize * maxPages) {
      const pageStartTime = startDate.getTime() + (currentPage - 1) * timePerPage;
      const pageEndTime = Math.min(pageStartTime + timePerPage, endDate.getTime());

      const pageQuery: UnifiedHealthQuery = {
        ...query,
        startDate: new Date(pageStartTime).toISOString(),
        endDate: new Date(pageEndTime).toISOString(),
        limit: pagination.pageSize
      };

      try {
        const response = await queryExecutor(pageQuery);
        allData.push(...response.data);

        // If we got less data than expected, we might have reached the end
        if (response.data.length < pagination.pageSize / 2) {
          break;
        }
      } catch (error) {
        console.warn(`Failed to fetch page ${currentPage}:`, error);
        break;
      }

      currentPage++;
    }

    // Sort data if requested
    if (pagination.sortBy) {
      allData.sort((a, b) => {
        let comparison = 0;
        
        switch (pagination.sortBy) {
          case 'timestamp':
            comparison = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
            break;
          case 'value':
            if (typeof a.value === 'number' && typeof b.value === 'number') {
              comparison = a.value - b.value;
            }
            break;
          case 'dataType':
            comparison = a.dataType.localeCompare(b.dataType);
            break;
        }

        return pagination.sortOrder === 'desc' ? -comparison : comparison;
      });
    }

    // Paginate the results
    const startIndex = 0; // For first page
    const endIndex = Math.min(pagination.pageSize, allData.length);
    const pageData = allData.slice(startIndex, endIndex);

    return {
      data: pageData,
      pagination: {
        currentPage: 1,
        totalPages: Math.ceil(allData.length / pagination.pageSize),
        pageSize: pagination.pageSize,
        totalItems: allData.length,
        hasNextPage: allData.length > pagination.pageSize,
        hasPreviousPage: false
      },
      metadata: {
        totalCount: allData.length,
        sources: this.extractSources(allData),
        dataQuality: this.calculateDataQuality(allData),
        lastSync: new Date().toISOString(),
        dateRange: {
          start: query.startDate,
          end: query.endDate
        },
        aggregationType: query.aggregation
      }
    };
  }

  /**
   * Merge compatible queries to reduce total number of requests
   */
  private mergeCompatibleQueries(queries: UnifiedHealthQuery[]): UnifiedHealthQuery[] {
    const merged: UnifiedHealthQuery[] = [];
    const processed = new Set<number>();

    for (let i = 0; i < queries.length; i++) {
      if (processed.has(i)) continue;

      const baseQuery = queries[i];
      const mergedDataTypes = [...baseQuery.dataTypes];
      const mergedWith: number[] = [i];

      // Look for compatible queries to merge
      for (let j = i + 1; j < queries.length; j++) {
        if (processed.has(j)) continue;

        const candidateQuery = queries[j];
        
        if (this.areQueriesCompatible(baseQuery, candidateQuery)) {
          // Merge data types
          for (const dataType of candidateQuery.dataTypes) {
            if (!mergedDataTypes.includes(dataType)) {
              mergedDataTypes.push(dataType);
            }
          }
          mergedWith.push(j);
        }
      }

      // Mark all merged queries as processed
      mergedWith.forEach(index => processed.add(index));

      // Create merged query
      merged.push({
        ...baseQuery,
        dataTypes: mergedDataTypes
      });
    }

    return merged;
  }

  /**
   * Check if two queries can be merged
   */
  private areQueriesCompatible(query1: UnifiedHealthQuery, query2: UnifiedHealthQuery): boolean {
    // Check if time ranges overlap significantly
    const start1 = new Date(query1.startDate).getTime();
    const end1 = new Date(query1.endDate).getTime();
    const start2 = new Date(query2.startDate).getTime();
    const end2 = new Date(query2.endDate).getTime();

    const overlap = Math.min(end1, end2) - Math.max(start1, start2);
    const totalRange = Math.max(end1, end2) - Math.min(start1, start2);
    const overlapPercentage = overlap / totalRange;

    // Require at least 70% overlap
    if (overlapPercentage < 0.7) return false;

    // Check if other parameters are compatible
    return (
      query1.aggregation === query2.aggregation &&
      query1.includeSource === query2.includeSource &&
      JSON.stringify(query1.filter) === JSON.stringify(query2.filter) &&
      JSON.stringify(query1.sort) === JSON.stringify(query2.sort)
    );
  }

  /**
   * Group queries by data category for efficient processing
   */
  private groupQueriesByCategory(queries: UnifiedHealthQuery[]): UnifiedHealthQuery[] {
    // This is a placeholder - in a real implementation, you might want to
    // reorder queries to group similar data types together for better caching
    return queries.sort((a, b) => {
      const categoryA = this.getQueryCategory(a);
      const categoryB = this.getQueryCategory(b);
      return categoryA.localeCompare(categoryB);
    });
  }

  /**
   * Get primary category for a query
   */
  private getQueryCategory(query: UnifiedHealthQuery): string {
    const categories = ['biometric', 'vital-signs', 'nutrition', 'sleep', 'clinical'];
    
    for (const category of categories) {
      if (query.dataTypes.some(type => type.toLowerCase().includes(category.replace('-', '')))) {
        return category;
      }
    }
    
    return 'other';
  }

  /**
   * Optimize date ranges to reduce redundant queries
   */
  private optimizeDateRanges(queries: UnifiedHealthQuery[]): UnifiedHealthQuery[] {
    // Group queries by data types and merge overlapping date ranges
    const groupedByDataTypes = new Map<string, UnifiedHealthQuery[]>();

    for (const query of queries) {
      const key = query.dataTypes.sort().join(',');
      if (!groupedByDataTypes.has(key)) {
        groupedByDataTypes.set(key, []);
      }
      groupedByDataTypes.get(key)!.push(query);
    }

    const optimized: UnifiedHealthQuery[] = [];

    for (const [dataTypesKey, groupQueries] of groupedByDataTypes) {
      if (groupQueries.length === 1) {
        optimized.push(groupQueries[0]);
        continue;
      }

      // Sort by start date
      groupQueries.sort((a, b) => 
        new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );

      // Merge overlapping ranges
      let current = groupQueries[0];
      
      for (let i = 1; i < groupQueries.length; i++) {
        const next = groupQueries[i];
        const currentEnd = new Date(current.endDate).getTime();
        const nextStart = new Date(next.startDate).getTime();

        // If ranges overlap or are adjacent, merge them
        if (nextStart <= currentEnd + 24 * 60 * 60 * 1000) { // 1 day buffer
          current = {
            ...current,
            endDate: new Date(Math.max(
              new Date(current.endDate).getTime(),
              new Date(next.endDate).getTime()
            )).toISOString()
          };
        } else {
          optimized.push(current);
          current = next;
        }
      }

      optimized.push(current);
    }

    return optimized;
  }

  /**
   * Remove duplicate queries
   */
  private removeDuplicateQueries(queries: UnifiedHealthQuery[]): UnifiedHealthQuery[] {
    const seen = new Set<string>();
    const unique: UnifiedHealthQuery[] = [];

    for (const query of queries) {
      const key = JSON.stringify({
        startDate: query.startDate,
        endDate: query.endDate,
        dataTypes: query.dataTypes.sort(),
        aggregation: query.aggregation,
        includeSource: query.includeSource,
        filter: query.filter,
        sort: query.sort
      });

      if (!seen.has(key)) {
        seen.add(key);
        unique.push(query);
      }
    }

    return unique;
  }

  /**
   * Prioritize queries based on data type importance and time sensitivity
   */
  private prioritizeQueries(queries: UnifiedHealthQuery[]): UnifiedHealthQuery[] {
    return queries.sort((a, b) => {
      const priorityA = this.calculateQueryPriority(a);
      const priorityB = this.calculateQueryPriority(b);
      return priorityB - priorityA; // Higher priority first
    });
  }

  /**
   * Calculate priority score for a query
   */
  private calculateQueryPriority(query: UnifiedHealthQuery): number {
    let priority = 0;

    // Time-sensitive data types get higher priority
    const timeSensitiveTypes = ['heart-rate', 'blood-pressure', 'blood-glucose'];
    const hasTimeSensitive = query.dataTypes.some(type => 
      timeSensitiveTypes.some(sensitive => type.toLowerCase().includes(sensitive.replace('-', '')))
    );
    if (hasTimeSensitive) priority += 10;

    // Recent data gets higher priority
    const endDate = new Date(query.endDate);
    const daysSinceEnd = (Date.now() - endDate.getTime()) / (24 * 60 * 60 * 1000);
    if (daysSinceEnd < 1) priority += 5;
    else if (daysSinceEnd < 7) priority += 3;

    // Smaller queries get higher priority (faster execution)
    const dataTypeCount = query.dataTypes.length;
    if (dataTypeCount <= 2) priority += 3;
    else if (dataTypeCount <= 5) priority += 1;

    return priority;
  }

  /**
   * Estimate execution time for a batch of queries
   */
  private estimateBatchTime(queries: UnifiedHealthQuery[]): number {
    // Simple estimation based on query complexity
    let totalTime = 0;

    for (const query of queries) {
      let queryTime = 500; // Base time in ms

      // Add time based on data types
      queryTime += query.dataTypes.length * 100;

      // Add time based on date range
      const startDate = new Date(query.startDate);
      const endDate = new Date(query.endDate);
      const days = (endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000);
      queryTime += Math.min(days * 10, 2000); // Max 2 seconds for date range

      // Add time for aggregation
      if (query.aggregation && query.aggregation !== 'raw') {
        queryTime += 200;
      }

      totalTime += queryTime;
    }

    // Account for concurrency - queries in batch run in parallel
    return Math.max(totalTime / this.maxConcurrentQueries, 1000);
  }

  /**
   * Estimate samples per day for given data types
   */
  private estimateSamplesPerDay(dataTypes: HealthPermission[]): number {
    const estimates: Record<string, number> = {
      'heart-rate': 1440, // Every minute
      'steps': 1440, // Every minute
      'blood-pressure': 10, // Few times per day
      'weight': 1, // Once per day
      'sleep': 8, // Sleep stages per night
      'nutrition': 20, // Multiple meals and snacks
    };

    let totalEstimate = 0;
    for (const dataType of dataTypes) {
      const key = Object.keys(estimates).find(k => 
        dataType.toLowerCase().includes(k.replace('-', ''))
      );
      totalEstimate += estimates[key || 'default'] || 100;
    }

    return totalEstimate;
  }

  /**
   * Create timeout promise for query execution
   */
  private createTimeoutPromise(timeoutMs: number): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Query timeout after ${timeoutMs}ms`));
      }, timeoutMs);
    });
  }

  /**
   * Generate unique batch ID
   */
  private generateBatchId(): string {
    return `batch_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Extract sources from health data samples
   */
  private extractSources(samples: HealthDataSample[]): any[] {
    const sourceMap = new Map<string, any>();
    
    for (const sample of samples) {
      const key = sample.sourceBundleId || sample.source;
      if (!sourceMap.has(key)) {
        sourceMap.set(key, {
          name: sample.source,
          bundleId: sample.sourceBundleId,
          sampleCount: 0
        });
      }
      sourceMap.get(key)!.sampleCount++;
    }

    return Array.from(sourceMap.values());
  }

  /**
   * Calculate basic data quality metrics
   */
  private calculateDataQuality(samples: HealthDataSample[]): any {
    const totalSamples = samples.length;
    const samplesWithSource = samples.filter(s => s.source && s.source !== 'Unknown').length;
    const samplesWithDevice = samples.filter(s => s.device).length;

    const completeness = totalSamples > 0 ? samplesWithSource / totalSamples : 0;
    const reliability = totalSamples > 0 ? samplesWithDevice / totalSamples : 0;

    return {
      completeness,
      accuracy: 0.9, // Placeholder
      timeliness: 0.95, // Placeholder
      consistency: 0.9, // Placeholder
      reliability,
      overall: completeness > 0.8 ? 'high' : completeness > 0.5 ? 'medium' : 'low'
    };
  }
}