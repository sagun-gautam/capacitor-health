import type {
  HealthPermission,
  PermissionCategory,
  PermissionsRequest,
  PermissionResponse
} from './definitions';
import { PERMISSION_CATEGORIES } from './definitions';

/**
 * Permission Manager - Handles permission expansion, validation, and optimization
 */
export class PermissionManager {
  /**
   * Expands permission categories into individual permissions
   */
  static expandPermissions(request: PermissionsRequest): HealthPermission[] {
    const permissions = new Set<HealthPermission>();

    // Add individual permissions
    if (request.permissions) {
      request.permissions.forEach(p => permissions.add(p));
    }

    // Expand categories
    if (request.categories) {
      request.categories.forEach(category => {
        const categoryPermissions = PERMISSION_CATEGORIES[category];
        if (categoryPermissions) {
          categoryPermissions.forEach(p => permissions.add(p));
        }
      });
    }

    return Array.from(permissions);
  }

  /**
   * Groups permissions by category for efficient platform-specific handling
   */
  static groupPermissionsByCategory(permissions: HealthPermission[]): Map<PermissionCategory, HealthPermission[]> {
    const grouped = new Map<PermissionCategory, HealthPermission[]>();

    // Initialize all categories
    Object.keys(PERMISSION_CATEGORIES).forEach(category => {
      grouped.set(category as PermissionCategory, []);
    });

    // Group permissions
    permissions.forEach(permission => {
      for (const [category, categoryPermissions] of Object.entries(PERMISSION_CATEGORIES)) {
        if (categoryPermissions.includes(permission)) {
          const existing = grouped.get(category as PermissionCategory) || [];
          existing.push(permission);
          grouped.set(category as PermissionCategory, existing);
          break;
        }
      }
    });

    // Remove empty categories
    for (const [category, perms] of grouped.entries()) {
      if (perms.length === 0) {
        grouped.delete(category);
      }
    }

    return grouped;
  }

  /**
   * Validates permission request
   */
  static validateRequest(request: PermissionsRequest): { valid: boolean; error?: string } {
    if (!request.permissions && !request.categories) {
      return { valid: false, error: 'Must provide either permissions or categories' };
    }

    if (request.permissions && request.permissions.length === 0 && 
        request.categories && request.categories.length === 0) {
      return { valid: false, error: 'Must provide at least one permission or category' };
    }

    return { valid: true };
  }

  /**
   * Optimizes permission request by removing duplicates and grouping related permissions
   * Handles platform-specific permission batching and grouping
   */
  static optimizePermissions(permissions: HealthPermission[], platform?: 'ios' | 'android'): HealthPermission[] {
    // Remove duplicates
    const unique = Array.from(new Set(permissions));

    // If no platform specified, just return unique permissions
    if (!platform) {
      return unique;
    }

    // Android-specific optimization: Health Connect groups some permissions
    if (platform === 'android') {
      return this.optimizeAndroidPermissions(unique);
    }

    // iOS-specific optimization: HealthKit handles permissions individually
    if (platform === 'ios') {
      return this.optimizeIOSPermissions(unique);
    }
    
    return unique;
  }

  /**
   * Android-specific permission optimization
   * Health Connect groups certain permissions together (e.g., all nutrition data under one permission)
   */
  private static optimizeAndroidPermissions(permissions: HealthPermission[]): HealthPermission[] {
    const optimized = new Set<HealthPermission>();
    const nutritionPermissions = new Set<HealthPermission>();
    const sleepPermissions = new Set<HealthPermission>();

    for (const permission of permissions) {
      // Group nutrition permissions - Android uses single READ_NUTRITION permission
      if (this.isPermissionInCategory(permission, 'nutrition') && permission !== 'READ_WATER') {
        nutritionPermissions.add(permission);
      }
      // Group sleep permissions - Android uses single READ_SLEEP permission
      else if (this.isPermissionInCategory(permission, 'sleep')) {
        sleepPermissions.add(permission);
      }
      // Other permissions are handled individually
      else {
        optimized.add(permission);
      }
    }

    // If any nutrition permissions requested, include one representative
    if (nutritionPermissions.size > 0) {
      optimized.add('READ_DIETARY_ENERGY'); // Representative for nutrition group
    }

    // If any sleep permissions requested, include one representative
    if (sleepPermissions.size > 0) {
      optimized.add('READ_SLEEP_ANALYSIS'); // Representative for sleep group
    }

    return Array.from(optimized);
  }

  /**
   * iOS-specific permission optimization
   * HealthKit requires individual permissions for each data type
   */
  private static optimizeIOSPermissions(permissions: HealthPermission[]): HealthPermission[] {
    // iOS doesn't group permissions, so we just ensure all are included
    // However, we can optimize by grouping related requests together for better UX
    const grouped = this.groupPermissionsByCategory(permissions);
    
    // Return permissions in category order for better user experience
    const ordered: HealthPermission[] = [];
    const categoryOrder: PermissionCategory[] = [
      'activity',
      'biometric',
      'vital-signs',
      'nutrition',
      'sleep',
      'reproductive',
      'clinical',
      'mobility',
      'environmental'
    ];

    for (const category of categoryOrder) {
      const categoryPerms = grouped.get(category);
      if (categoryPerms && categoryPerms.length > 0) {
        ordered.push(...categoryPerms);
      }
    }

    return ordered;
  }

  /**
   * Batches permissions for efficient platform-specific requesting
   * Returns batches that should be requested together
   */
  static batchPermissionsForPlatform(
    permissions: HealthPermission[],
    platform: 'ios' | 'android'
  ): HealthPermission[][] {
    if (platform === 'android') {
      // Android: Batch by Health Connect permission groups
      return this.batchAndroidPermissions(permissions);
    } else {
      // iOS: Can request all at once, but batch by category for better UX
      return this.batchIOSPermissions(permissions);
    }
  }

  /**
   * Batches Android permissions by Health Connect groups
   */
  private static batchAndroidPermissions(permissions: HealthPermission[]): HealthPermission[][] {
    const batches: HealthPermission[][] = [];
    const grouped = this.groupPermissionsByCategory(permissions);

    // Each category can be a batch since Health Connect groups them
    for (const [_, categoryPerms] of grouped.entries()) {
      if (categoryPerms.length > 0) {
        batches.push(categoryPerms);
      }
    }

    return batches;
  }

  /**
   * Batches iOS permissions by category for better user experience
   */
  private static batchIOSPermissions(permissions: HealthPermission[]): HealthPermission[][] {
    // iOS can handle all permissions at once, but we batch by category
    // to make the permission dialog more organized
    const batches: HealthPermission[][] = [];
    const grouped = this.groupPermissionsByCategory(permissions);

    const categoryOrder: PermissionCategory[] = [
      'activity',
      'biometric',
      'vital-signs',
      'nutrition',
      'sleep',
      'reproductive',
      'clinical',
      'mobility',
      'environmental'
    ];

    for (const category of categoryOrder) {
      const categoryPerms = grouped.get(category);
      if (categoryPerms && categoryPerms.length > 0) {
        batches.push(categoryPerms);
      }
    }

    return batches;
  }

  /**
   * Analyzes permission response and provides detailed status
   */
  static analyzeResponse(response: PermissionResponse): {
    allGranted: boolean;
    partiallyGranted: boolean;
    noneGranted: boolean;
    grantedCount: number;
    deniedCount: number;
  } {
    const permissions = response.permissions;
    const entries = Object.entries(permissions);
    const grantedCount = entries.filter(([_, granted]) => granted).length;
    const deniedCount = entries.length - grantedCount;

    return {
      allGranted: grantedCount === entries.length && entries.length > 0,
      partiallyGranted: grantedCount > 0 && grantedCount < entries.length,
      noneGranted: grantedCount === 0 && entries.length > 0,
      grantedCount,
      deniedCount
    };
  }

  /**
   * Creates a user-friendly error message for permission issues
   */
  static createPermissionErrorMessage(
    response: PermissionResponse,
    platform: 'ios' | 'android'
  ): string {
    const analysis = this.analyzeResponse(response);

    if (analysis.allGranted) {
      return 'All permissions granted';
    }

    if (analysis.noneGranted) {
      if (platform === 'android') {
        return 'No permissions were granted. Please open Health Connect settings to grant permissions manually.';
      } else {
        return 'No permissions were granted. Please open Apple Health settings to grant permissions manually.';
      }
    }

    if (analysis.partiallyGranted) {
      const deniedPerms = Object.entries(response.permissions)
        .filter(([_, granted]) => !granted)
        .map(([perm]) => perm);
      
      return `Some permissions were denied: ${deniedPerms.join(', ')}. ` +
        `Please grant these permissions in your health app settings.`;
    }

    return 'Permission request completed';
  }

  /**
   * Gets the category for a specific permission
   */
  static getCategoryForPermission(permission: HealthPermission): PermissionCategory | undefined {
    for (const [category, permissions] of Object.entries(PERMISSION_CATEGORIES)) {
      if (permissions.includes(permission)) {
        return category as PermissionCategory;
      }
    }
    return undefined;
  }

  /**
   * Checks if a permission belongs to a category
   */
  static isPermissionInCategory(permission: HealthPermission, category: PermissionCategory): boolean {
    return PERMISSION_CATEGORIES[category]?.includes(permission) || false;
  }
}
