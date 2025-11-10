# capacitor-health

A comprehensive Capacitor plugin for accessing health data from Apple HealthKit and Google Health Connect. This plugin provides unified access to over 50 different health data types including biometric measurements, vital signs, nutrition, sleep, reproductive health, clinical data, mobility metrics, and environmental factors.

## ✨ Features

### 🏥 Comprehensive Health Data Support
- **Biometric Data**: Height, weight, BMI, body fat percentage, lean body mass, waist circumference
- **Vital Signs**: Blood pressure, heart rate variability, respiratory rate, oxygen saturation, resting heart rate
- **Nutrition**: Dietary energy, macronutrients (protein, carbs, fats), micronutrients (vitamins, minerals), water intake
- **Sleep Analysis**: Sleep stages, time in bed, sleep quality metrics, sleep heart rate
- **Reproductive Health**: Menstrual flow, ovulation tests, basal body temperature, cervical mucus quality
- **Clinical Data**: Blood glucose, lab results, medical records, medications
- **Mobility**: Walking speed, step length, walking asymmetry, wheelchair usage
- **Environmental**: UV exposure, audio exposure levels

### 🔄 Cross-Platform Compatibility
- **iOS**: Full HealthKit integration with 40+ data types
- **Android**: Complete Health Connect support with automatic fallbacks
- **Unified API**: Same interface works across both platforms
- **Automatic Unit Conversion**: Seamless metric/imperial unit handling

### 🚀 Advanced Query Capabilities
- **Unified Queries**: Query multiple data types in a single request
- **Time-based Aggregation**: Hourly, daily, weekly, monthly summaries
- **Batch Processing**: Efficient handling of large datasets
- **Pagination Support**: Memory-efficient data retrieval
- **Data Source Attribution**: Track data origins and quality

### 🔐 Intelligent Permission Management
- **Granular Permissions**: Request only the data types you need
- **Permission Categories**: Efficient bulk permission requests
- **Smart Error Handling**: Clear guidance for permission issues
- **Platform Optimization**: iOS permission grouping, Android batching

### ⚡ Performance & Reliability
- **Intelligent Caching**: TTL-based caching with invalidation strategies
- **Error Recovery**: Automatic retry mechanisms for transient failures
- **Data Validation**: Input sanitization and integrity checks
- **Memory Efficient**: Optimized for large health datasets

## Thanks and attribution

Some parts, concepts and ideas are borrowed from [cordova-plugin-health](https://github.com/dariosalvi78/cordova-plugin-health/). Big thanks to [@dariosalvi78](https://github.com/dariosalvi78) for the support.

## Install

```bash
npm install capacitor-health
npx cap sync
```

## 📋 Quick Start

### Basic Usage

```typescript
import { HealthPlugin } from 'capacitor-health';

// Check if health data is available
const { available } = await HealthPlugin.isHealthAvailable();

// Request permissions for multiple data types
await HealthPlugin.requestHealthPermissions({
  permissions: ['READ_STEPS', 'READ_HEART_RATE', 'READ_SLEEP_ANALYSIS']
});

// Query step data for the last 7 days
const stepData = await HealthPlugin.queryAggregated({
  startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date().toISOString(),
  dataType: 'steps',
  bucket: 'day'
});

// Query comprehensive biometric data
const biometricData = await HealthPlugin.queryBiometricData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-12-31T23:59:59.999Z',
  dataType: 'weight',
  unit: 'metric',
  limit: 100
});
```

### Advanced Unified Queries

```typescript
// Query multiple health data types in a single request
const healthData = await HealthPlugin.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: ['steps', 'heart-rate', 'sleep-analysis', 'weight'],
  aggregation: 'daily',
  includeSource: true
});

// Batch query with pagination for large datasets
const batchData = await HealthPlugin.queryBatchHealthData({
  queries: [
    { dataType: 'nutrition', category: 'macronutrients' },
    { dataType: 'vital-signs', category: 'cardiovascular' },
    { dataType: 'sleep', includeStages: true }
  ],
  pagination: { limit: 1000, offset: 0 }
});
```

## 🛠 Setup

### iOS Configuration

#### 1. HealthKit Entitlement
- Enable HealthKit capability in your app's entitlements
- Ensure your Apple Developer account supports HealthKit

#### 2. Info.plist Configuration
Add comprehensive usage descriptions to your `Info.plist`. See [ios/HEALTHKIT_PERMISSIONS.md](ios/HEALTHKIT_PERMISSIONS.md) for complete setup guide.

**Essential entries:**
```xml
<key>NSHealthShareUsageDescription</key>
<string>This app needs access to your health data to provide comprehensive health tracking and analysis features.</string>

<key>NSHealthUpdateUsageDescription</key>
<string>This app needs to access your body measurements to provide personalized health insights.</string>

<!-- Add specific descriptions for each data type you use -->
<key>NSHealthClinicalHealthRecordsShareUsageDescription</key>
<string>This app needs access to your vital signs data to monitor your cardiovascular health.</string>
```

#### 3. App Store Compliance
- Ensure your app description explains health data usage
- Follow Apple's HealthKit review guidelines
- Implement proper data privacy measures

### Android Configuration

#### 1. Health Connect Setup
Add to your `android/src/main/AndroidManifest.xml`:

**Application tag:**
```xml
<application>
    <!-- Health Connect permission rationale activities -->
    <activity
        android:name="com.fit_up.health.capacitor.PermissionsRationaleActivity"
        android:exported="true">
        <intent-filter>
            <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
        </intent-filter>
    </activity>

    <activity-alias
        android:name="ViewPermissionUsageActivity"
        android:exported="true"
        android:targetActivity="com.fit_up.health.capacitor.PermissionsRationaleActivity"
        android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
        <intent-filter>
            <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
            <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
        </intent-filter>
    </activity-alias>
</application>
```

**Root manifest tag:**
```xml
<manifest>
    <!-- Health Connect app detection -->
    <queries>
        <package android:name="com.google.android.apps.healthdata" />
    </queries>
    
    <!-- Core activity and fitness permissions -->
    <uses-permission android:name="android.permission.health.READ_STEPS" />
    <uses-permission android:name="android.permission.health.READ_EXERCISE" />
    <uses-permission android:name="android.permission.health.READ_DISTANCE" />
    <uses-permission android:name="android.permission.health.READ_ACTIVE_CALORIES_BURNED" />
    <uses-permission android:name="android.permission.health.READ_TOTAL_CALORIES_BURNED" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE" />
    <uses-permission android:name="android.permission.health.READ_EXERCISE_ROUTE" />
    
    <!-- Biometric permissions -->
    <uses-permission android:name="android.permission.health.READ_HEIGHT" />
    <uses-permission android:name="android.permission.health.READ_WEIGHT" />
    <uses-permission android:name="android.permission.health.READ_BODY_FAT" />
    <uses-permission android:name="android.permission.health.READ_LEAN_BODY_MASS" />
    <uses-permission android:name="android.permission.health.READ_BMI" />
    <uses-permission android:name="android.permission.health.READ_WAIST_CIRCUMFERENCE" />
    
    <!-- Vital signs permissions -->
    <uses-permission android:name="android.permission.health.READ_BLOOD_PRESSURE" />
    <uses-permission android:name="android.permission.health.READ_HEART_RATE_VARIABILITY" />
    <uses-permission android:name="android.permission.health.READ_RESPIRATORY_RATE" />
    <uses-permission android:name="android.permission.health.READ_OXYGEN_SATURATION" />
    <uses-permission android:name="android.permission.health.READ_RESTING_HEART_RATE" />
    
    <!-- Nutrition permissions -->
    <uses-permission android:name="android.permission.health.READ_NUTRITION" />
    <uses-permission android:name="android.permission.health.READ_HYDRATION" />
    
    <!-- Sleep permissions -->
    <uses-permission android:name="android.permission.health.READ_SLEEP" />
    
    <!-- Reproductive health permissions -->
    <uses-permission android:name="android.permission.health.READ_MENSTRUATION" />
    <uses-permission android:name="android.permission.health.READ_OVULATION_TEST" />
    <uses-permission android:name="android.permission.health.READ_BASAL_BODY_TEMPERATURE" />
    <uses-permission android:name="android.permission.health.READ_CERVICAL_MUCUS" />
    
    <!-- Clinical permissions -->
    <uses-permission android:name="android.permission.health.READ_BLOOD_GLUCOSE" />
    
    <!-- Mobility permissions -->
    <uses-permission android:name="android.permission.health.READ_SPEED" />
    <uses-permission android:name="android.permission.health.READ_WHEELCHAIR_PUSHES" />
    
    <!-- Add other permissions as needed for your specific use case -->
</manifest>
```

#### 2. Health Connect Installation
Users need Google Health Connect installed. The plugin provides methods to:
- Check availability: `isHealthAvailable()`
- Open Play Store: `showHealthConnectInPlayStore()`
- Open settings: `openHealthConnectSettings()`

## 📊 Supported Health Data Types

### 🏃‍♂️ Activity & Fitness
- **Steps**: Daily step counts with time-based aggregation
- **Workouts**: Exercise sessions with heart rate, route, and performance metrics
- **Active Calories**: Energy burned during physical activity
- **Total Calories**: Complete daily energy expenditure
- **Distance**: Walking, running, cycling, and swimming distances
- **Heart Rate**: Real-time and workout heart rate data

### 📏 Biometric Measurements
- **Height**: Body height with metric/imperial conversion
- **Weight**: Body weight tracking with trend analysis
- **BMI**: Body Mass Index calculations
- **Body Fat Percentage**: Body composition analysis
- **Lean Body Mass**: Muscle mass measurements
- **Waist Circumference**: Abdominal measurements

### 💓 Vital Signs
- **Blood Pressure**: Systolic and diastolic measurements
- **Heart Rate Variability**: HRV analysis for stress and recovery
- **Resting Heart Rate**: Baseline cardiovascular health
- **Respiratory Rate**: Breathing rate measurements
- **Oxygen Saturation**: Blood oxygen levels (SpO2)

### 🍎 Nutrition & Hydration
- **Dietary Energy**: Caloric intake tracking
- **Macronutrients**: Protein, carbohydrates, and fats
- **Micronutrients**: Vitamins (C, D) and minerals (calcium, iron)
- **Fiber & Sugar**: Dietary fiber and sugar intake
- **Sodium**: Salt consumption monitoring
- **Water Intake**: Hydration tracking

### 😴 Sleep Analysis
- **Sleep Stages**: Light, deep, REM, and awake periods
- **Time in Bed**: Total time spent in bed
- **Sleep Quality**: Efficiency and quality metrics
- **Sleep Heart Rate**: Cardiovascular data during sleep
- **Sleep Respiratory Rate**: Breathing patterns during sleep

### 🌸 Reproductive Health
- **Menstrual Flow**: Cycle tracking and flow intensity
- **Ovulation Tests**: Fertility indicator results
- **Basal Body Temperature**: Temperature-based fertility tracking
- **Cervical Mucus Quality**: Fertility sign monitoring

### 🏥 Clinical Data
- **Blood Glucose**: Diabetes management and monitoring
- **Lab Results**: Clinical test results and values
- **Medical Records**: Structured health record data
- **Medications**: Prescription and supplement tracking

### 🚶‍♀️ Mobility & Movement
- **Walking Speed**: Gait analysis and mobility assessment
- **Step Length**: Stride analysis
- **Walking Asymmetry**: Balance and gait irregularities
- **Wheelchair Usage**: Accessibility and mobility tracking

### 🌍 Environmental Health
- **UV Exposure**: Sun exposure and skin health
- **Audio Exposure**: Hearing health and noise levels

## 🔧 API Reference

<docgen-index>

* [`isHealthAvailable()`](#ishealthavailable)
* [`checkHealthPermissions(...)`](#checkhealthpermissions)
* [`requestHealthPermissions(...)`](#requesthealthpermissions)
* [`requestHealthPermissionsByCategory(...)`](#requesthealthpermissionsbycategory)
* [`openAppleHealthSettings()`](#openapplehealthsettings)
* [`openHealthConnectSettings()`](#openhealthconnectsettings)
* [`showHealthConnectInPlayStore()`](#showhealthconnectinplaystore)
* [`queryAggregated(...)`](#queryaggregated)
* [`queryWorkouts(...)`](#queryworkouts)
* [`queryUnifiedHealthData(...)`](#queryunifiedhealthdata)
* [`queryBiometricData(...)`](#querybiometricdata)
* [`queryVitalSigns(...)`](#queryvitalsigns)
* [`queryNutritionData(...)`](#querynutritiondata)
* [`querySleepData(...)`](#querysleepdata)
* [`queryReproductiveHealth(...)`](#queryreproductivehealth)
* [`queryClinicalData(...)`](#queryclinicaldata)
* [`queryMobilityData(...)`](#querymobilitydata)
* [`queryEnvironmentalData(...)`](#queryenvironmentaldata)
* [`queryBatchHealthData(...)`](#querybatchhealthdata)
* [`queryPaginatedHealthData(...)`](#querypaginatedhealthdata)
* [`getCacheStats()`](#getcachestats)
* [`clearHealthDataCache()`](#clearhealthdatacache)
* [`invalidateCacheForDataTypes(...)`](#invalidatecachefordatatypes)
* [Interfaces](#interfaces)
* [Type Aliases](#type-aliases)

</docgen-index>

<docgen-api>
<!--Update the source file JSDoc comments and rerun docgen to update the docs below-->

### isHealthAvailable()

```typescript
isHealthAvailable() => Promise<{ available: boolean; }>
```

Checks if health API is available.
Android: If false is returned, the Google Health Connect app is probably not installed.
See showHealthConnectInPlayStore()

**Returns:** <code>Promise&lt;{ available: boolean; }&gt;</code>

--------------------


### checkHealthPermissions(...)

```typescript
checkHealthPermissions(permissions: PermissionsRequest) => Promise<PermissionResponse>
```

Returns for each given permission, if it was granted by the underlying health API.
Supports both individual permissions and permission categories for efficient checking.

**Android**: Returns actual permission status from Health Connect
**iOS**: Returns authorization status where available (limited by HealthKit API)

| Param             | Type                                                              | Description                                                      |
| ----------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------- |
| **`permissions`** | <code><a href="#permissionsrequest">PermissionsRequest</a></code> | permissions to query (can specify individual permissions or categories) |

**Returns:** <code>Promise&lt;<a href="#permissionresponse">PermissionResponse</a>&gt;</code>

--------------------


### requestHealthPermissions(...)

```typescript
requestHealthPermissions(permissions: PermissionsRequest) => Promise<PermissionResponse>
```

Requests the permissions from the user.
Supports both individual permissions and permission categories for efficient requesting.

**Android**: Apps can ask only a few times for permissions, after that the user has to grant them manually in
the Health Connect app. See openHealthConnectSettings(). Returns detailed status for each permission.

**iOS**: If the permissions are already granted or denied, this method will just return without asking the user. 
In iOS we can't reliably detect if a user granted or denied a permission. The return value reflects the 
assumption that all permissions were granted.

| Param             | Type                                                              | Description                                                        |
| ----------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| **`permissions`** | <code><a href="#permissionsrequest">PermissionsRequest</a></code> | permissions to request (can specify individual permissions or categories) |

**Returns:** <code>Promise&lt;<a href="#permissionresponse">PermissionResponse</a>&gt;</code>

--------------------


### requestHealthPermissionsByCategory(...)

```typescript
requestHealthPermissionsByCategory(categories: PermissionCategory[]) => Promise<PermissionResponse>
```

Request permissions by category for efficient user consent management.
This is a convenience method that internally calls requestHealthPermissions with expanded permissions.

| Param            | Type                           | Description                   |
| ---------------- | ------------------------------ | ----------------------------- |
| **`categories`** | <code>PermissionCategory[]</code> | permission categories to request |

**Returns:** <code>Promise&lt;<a href="#permissionresponse">PermissionResponse</a>&gt;</code>

--------------------


### openAppleHealthSettings()

```typescript
openAppleHealthSettings() => Promise<void>
```

Opens the apps settings, which is kind of wrong, because health permissions are configured under:
Settings &gt; Apps &gt; (Apple) Health &gt; Access and Devices &gt; [app-name]
But we can't go there directly.

--------------------


### openHealthConnectSettings()

```typescript
openHealthConnectSettings() => Promise<void>
```

Opens the Google Health Connect app

--------------------


### showHealthConnectInPlayStore()

```typescript
showHealthConnectInPlayStore() => Promise<void>
```

Opens the Google Health Connect app in PlayStore

--------------------


### queryAggregated(...)

```typescript
queryAggregated(request: QueryAggregatedRequest) => Promise<QueryAggregatedResponse>
```

Query aggregated data

| Param         | Type                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| **`request`** | <code><a href="#queryaggregatedrequest">QueryAggregatedRequest</a></code> |

**Returns:** <code>Promise&lt;<a href="#queryaggregatedresponse">QueryAggregatedResponse</a>&gt;</code>

--------------------


### queryWorkouts(...)

```typescript
queryWorkouts(request: QueryWorkoutRequest) => Promise<QueryWorkoutResponse>
```

Query workouts with optional heart rate, route, and step data

| Param         | Type                                                                |
| ------------- | ------------------------------------------------------------------- |
| **`request`** | <code><a href="#queryworkoutrequest">QueryWorkoutRequest</a></code> |

**Returns:** <code>Promise&lt;<a href="#queryworkoutresponse">QueryWorkoutResponse</a>&gt;</code>

--------------------


### queryUnifiedHealthData(...)

```typescript
queryUnifiedHealthData(request: UnifiedHealthQuery) => Promise<HealthDataResponse>
```

Query unified health data across multiple data types in a single request

| Param         | Type                                                            |
| ------------- | --------------------------------------------------------------- |
| **`request`** | <code><a href="#unifiedhealthquery">UnifiedHealthQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#healthdataresponse">HealthDataResponse</a>&gt;</code>

--------------------


### queryBiometricData(...)

```typescript
queryBiometricData(request: BiometricQuery) => Promise<BiometricResponse>
```

Query biometric data including height, weight, BMI, body fat, and body composition

| Param         | Type                                                      |
| ------------- | --------------------------------------------------------- |
| **`request`** | <code><a href="#biometricquery">BiometricQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#biometricresponse">BiometricResponse</a>&gt;</code>

--------------------


### queryVitalSigns(...)

```typescript
queryVitalSigns(request: VitalSignsQuery) => Promise<VitalSignsResponse>
```

Query vital signs data including blood pressure, heart rate variability, and respiratory metrics

| Param         | Type                                                          |
| ------------- | ------------------------------------------------------------- |
| **`request`** | <code><a href="#vitalsignsquery">VitalSignsQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#vitalsignsresponse">VitalSignsResponse</a>&gt;</code>

--------------------


### queryNutritionData(...)

```typescript
queryNutritionData(request: NutritionQuery) => Promise<NutritionResponse>
```

Query nutrition data including macronutrients, micronutrients, and hydration

| Param         | Type                                                        |
| ------------- | ----------------------------------------------------------- |
| **`request`** | <code><a href="#nutritionquery">NutritionQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#nutritionresponse">NutritionResponse</a>&gt;</code>

--------------------


### querySleepData(...)

```typescript
querySleepData(request: SleepQuery) => Promise<SleepResponse>
```

Query sleep data including sleep stages, quality metrics, and sleep-related vital signs

| Param         | Type                                                |
| ------------- | --------------------------------------------------- |
| **`request`** | <code><a href="#sleepquery">SleepQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#sleepresponse">SleepResponse</a>&gt;</code>

--------------------


### queryReproductiveHealth(...)

```typescript
queryReproductiveHealth(request: ReproductiveHealthQuery) => Promise<ReproductiveHealthResponse>
```

Query reproductive health data including menstrual cycle, fertility indicators, and pregnancy data

| Param         | Type                                                                      |
| ------------- | ------------------------------------------------------------------------- |
| **`request`** | <code><a href="#reproductivehealthquery">ReproductiveHealthQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#reproductivehealthresponse">ReproductiveHealthResponse</a>&gt;</code>

--------------------


### queryClinicalData(...)

```typescript
queryClinicalData(request: ClinicalQuery) => Promise<ClinicalResponse>
```

Query clinical data including lab results, medical records, and clinical measurements

| Param         | Type                                                      |
| ------------- | --------------------------------------------------------- |
| **`request`** | <code><a href="#clinicalquery">ClinicalQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#clinicalresponse">ClinicalResponse</a>&gt;</code>

--------------------


### queryMobilityData(...)

```typescript
queryMobilityData(request: MobilityQuery) => Promise<MobilityResponse>
```

Query mobility data including walking metrics, gait analysis, and accessibility data

| Param         | Type                                                      |
| ------------- | --------------------------------------------------------- |
| **`request`** | <code><a href="#mobilityquery">MobilityQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#mobilityresponse">MobilityResponse</a>&gt;</code>

--------------------


### queryEnvironmentalData(...)

```typescript
queryEnvironmentalData(request: EnvironmentalQuery) => Promise<EnvironmentalResponse>
```

Query environmental health data including UV exposure and audio exposure levels

| Param         | Type                                                              |
| ------------- | ----------------------------------------------------------------- |
| **`request`** | <code><a href="#environmentalquery">EnvironmentalQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#environmentalresponse">EnvironmentalResponse</a>&gt;</code>

--------------------


### queryBatchHealthData(...)

```typescript
queryBatchHealthData(batchQuery: BatchHealthQuery) => Promise<BatchHealthResponse>
```

Execute batch queries with optimization for better performance

| Param            | Type                                                            |
| ---------------- | --------------------------------------------------------------- |
| **`batchQuery`** | <code><a href="#batchhealthquery">BatchHealthQuery</a></code> |

**Returns:** <code>Promise&lt;<a href="#batchhealthresponse">BatchHealthResponse</a>&gt;</code>

--------------------


### queryPaginatedHealthData(...)

```typescript
queryPaginatedHealthData(query: UnifiedHealthQuery, pagination: PaginationOptions) => Promise<PaginatedHealthResponse>
```

Execute paginated queries for large datasets

| Param            | Type                                                                  |
| ---------------- | --------------------------------------------------------------------- |
| **`query`**      | <code><a href="#unifiedhealthquery">UnifiedHealthQuery</a></code>   |
| **`pagination`** | <code><a href="#paginationoptions">PaginationOptions</a></code>     |

**Returns:** <code>Promise&lt;<a href="#paginatedhealthresponse">PaginatedHealthResponse</a>&gt;</code>

--------------------


### getCacheStats()

```typescript
getCacheStats() => Promise<CacheStats>
```

Get cache statistics for monitoring performance

**Returns:** <code>Promise&lt;<a href="#cachestats">CacheStats</a>&gt;</code>

--------------------


### clearHealthDataCache()

```typescript
clearHealthDataCache() => Promise<void>
```

Clear all cached health data

--------------------


### invalidateCacheForDataTypes(...)

```typescript
invalidateCacheForDataTypes(dataTypes: string[]) => Promise<number>
```

Invalidate cache for specific data types

| Param           | Type                  | Description                        |
| --------------- | --------------------- | ---------------------------------- |
| **`dataTypes`** | <code>string[]</code> | Array of data types to invalidate |

**Returns:** <code>Promise&lt;number&gt;</code> - Number of cache entries invalidated

--------------------


### Interfaces


#### PermissionResponse

| Prop              | Type                                       |
| ----------------- | ------------------------------------------ |
| **`permissions`** | <code>{ [key: string]: boolean; }[]</code> |


#### PermissionsRequest

| Prop              | Type                            |
| ----------------- | ------------------------------- |
| **`permissions`** | <code>HealthPermission[]</code> |


#### QueryAggregatedResponse

| Prop                 | Type                            |
| -------------------- | ------------------------------- |
| **`aggregatedData`** | <code>AggregatedSample[]</code> |


#### AggregatedSample

| Prop            | Type                |
| --------------- | ------------------- |
| **`startDate`** | <code>string</code> |
| **`endDate`**   | <code>string</code> |
| **`value`**     | <code>number</code> |


#### QueryAggregatedRequest

| Prop            | Type                               |
| --------------- | ---------------------------------- |
| **`startDate`** | <code>string</code>                |
| **`endDate`**   | <code>string</code>                |
| **`dataType`**  | <code>'steps' \| 'calories'</code> |
| **`bucket`**    | <code>string</code>                |


#### QueryWorkoutResponse

| Prop           | Type                   |
| -------------- | ---------------------- |
| **`workouts`** | <code>Workout[]</code> |


#### Workout

| Prop                 | Type                           |
| -------------------- | ------------------------------ |
| **`startDate`**      | <code>string</code>            |
| **`endDate`**        | <code>string</code>            |
| **`workoutType`**    | <code>string</code>            |
| **`sourceName`**     | <code>string</code>            |
| **`id`**             | <code>string</code>            |
| **`duration`**       | <code>number</code>            |
| **`distance`**       | <code>number</code>            |
| **`calories`**       | <code>number</code>            |
| **`sourceBundleId`** | <code>string</code>            |
| **`route`**          | <code>RouteSample[]</code>     |
| **`heartRate`**      | <code>HeartRateSample[]</code> |


#### RouteSample

| Prop            | Type                |
| --------------- | ------------------- |
| **`timestamp`** | <code>string</code> |
| **`lat`**       | <code>number</code> |
| **`lng`**       | <code>number</code> |
| **`alt`**       | <code>number</code> |


#### HeartRateSample

| Prop            | Type                |
| --------------- | ------------------- |
| **`timestamp`** | <code>string</code> |
| **`bpm`**       | <code>number</code> |


#### QueryWorkoutRequest

| Prop                   | Type                 |
| ---------------------- | -------------------- |
| **`startDate`**        | <code>string</code>  |
| **`endDate`**          | <code>string</code>  |
| **`includeHeartRate`** | <code>boolean</code> |
| **`includeRoute`**     | <code>boolean</code> |


### Type Aliases


#### HealthPermission

<code>'READ_STEPS' | 'READ_WORKOUTS' | 'READ_ACTIVE_CALORIES' | 'READ_TOTAL_CALORIES' | 'READ_DISTANCE' | 'READ_HEART_RATE' | 'READ_ROUTE' | 'READ_MINDFULNESS' | 'READ_HEIGHT' | 'READ_WEIGHT' | 'READ_BMI' | 'READ_BODY_FAT' | 'READ_LEAN_BODY_MASS' | 'READ_WAIST_CIRCUMFERENCE' | 'READ_BLOOD_PRESSURE' | 'READ_HEART_RATE_VARIABILITY' | 'READ_RESTING_HEART_RATE' | 'READ_RESPIRATORY_RATE' | 'READ_OXYGEN_SATURATION' | 'READ_DIETARY_ENERGY' | 'READ_PROTEIN' | 'READ_CARBOHYDRATES' | 'READ_DIETARY_FATS' | 'READ_FIBER' | 'READ_SUGAR' | 'READ_SODIUM' | 'READ_WATER' | 'READ_VITAMIN_C' | 'READ_VITAMIN_D' | 'READ_CALCIUM' | 'READ_IRON' | 'READ_SLEEP_ANALYSIS' | 'READ_SLEEP_STAGES' | 'READ_TIME_IN_BED' | 'READ_SLEEP_HEART_RATE' | 'READ_SLEEP_RESPIRATORY_RATE' | 'READ_MENSTRUAL_FLOW' | 'READ_OVULATION_TEST' | 'READ_BASAL_BODY_TEMPERATURE' | 'READ_CERVICAL_MUCUS_QUALITY' | 'READ_PREGNANCY' | 'READ_BLOOD_GLUCOSE' | 'READ_CHOLESTEROL' | 'READ_LAB_RESULTS' | 'READ_MEDICAL_RECORDS' | 'READ_MEDICAL_PROCEDURES' | 'READ_MEDICATIONS' | 'READ_WALKING_SPEED' | 'READ_STEP_LENGTH' | 'READ_DOUBLE_SUPPORT_TIME' | 'READ_WALKING_ASYMMETRY' | 'READ_WHEELCHAIR_USE' | 'READ_UV_EXPOSURE' | 'READ_AUDIO_EXPOSURE' | 'READ_NOISE_LEVELS' | 'READ_AIR_QUALITY'</code>

#### PermissionCategory

<code>'ACTIVITY' | 'BIOMETRIC' | 'VITAL_SIGNS' | 'NUTRITION' | 'SLEEP' | 'REPRODUCTIVE_HEALTH' | 'CLINICAL' | 'MOBILITY' | 'ENVIRONMENTAL'</code>

</docgen-api>

## 💡 Usage Examples

### Permission Management

```typescript
// Request permissions by category (recommended)
await HealthPlugin.requestHealthPermissionsByCategory([
  'ACTIVITY',      // Steps, workouts, calories, distance
  'BIOMETRIC',     // Height, weight, BMI, body composition
  'VITAL_SIGNS'    // Blood pressure, heart rate, respiratory rate
]);

// Request specific permissions
await HealthPlugin.requestHealthPermissions({
  permissions: [
    'READ_STEPS',
    'READ_HEART_RATE',
    'READ_SLEEP_ANALYSIS',
    'READ_BLOOD_PRESSURE'
  ]
});

// Check permission status
const status = await HealthPlugin.checkHealthPermissions({
  permissions: ['READ_STEPS', 'READ_HEART_RATE']
});

console.log('Steps permission:', status.permissions.READ_STEPS);
console.log('Heart rate permission:', status.permissions.READ_HEART_RATE);
```

### Activity & Fitness Data

```typescript
// Get daily step counts for the last month
const stepData = await HealthPlugin.queryAggregated({
  startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date().toISOString(),
  dataType: 'steps',
  bucket: 'day'
});

// Get detailed workout information
const workouts = await HealthPlugin.queryWorkouts({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  includeHeartRate: true,
  includeRoute: true,
  includeSteps: true
});

workouts.workouts.forEach(workout => {
  console.log(`${workout.workoutType}: ${workout.duration}s, ${workout.calories} kcal`);
});
```

### Biometric Tracking

```typescript
// Track weight changes over time
const weightData = await HealthPlugin.queryBiometricData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-12-31T23:59:59.999Z',
  dataType: 'weight',
  unit: 'metric', // or 'imperial'
  limit: 365,
  includeSource: true
});

// Get latest body composition data
const bodyComposition = await HealthPlugin.queryBiometricData({
  startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date().toISOString(),
  dataType: 'body-fat',
  limit: 10
});
```

### Vital Signs Monitoring

```typescript
// Monitor blood pressure trends
const bloodPressure = await HealthPlugin.queryVitalSigns({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataType: 'blood-pressure',
  limit: 100,
  includeSource: true
});

// Get heart rate variability data
const hrv = await HealthPlugin.queryVitalSigns({
  startDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date().toISOString(),
  dataType: 'heart-rate-variability',
  limit: 50
});
```

### Nutrition Analysis

```typescript
// Track daily nutrition intake
const nutrition = await HealthPlugin.queryNutritionData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataType: 'dietary-energy',
  aggregateByMeal: true,
  mealType: 'breakfast', // optional filter
  limit: 1000
});

// Monitor hydration
const hydration = await HealthPlugin.queryNutritionData({
  startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  endDate: new Date().toISOString(),
  dataType: 'water',
  aggregateByMeal: false
});
```

### Sleep Analysis

```typescript
// Analyze sleep patterns
const sleepData = await HealthPlugin.querySleepData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataType: 'sleep-stages',
  includeHeartRate: true,
  includeRespiratoryRate: true,
  limit: 31
});

sleepData.samples.forEach(night => {
  console.log(`Sleep efficiency: ${night.sleepEfficiency}%`);
  console.log(`Deep sleep: ${night.stages.deep} minutes`);
});
```

### Unified Health Queries

```typescript
// Get comprehensive health overview
const healthOverview = await HealthPlugin.queryUnifiedHealthData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataTypes: [
    'steps',
    'heart-rate',
    'sleep-analysis',
    'weight',
    'blood-pressure'
  ],
  aggregation: 'daily',
  includeSource: true,
  includeQualityScore: true
});

// Batch query for dashboard
const dashboardData = await HealthPlugin.queryBatchHealthData({
  queries: [
    {
      category: 'ACTIVITY',
      timeRange: 'last_7_days',
      aggregation: 'daily'
    },
    {
      category: 'VITAL_SIGNS',
      timeRange: 'last_30_days',
      aggregation: 'weekly'
    },
    {
      category: 'SLEEP',
      timeRange: 'last_14_days',
      includeQuality: true
    }
  ],
  optimization: {
    enableCaching: true,
    maxCacheAge: 3600 // 1 hour
  }
});
```

### Performance Optimization

```typescript
// Use pagination for large datasets
const paginatedData = await HealthPlugin.queryPaginatedHealthData(
  {
    startDate: '2023-01-01T00:00:00.000Z',
    endDate: '2024-01-01T00:00:00.000Z',
    dataTypes: ['steps', 'heart-rate'],
    aggregation: 'daily'
  },
  {
    limit: 100,
    offset: 0,
    sortBy: 'timestamp',
    sortOrder: 'desc'
  }
);

// Monitor cache performance
const cacheStats = await HealthPlugin.getCacheStats();
console.log(`Cache hit rate: ${cacheStats.hitRate}%`);
console.log(`Cache size: ${cacheStats.size} entries`);

// Clear cache when needed
await HealthPlugin.clearHealthDataCache();

// Invalidate specific data types
const invalidated = await HealthPlugin.invalidateCacheForDataTypes([
  'steps', 'heart-rate'
]);
console.log(`Invalidated ${invalidated} cache entries`);
```

## 🔒 Privacy & Security

### Data Privacy
- **Local Processing**: All health data processing happens locally on the device
- **No Cloud Storage**: The plugin doesn't store or transmit health data to external servers
- **User Control**: Users maintain full control over their health data permissions
- **Granular Permissions**: Request only the specific data types your app needs

### Security Best Practices
- **Minimal Data Requests**: Only request permissions for data your app actually uses
- **Secure Storage**: Use secure storage mechanisms for any cached health data
- **Data Encryption**: Encrypt sensitive health data if stored locally
- **Regular Cleanup**: Implement data retention policies and regular cleanup

### Compliance
- **HIPAA Considerations**: Ensure your app meets HIPAA requirements if applicable
- **GDPR Compliance**: Implement proper consent management and data deletion
- **Platform Guidelines**: Follow Apple and Google health data guidelines
- **App Store Review**: Ensure your app description accurately reflects health data usage

## 🐛 Troubleshooting

### Common Issues

#### Health Connect Not Available (Android)
```typescript
const { available } = await HealthPlugin.isHealthAvailable();
if (!available) {
  // Guide user to install Health Connect
  await HealthPlugin.showHealthConnectInPlayStore();
}
```

#### Permission Denied
```typescript
try {
  await HealthPlugin.requestHealthPermissions({
    permissions: ['READ_STEPS']
  });
} catch (error) {
  if (error.code === 'PERMISSION_DENIED') {
    // Guide user to settings
    await HealthPlugin.openHealthConnectSettings(); // Android
    await HealthPlugin.openAppleHealthSettings();   // iOS
  }
}
```

#### No Data Available
```typescript
const data = await HealthPlugin.queryBiometricData({
  startDate: '2024-01-01T00:00:00.000Z',
  endDate: '2024-01-31T23:59:59.999Z',
  dataType: 'weight'
});

if (data.samples.length === 0) {
  console.log('No weight data available for the specified period');
  // Consider expanding date range or checking permissions
}
```

### Platform-Specific Notes

#### iOS
- HealthKit permissions are permanent once granted/denied
- Some data types may not be available on older iOS versions
- Background data access requires additional setup

#### Android
- Health Connect must be installed and updated
- Permission requests are limited - guide users to manual settings
- Some data types may not be supported by all devices

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
