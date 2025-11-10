

/**
 * Enhanced health-specific error types with detailed categorization
 */
export enum DetailedHealthErrorType {
  // Permission-related errors
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  PERMISSION_RESTRICTED = 'PERMISSION_RESTRICTED',
  PERMISSION_NOT_DETERMINED = 'PERMISSION_NOT_DETERMINED',
  PERMISSION_SHARING_DENIED = 'PERMISSION_SHARING_DENIED',
  
  // Data availability errors
  DATA_NOT_AVAILABLE = 'DATA_NOT_AVAILABLE',
  DATA_SOURCE_UNAVAILABLE = 'DATA_SOURCE_UNAVAILABLE',
  DATA_TYPE_NOT_SUPPORTED = 'DATA_TYPE_NOT_SUPPORTED',
  
  // Platform and system errors
  PLATFORM_NOT_SUPPORTED = 'PLATFORM_NOT_SUPPORTED',
  HEALTH_STORE_UNAVAILABLE = 'HEALTH_STORE_UNAVAILABLE',
  HEALTH_CONNECT_UNAVAILABLE = 'HEALTH_CONNECT_UNAVAILABLE',
  
  // Query and parameter errors
  INVALID_DATE_RANGE = 'INVALID_DATE_RANGE',
  INVALID_PARAMETERS = 'INVALID_PARAMETERS',
  INVALID_DATA_TYPE = 'INVALID_DATA_TYPE',
  INVALID_AGGREGATION_TYPE = 'INVALID_AGGREGATION_TYPE',
  INVALID_UNIT = 'INVALID_UNIT',
  
  // Network and connectivity errors
  NETWORK_ERROR = 'NETWORK_ERROR',
  SYNC_ERROR = 'SYNC_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  
  // Rate limiting and quota errors
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
  
  // Data integrity errors
  DATA_CORRUPTION = 'DATA_CORRUPTION',
  DATA_VALIDATION_FAILED = 'DATA_VALIDATION_FAILED',
  INCONSISTENT_DATA = 'INCONSISTENT_DATA',
  
  // System resource errors
  INSUFFICIENT_STORAGE = 'INSUFFICIENT_STORAGE',
  MEMORY_ERROR = 'MEMORY_ERROR',
  
  // Unknown and generic errors
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR'
}

/**
 * Enhanced health error interface with recovery strategies
 */
export interface EnhancedHealthError {
  type: DetailedHealthErrorType;
  message: string;
  dataType?: string;
  platform?: 'ios' | 'android';
  retryable: boolean;
  code?: string;
  details?: Record<string, any>;
  timestamp: string;
  recoveryStrategy?: RecoveryStrategy;
  userGuidance?: string;
  technicalDetails?: string;
}

/**
 * Recovery strategy for different error types
 */
export interface RecoveryStrategy {
  canRetry: boolean;
  retryAfter?: number; // seconds
  maxRetries?: number;
  backoffStrategy?: 'linear' | 'exponential' | 'fixed';
  alternativeActions?: string[];
  requiresUserAction?: boolean;
}

/**
 * Error context for better error tracking and debugging
 */
export interface ErrorContext {
  operation: string;
  dataType?: string;
  platform: 'ios' | 'android' | 'web' | 'unknown';
  parameters?: Record<string, any>;
  userId?: string;
  sessionId?: string;
}

/**
 * Comprehensive health error handler with recovery strategies
 */
export class HealthErrorHandler {

  private static readonly MAX_RETRY_ATTEMPTS = 3;
  
  /**
   * Create a standardized health error
   */
  static createError(
    type: DetailedHealthErrorType,
    message: string,
    context?: ErrorContext,
    originalError?: Error
  ): EnhancedHealthError {
    const error: EnhancedHealthError = {
      type,
      message,
      timestamp: new Date().toISOString(),
      retryable: this.isRetryable(type),
      dataType: context?.dataType,
      platform: context?.platform === 'ios' || context?.platform === 'android' ? context.platform : undefined,
      recoveryStrategy: this.getRecoveryStrategy(type),
      userGuidance: this.getUserGuidance(type, context),
      technicalDetails: originalError?.message
    };

    if (context) {
      error.details = {
        operation: context.operation,
        parameters: context.parameters,
        sessionId: context.sessionId
      };
    }

    return error;
  }

  /**
   * Determine if an error type is retryable
   */
  private static isRetryable(type: DetailedHealthErrorType): boolean {
    const retryableErrors = [
      DetailedHealthErrorType.NETWORK_ERROR,
      DetailedHealthErrorType.SYNC_ERROR,
      DetailedHealthErrorType.TIMEOUT_ERROR,
      DetailedHealthErrorType.RATE_LIMIT_EXCEEDED,
      DetailedHealthErrorType.DATA_SOURCE_UNAVAILABLE,
      DetailedHealthErrorType.MEMORY_ERROR
    ];
    
    return retryableErrors.includes(type);
  }

  /**
   * Get recovery strategy for specific error types
   */
  private static getRecoveryStrategy(type: DetailedHealthErrorType): RecoveryStrategy {
    switch (type) {
      case DetailedHealthErrorType.RATE_LIMIT_EXCEEDED:
        return {
          canRetry: true,
          retryAfter: 60,
          maxRetries: 3,
          backoffStrategy: 'exponential',
          requiresUserAction: false
        };

      case DetailedHealthErrorType.NETWORK_ERROR:
      case DetailedHealthErrorType.SYNC_ERROR:
        return {
          canRetry: true,
          retryAfter: 5,
          maxRetries: 3,
          backoffStrategy: 'exponential',
          requiresUserAction: false
        };

      case DetailedHealthErrorType.PERMISSION_DENIED:
        return {
          canRetry: false,
          requiresUserAction: true,
          alternativeActions: ['openHealthSettings', 'requestPermissionsManually']
        };

      case DetailedHealthErrorType.DATA_NOT_AVAILABLE:
        return {
          canRetry: true,
          retryAfter: 30,
          maxRetries: 2,
          backoffStrategy: 'linear',
          requiresUserAction: false
        };

      case DetailedHealthErrorType.TIMEOUT_ERROR:
        return {
          canRetry: true,
          retryAfter: 10,
          maxRetries: 2,
          backoffStrategy: 'linear',
          requiresUserAction: false
        };

      default:
        return {
          canRetry: false,
          requiresUserAction: false
        };
    }
  }

  /**
   * Get user-friendly guidance for error resolution
   */
  private static getUserGuidance(type: DetailedHealthErrorType, context?: ErrorContext): string {
    switch (type) {
      case DetailedHealthErrorType.PERMISSION_DENIED:
        if (context?.platform === 'ios') {
          return 'Please grant health data permissions in Settings > Privacy & Security > Health > [App Name]';
        } else if (context?.platform === 'android') {
          return 'Please grant health data permissions in the Health Connect app';
        }
        return 'Please grant the required health data permissions';

      case DetailedHealthErrorType.HEALTH_STORE_UNAVAILABLE:
        return 'Health app is not available on this device. Please ensure you have the latest iOS version.';

      case DetailedHealthErrorType.HEALTH_CONNECT_UNAVAILABLE:
        return 'Health Connect is not available. Please install it from the Google Play Store.';

      case DetailedHealthErrorType.DATA_NOT_AVAILABLE:
        return 'No health data is available for the requested time period. Please check if data exists in your health app.';

      case DetailedHealthErrorType.INVALID_DATE_RANGE:
        return 'Please check that your start date is before the end date and both dates are valid.';

      case DetailedHealthErrorType.RATE_LIMIT_EXCEEDED:
        return 'Too many requests. Please wait a moment before trying again.';

      case DetailedHealthErrorType.NETWORK_ERROR:
        return 'Network connection issue. Please check your internet connection and try again.';

      default:
        return 'An unexpected error occurred. Please try again or contact support if the problem persists.';
    }
  }

  /**
   * Execute operation with automatic retry logic
   */
  static async executeWithRetry<T>(
    operation: () => Promise<T>,
    context: ErrorContext,
    customRetryStrategy?: Partial<RecoveryStrategy>
  ): Promise<T> {
    let lastError: EnhancedHealthError | null = null;
    let attempt = 0;
    const maxRetries = customRetryStrategy?.maxRetries ?? this.MAX_RETRY_ATTEMPTS;

    while (attempt <= maxRetries) {
      try {
        return await operation();
      } catch (error) {
        attempt++;
        
        // Convert to enhanced health error if needed
        const healthError = error instanceof Error && 'type' in error 
          ? error as EnhancedHealthError
          : this.createError(
              DetailedHealthErrorType.UNKNOWN_ERROR,
              error instanceof Error ? error.message : 'Unknown error',
              context,
              error instanceof Error ? error : undefined
            );

        lastError = healthError;

        // Check if we should retry
        if (!healthError.retryable || attempt > maxRetries) {
          break;
        }

        // Calculate delay based on strategy
        const delay = this.calculateRetryDelay(
          attempt,
          healthError.recoveryStrategy?.backoffStrategy ?? 'exponential',
          healthError.recoveryStrategy?.retryAfter ?? 1
        );

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, delay * 1000));
      }
    }

    // If we get here, all retries failed
    throw lastError;
  }

  /**
   * Calculate retry delay based on strategy
   */
  private static calculateRetryDelay(
    attempt: number,
    strategy: 'linear' | 'exponential' | 'fixed',
    baseDelay: number
  ): number {
    switch (strategy) {
      case 'linear':
        return baseDelay * attempt;
      case 'exponential':
        return baseDelay * Math.pow(2, attempt - 1);
      case 'fixed':
      default:
        return baseDelay;
    }
  }

  /**
   * Handle platform-specific errors
   */
  static handlePlatformError(error: any, platform: 'ios' | 'android', context?: ErrorContext): EnhancedHealthError {
    if (platform === 'ios') {
      return this.handleiOSError(error, context);
    } else if (platform === 'android') {
      return this.handleAndroidError(error, context);
    }
    
    return this.createError(
      DetailedHealthErrorType.PLATFORM_NOT_SUPPORTED,
      'Platform not supported',
      context,
      error
    );
  }

  /**
   * Handle iOS-specific HealthKit errors
   */
  private static handleiOSError(error: any, context?: ErrorContext): EnhancedHealthError {
    const errorCode = error.code || error.errorCode;
    const errorMessage = error.message || error.localizedDescription || 'Unknown iOS error';

    switch (errorCode) {
      case 1: // HKErrorNoError
        return this.createError(DetailedHealthErrorType.UNKNOWN_ERROR, errorMessage, context, error);
      case 2: // HKErrorErrorHealthDataUnavailable
        return this.createError(DetailedHealthErrorType.HEALTH_STORE_UNAVAILABLE, errorMessage, context, error);
      case 3: // HKErrorErrorHealthDataRestricted
        return this.createError(DetailedHealthErrorType.PERMISSION_RESTRICTED, errorMessage, context, error);
      case 4: // HKErrorErrorInvalidArgument
        return this.createError(DetailedHealthErrorType.INVALID_PARAMETERS, errorMessage, context, error);
      case 5: // HKErrorErrorAuthorizationDenied
        return this.createError(DetailedHealthErrorType.PERMISSION_DENIED, errorMessage, context, error);
      case 6: // HKErrorErrorAuthorizationNotDetermined
        return this.createError(DetailedHealthErrorType.PERMISSION_NOT_DETERMINED, errorMessage, context, error);
      case 7: // HKErrorErrorDatabaseInaccessible
        return this.createError(DetailedHealthErrorType.DATA_SOURCE_UNAVAILABLE, errorMessage, context, error);
      default:
        return this.createError(DetailedHealthErrorType.UNKNOWN_ERROR, errorMessage, context, error);
    }
  }

  /**
   * Handle Android-specific Health Connect errors
   */
  private static handleAndroidError(error: any, context?: ErrorContext): EnhancedHealthError {
    const errorMessage = error.message || 'Unknown Android error';
    
    if (errorMessage.includes('HealthConnectClient')) {
      return this.createError(DetailedHealthErrorType.HEALTH_CONNECT_UNAVAILABLE, errorMessage, context, error);
    }
    
    if (errorMessage.includes('permission')) {
      return this.createError(DetailedHealthErrorType.PERMISSION_DENIED, errorMessage, context, error);
    }
    
    if (errorMessage.includes('SecurityException')) {
      return this.createError(DetailedHealthErrorType.PERMISSION_DENIED, errorMessage, context, error);
    }
    
    if (errorMessage.includes('IllegalArgumentException')) {
      return this.createError(DetailedHealthErrorType.INVALID_PARAMETERS, errorMessage, context, error);
    }
    
    if (errorMessage.includes('timeout')) {
      return this.createError(DetailedHealthErrorType.TIMEOUT_ERROR, errorMessage, context, error);
    }
    
    return this.createError(DetailedHealthErrorType.UNKNOWN_ERROR, errorMessage, context, error);
  }

  /**
   * Log error for debugging and monitoring
   */
  static logError(error: EnhancedHealthError, context?: ErrorContext): void {
    const logData = {
      timestamp: error.timestamp,
      type: error.type,
      message: error.message,
      platform: error.platform,
      dataType: error.dataType,
      retryable: error.retryable,
      context: context,
      details: error.details,
      technicalDetails: error.technicalDetails
    };

    // In production, this would integrate with your logging service
    console.error('[HealthPlugin Error]', logData);
  }
}

/**
 * Error recovery utilities
 */
export class ErrorRecoveryUtils {
  /**
   * Check if error indicates missing permissions
   */
  static isPermissionError(error: EnhancedHealthError): boolean {
    return [
      DetailedHealthErrorType.PERMISSION_DENIED,
      DetailedHealthErrorType.PERMISSION_RESTRICTED,
      DetailedHealthErrorType.PERMISSION_NOT_DETERMINED,
      DetailedHealthErrorType.PERMISSION_SHARING_DENIED
    ].includes(error.type);
  }

  /**
   * Check if error indicates platform unavailability
   */
  static isPlatformUnavailableError(error: EnhancedHealthError): boolean {
    return [
      DetailedHealthErrorType.HEALTH_STORE_UNAVAILABLE,
      DetailedHealthErrorType.HEALTH_CONNECT_UNAVAILABLE,
      DetailedHealthErrorType.PLATFORM_NOT_SUPPORTED
    ].includes(error.type);
  }

  /**
   * Check if error indicates data issues
   */
  static isDataError(error: EnhancedHealthError): boolean {
    return [
      DetailedHealthErrorType.DATA_NOT_AVAILABLE,
      DetailedHealthErrorType.DATA_SOURCE_UNAVAILABLE,
      DetailedHealthErrorType.DATA_CORRUPTION,
      DetailedHealthErrorType.DATA_VALIDATION_FAILED,
      DetailedHealthErrorType.INCONSISTENT_DATA
    ].includes(error.type);
  }

  /**
   * Get suggested actions for error recovery
   */
  static getSuggestedActions(error: EnhancedHealthError): string[] {
    const actions: string[] = [];

    if (this.isPermissionError(error)) {
      actions.push('Request health permissions');
      actions.push('Open health settings');
    }

    if (this.isPlatformUnavailableError(error)) {
      if (error.platform === 'android') {
        actions.push('Install Health Connect from Play Store');
      } else if (error.platform === 'ios') {
        actions.push('Update to latest iOS version');
        actions.push('Check Health app availability');
      }
    }

    if (this.isDataError(error)) {
      actions.push('Check data availability in health app');
      actions.push('Sync health data');
      actions.push('Try different date range');
    }

    if (error.retryable) {
      actions.push('Retry operation');
    }

    return actions;
  }
}