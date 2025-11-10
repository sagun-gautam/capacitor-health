# HealthKit Permissions and Usage Descriptions

This document outlines all the required Info.plist entries for comprehensive health data access in iOS applications using this Capacitor Health Plugin.

## Required Info.plist Entries

Add the following entries to your app's `Info.plist` file to comply with App Store review guidelines. Customize the descriptions to match your app's specific use case.

### Core HealthKit Permission

```xml
<key>NSHealthShareUsageDescription</key>
<string>This app needs access to your health data to provide comprehensive health tracking and analysis features.</string>
```

### Biometric Data Access

For accessing body measurements like height, weight, BMI, body fat percentage, lean body mass, and waist circumference:

```xml
<key>NSHealthUpdateUsageDescription</key>
<string>This app needs to access your body measurements to provide personalized health insights and track your fitness progress.</string>
```

### Vital Signs Data Access

For accessing blood pressure, heart rate variability, respiratory rate, and oxygen saturation:

```xml
<key>NSHealthClinicalHealthRecordsShareUsageDescription</key>
<string>This app needs access to your vital signs data to monitor your cardiovascular and respiratory health.</string>
```

### Nutrition Data Access

For accessing dietary information, macronutrients, micronutrients, and water intake:

```xml
<key>NSHealthNutritionUsageDescription</key>
<string>This app needs access to your nutrition data to provide comprehensive nutritional analysis and dietary recommendations.</string>
```

### Sleep Data Access

For accessing sleep analysis, sleep stages, and sleep quality metrics:

```xml
<key>NSHealthSleepUsageDescription</key>
<string>This app needs access to your sleep data to provide detailed sleep quality insights and improve your sleep patterns.</string>
```

### Reproductive Health Data Access

For accessing menstrual cycle, fertility, and pregnancy-related data:

```xml
<key>NSHealthReproductiveHealthUsageDescription</key>
<string>This app needs access to your reproductive health data to provide fertility tracking and women's health insights.</string>
```

### Clinical Data Access

For accessing lab results, medical records, and clinical measurements:

```xml
<key>NSHealthClinicalDataUsageDescription</key>
<string>This app needs access to your clinical health data to provide comprehensive health monitoring and clinical insights.</string>
```

### Mobility Data Access

For accessing walking metrics, gait analysis, and mobility measurements:

```xml
<key>NSHealthMobilityUsageDescription</key>
<string>This app needs access to your mobility data to analyze your movement patterns and provide mobility insights.</string>
```

### Environmental Data Access

For accessing UV exposure, audio exposure, and environmental health data:

```xml
<key>NSHealthEnvironmentalUsageDescription</key>
<string>This app needs access to your environmental health data to help you understand how environmental factors affect your health.</string>
```

### Workout and Activity Data Access

For accessing exercise sessions, routes, and activity metrics:

```xml
<key>NSHealthWorkoutUsageDescription</key>
<string>This app needs access to your workout and activity data to provide comprehensive fitness tracking and analysis.</string>
```

### Mindfulness Data Access

For accessing meditation and mindfulness session data:

```xml
<key>NSHealthMindfulnessUsageDescription</key>
<string>This app needs access to your mindfulness session data to track meditation and breathing exercises as part of your overall wellness routine.</string>
```

## App Store Review Guidelines

When submitting your app to the App Store, ensure that:

1. **Specific and Clear**: Each usage description clearly explains why your app needs access to that specific type of health data.

2. **User Benefit**: Descriptions focus on the benefit to the user rather than technical implementation details.

3. **Relevant Features**: Only request permissions for health data types that your app actually uses.

4. **Privacy Compliance**: Your app's privacy policy should align with the health data access you're requesting.

5. **Minimal Data**: Request only the minimum health data necessary for your app's functionality.

## Data Types Covered

This plugin supports access to the following HealthKit data types:

### Biometric Data
- Height (`HKQuantityTypeIdentifierHeight`)
- Weight (`HKQuantityTypeIdentifierBodyMass`)
- BMI (`HKQuantityTypeIdentifierBodyMassIndex`)
- Body Fat Percentage (`HKQuantityTypeIdentifierBodyFatPercentage`)
- Lean Body Mass (`HKQuantityTypeIdentifierLeanBodyMass`)
- Waist Circumference (`HKQuantityTypeIdentifierWaistCircumference`)

### Vital Signs
- Blood Pressure (`HKQuantityTypeIdentifierBloodPressureSystolic`, `HKQuantityTypeIdentifierBloodPressureDiastolic`)
- Heart Rate Variability (`HKQuantityTypeIdentifierHeartRateVariabilitySDNN`)
- Respiratory Rate (`HKQuantityTypeIdentifierRespiratoryRate`)
- Oxygen Saturation (`HKQuantityTypeIdentifierOxygenSaturation`)

### Nutrition
- Dietary Energy (`HKQuantityTypeIdentifierDietaryEnergyConsumed`)
- Protein (`HKQuantityTypeIdentifierDietaryProtein`)
- Carbohydrates (`HKQuantityTypeIdentifierDietaryCarbohydrates`)
- Dietary Fats (`HKQuantityTypeIdentifierDietaryFatTotal`)
- Fiber (`HKQuantityTypeIdentifierDietaryFiber`)
- Sugar (`HKQuantityTypeIdentifierDietarySugar`)
- Sodium (`HKQuantityTypeIdentifierDietarySodium`)
- Water (`HKQuantityTypeIdentifierDietaryWater`)

### Sleep
- Sleep Analysis (`HKCategoryTypeIdentifierSleepAnalysis`)

### Reproductive Health
- Menstrual Flow (`HKCategoryTypeIdentifierMenstrualFlow`)
- Ovulation Test Result (`HKCategoryTypeIdentifierOvulationTestResult`)
- Basal Body Temperature (`HKQuantityTypeIdentifierBasalBodyTemperature`)

### Clinical Data
- Blood Glucose (`HKQuantityTypeIdentifierBloodGlucose`)
- Clinical Records (`HKClinicalTypeIdentifierAllergyRecord`)

### Mobility
- Walking Speed (`HKQuantityTypeIdentifierWalkingSpeed`)
- Step Length (`HKQuantityTypeIdentifierStepLength`)
- Walking Asymmetry (`HKQuantityTypeIdentifierWalkingAsymmetryPercentage`)
- Double Support Time (`HKQuantityTypeIdentifierWalkingDoubleSupportPercentage`)

### Environmental
- UV Exposure (`HKQuantityTypeIdentifierUVExposure`)
- Environmental Audio Exposure (`HKQuantityTypeIdentifierEnvironmentalAudioExposure`)

## Implementation Notes

1. **Granular Permissions**: iOS HealthKit allows users to grant or deny access to individual data types, even if your app requests multiple types.

2. **Authorization Status**: Always check the authorization status before attempting to read health data, as users can change permissions in Settings.

3. **Privacy First**: HealthKit data never leaves the user's device unless explicitly shared by the user through your app.

4. **Background Access**: Some health data types support background delivery, but this requires additional setup and permissions.

For more information, refer to Apple's [HealthKit Documentation](https://developer.apple.com/documentation/healthkit) and [App Store Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).