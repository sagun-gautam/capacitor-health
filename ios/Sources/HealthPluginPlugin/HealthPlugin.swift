import Foundation
import Capacitor
import HealthKit

/**
 * Please read the Capacitor iOS Plugin Development Guide
 * here: https://capacitorjs.com/docs/plugins/ios
 */
@objc(HealthPlugin)
public class HealthPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "HealthPlugin"
    public let jsName = "HealthPlugin"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isHealthAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "checkHealthPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestHealthPermissions", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "openAppleHealthSettings", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showHealthConnectInPlayStore", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryAggregated", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryWorkouts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryBiometricData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryVitalSigns", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryNutritionData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "querySleepData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryReproductiveHealth", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryClinicalData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryMobilityData", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "queryEnvironmentalData", returnType: CAPPluginReturnPromise)
    ]
    
    let healthStore = HKHealthStore()
    
    @objc func isHealthAvailable(_ call: CAPPluginCall) {
        let isAvailable = HKHealthStore.isHealthDataAvailable()
        call.resolve(["available": isAvailable])
    }
    
    @objc func checkHealthPermissions(_ call: CAPPluginCall) {
        guard let permissions = call.getArray("permissions") as? [String] else {
            call.reject("Invalid permissions format")
            return
        }
        
        var result: [String: Bool] = [:]
        var detailedStatuses: [[String: Any]] = []
        
        for permission in permissions {
            let types = permissionToHKObjectType(permission)
            
            if types.isEmpty {
                // Unknown permission type
                result[permission] = false
                detailedStatuses.append([
                    "permission": permission,
                    "granted": false,
                    "canRequest": false,
                    "error": "Unknown permission type"
                ])
                continue
            }
            
            // Check authorization status for each type
            var allGranted = true
            var anyDetermined = false
            
            for type in types {
                let status = healthStore.authorizationStatus(for: type)
                
                switch status {
                case .sharingAuthorized:
                    anyDetermined = true
                case .notDetermined:
                    allGranted = false
                case .sharingDenied:
                    allGranted = false
                    anyDetermined = true
                @unknown default:
                    allGranted = false
                }
            }
            
            // In iOS, we can only reliably detect if permission was explicitly granted
            // If status is notDetermined, we assume it's not granted yet
            let isGranted = allGranted && anyDetermined
            result[permission] = isGranted
            
            detailedStatuses.append([
                "permission": permission,
                "granted": isGranted,
                "canRequest": !anyDetermined || !allGranted,
                "shouldShowRationale": false // iOS doesn't support rationale
            ])
        }
        
        call.resolve([
            "permissions": result,
            "statuses": detailedStatuses
        ])
    }
    
    
    @objc func requestHealthPermissions(_ call: CAPPluginCall) {
        guard let permissions = call.getArray("permissions") as? [String] else {
            call.reject("INVALID_PARAMETERS", "Invalid permissions format. Expected array of permission strings.")
            return
        }
        
        if permissions.isEmpty {
            call.reject("INVALID_PARAMETERS", "Permissions array cannot be empty")
            return
        }
        
        let types: [HKObjectType] = permissions.flatMap { permissionToHKObjectType($0) }
        
        if types.isEmpty {
            call.reject("INVALID_PARAMETERS", "No valid health data types found for the requested permissions")
            return
        }
        
        healthStore.requestAuthorization(toShare: nil, read: Set(types)) { success, error in
            if let error = error {
                // Provide detailed error information
                let errorCode = (error as NSError).code
                let errorDomain = (error as NSError).domain
                
                call.reject(
                    "PERMISSION_REQUEST_FAILED",
                    "Authorization failed: \(error.localizedDescription)",
                    error,
                    [
                        "errorCode": errorCode,
                        "errorDomain": errorDomain,
                        "guidance": "Please ensure HealthKit is enabled in your app's capabilities and that you have added the required usage descriptions to Info.plist"
                    ]
                )
                return
            }
            
            // Check actual authorization status for each permission
            var result: [String: Bool] = [:]
            var detailedStatuses: [[String: Any]] = []
            var grantedPermissions: [String] = []
            var deniedPermissions: [String] = []
            
            for permission in permissions {
                let permissionTypes = self.permissionToHKObjectType(permission)
                var isGranted = false
                
                if !permissionTypes.isEmpty {
                    // Check if all types for this permission are authorized
                    isGranted = permissionTypes.allSatisfy { type in
                        self.healthStore.authorizationStatus(for: type) == .sharingAuthorized
                    }
                }
                
                result[permission] = isGranted
                
                if isGranted {
                    grantedPermissions.append(permission)
                } else {
                    deniedPermissions.append(permission)
                }
                
                detailedStatuses.append([
                    "permission": permission,
                    "granted": isGranted,
                    "canRequest": false, // iOS doesn't allow re-requesting
                    "shouldShowRationale": false
                ])
            }
            
            // Provide guidance if some permissions were denied
            var guidance: String? = nil
            if !deniedPermissions.isEmpty {
                guidance = "Some permissions may not have been granted. In iOS, users must grant permissions through Settings > Health > Data Access & Devices > [Your App]. You can open settings using openAppleHealthSettings()."
            }
            
            var response: [String: Any] = [
                "permissions": result,
                "statuses": detailedStatuses,
                "grantedPermissions": grantedPermissions,
                "deniedPermissions": deniedPermissions
            ]
            
            if let guidance = guidance {
                response["guidance"] = guidance
            }
            
            call.resolve(response)
        }
    }
    
    @objc func openAppleHealthSettings(_ call: CAPPluginCall) {
        if let url = URL(string: UIApplication.openSettingsURLString) {
            DispatchQueue.main.async {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
                call.resolve()
            }
        } else {
            call.reject("Unable to open app-specific settings")
        }
    }
    
    @objc func showHealthConnectInPlayStore(_ call: CAPPluginCall) {
        // iOS equivalent - this method exists for API consistency but is not applicable on iOS
        // since Health Connect is an Android-specific app
        call.reject("PLATFORM_NOT_SUPPORTED", "Health Connect is not available on iOS. Use Apple Health instead.")
    }
    
    // Permission helpers
    func permissionToHKObjectType(_ permission: String) -> [HKObjectType] {
        switch permission {
        case "READ_STEPS":
            return [HKObjectType.quantityType(forIdentifier: .stepCount)].compactMap{$0}
        case "READ_ACTIVE_CALORIES":
            return [HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)].compactMap{$0}
        case "READ_WORKOUTS":
            return [HKObjectType.workoutType()].compactMap{$0}
        case "READ_HEART_RATE":
            return  [HKObjectType.quantityType(forIdentifier: .heartRate)].compactMap{$0}
        case "READ_ROUTE":
            return  [HKSeriesType.workoutRoute()].compactMap{$0}
        case "READ_DISTANCE":
            return [
                HKObjectType.quantityType(forIdentifier: .distanceCycling),
                HKObjectType.quantityType(forIdentifier: .distanceSwimming),
                HKObjectType.quantityType(forIdentifier: .distanceWalkingRunning),
                HKObjectType.quantityType(forIdentifier: .distanceDownhillSnowSports)
            ].compactMap{$0}
        case "READ_MINDFULNESS":
            return [HKObjectType.categoryType(forIdentifier: .mindfulSession)!].compactMap{$0}
        // Biometric data permissions
        case "READ_HEIGHT":
            return [HKObjectType.quantityType(forIdentifier: .height)].compactMap{$0}
        case "READ_WEIGHT":
            return [HKObjectType.quantityType(forIdentifier: .bodyMass)].compactMap{$0}
        case "READ_BMI":
            return [HKObjectType.quantityType(forIdentifier: .bodyMassIndex)].compactMap{$0}
        case "READ_BODY_FAT":
            return [HKObjectType.quantityType(forIdentifier: .bodyFatPercentage)].compactMap{$0}
        case "READ_LEAN_BODY_MASS":
            return [HKObjectType.quantityType(forIdentifier: .leanBodyMass)].compactMap{$0}
        case "READ_WAIST_CIRCUMFERENCE":
            return [HKObjectType.quantityType(forIdentifier: .waistCircumference)].compactMap{$0}
        // Vital signs permissions
        case "READ_BLOOD_PRESSURE":
            return [
                HKObjectType.quantityType(forIdentifier: .bloodPressureSystolic),
                HKObjectType.quantityType(forIdentifier: .bloodPressureDiastolic)
            ].compactMap{$0}
        case "READ_HEART_RATE_VARIABILITY":
            return [HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN)].compactMap{$0}
        case "READ_RESPIRATORY_RATE":
            return [HKObjectType.quantityType(forIdentifier: .respiratoryRate)].compactMap{$0}
        case "READ_OXYGEN_SATURATION":
            return [HKObjectType.quantityType(forIdentifier: .oxygenSaturation)].compactMap{$0}
        // Nutrition permissions
        case "READ_DIETARY_ENERGY":
            return [HKObjectType.quantityType(forIdentifier: .dietaryEnergyConsumed)].compactMap{$0}
        case "READ_PROTEIN":
            return [HKObjectType.quantityType(forIdentifier: .dietaryProtein)].compactMap{$0}
        case "READ_CARBOHYDRATES":
            return [HKObjectType.quantityType(forIdentifier: .dietaryCarbohydrates)].compactMap{$0}
        case "READ_DIETARY_FATS":
            return [HKObjectType.quantityType(forIdentifier: .dietaryFatTotal)].compactMap{$0}
        case "READ_WATER":
            return [HKObjectType.quantityType(forIdentifier: .dietaryWater)].compactMap{$0}
        // Sleep permissions
        case "READ_SLEEP_ANALYSIS":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        case "READ_SLEEP_STAGES":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        case "READ_TIME_IN_BED":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        // Reproductive health permissions
        case "READ_MENSTRUAL_FLOW":
            return [HKObjectType.categoryType(forIdentifier: .menstrualFlow)].compactMap{$0}
        case "READ_OVULATION_TEST":
            return [HKObjectType.categoryType(forIdentifier: .ovulationTestResult)].compactMap{$0}
        case "READ_BASAL_BODY_TEMPERATURE":
            return [HKObjectType.quantityType(forIdentifier: .basalBodyTemperature)].compactMap{$0}
        // Clinical data permissions
        case "READ_BLOOD_GLUCOSE":
            return [HKObjectType.quantityType(forIdentifier: .bloodGlucose)].compactMap{$0}
        case "READ_CHOLESTEROL":
            return [HKObjectType.quantityType(forIdentifier: .bloodGlucose)].compactMap{$0}
        case "READ_MEDICAL_RECORDS":
            return [HKObjectType.clinicalType(forIdentifier: .allergyRecord)].compactMap{$0}
        // Additional nutrition permissions
        case "READ_FIBER":
            return [HKObjectType.quantityType(forIdentifier: .dietaryFiber)].compactMap{$0}
        case "READ_SUGAR":
            return [HKObjectType.quantityType(forIdentifier: .dietarySugar)].compactMap{$0}
        case "READ_SODIUM":
            return [HKObjectType.quantityType(forIdentifier: .dietarySodium)].compactMap{$0}
        case "READ_VITAMIN_C":
            return [HKObjectType.quantityType(forIdentifier: .dietaryVitaminC)].compactMap{$0}
        case "READ_VITAMIN_D":
            return [HKObjectType.quantityType(forIdentifier: .dietaryVitaminD)].compactMap{$0}
        case "READ_CALCIUM":
            return [HKObjectType.quantityType(forIdentifier: .dietaryCalcium)].compactMap{$0}
        case "READ_IRON":
            return [HKObjectType.quantityType(forIdentifier: .dietaryIron)].compactMap{$0}
        // Additional sleep permissions (all use sleepAnalysis)
        case "READ_SLEEP_STAGES":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        case "READ_TIME_IN_BED":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        case "READ_SLEEP_HEART_RATE":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        case "READ_SLEEP_RESPIRATORY_RATE":
            return [HKObjectType.categoryType(forIdentifier: .sleepAnalysis)].compactMap{$0}
        // Additional reproductive health permissions
        case "READ_CERVICAL_MUCUS_QUALITY":
            return [HKObjectType.categoryType(forIdentifier: .cervicalMucusQuality)].compactMap{$0}
        case "READ_PREGNANCY":
            return [HKObjectType.categoryType(forIdentifier: .pregnancy)].compactMap{$0}
        // Additional clinical permissions
        case "READ_LAB_RESULTS":
            return [HKObjectType.clinicalType(forIdentifier: .labResultRecord)].compactMap{$0}
        case "READ_MEDICAL_PROCEDURES":
            return [HKObjectType.clinicalType(forIdentifier: .procedureRecord)].compactMap{$0}
        case "READ_MEDICATIONS":
            return [HKObjectType.clinicalType(forIdentifier: .medicationRecord)].compactMap{$0}
        // Mobility and environmental permissions
        case "READ_WALKING_SPEED":
            return [HKObjectType.quantityType(forIdentifier: .walkingSpeed)].compactMap{$0}
        case "READ_STEP_LENGTH":
            return [HKObjectType.quantityType(forIdentifier: .stepLength)].compactMap{$0}
        case "READ_WALKING_ASYMMETRY":
            return [HKObjectType.quantityType(forIdentifier: .walkingAsymmetryPercentage)].compactMap{$0}
        case "READ_DOUBLE_SUPPORT_TIME":
            return [HKObjectType.quantityType(forIdentifier: .walkingDoubleSupportPercentage)].compactMap{$0}
        case "READ_UV_EXPOSURE":
            return [HKObjectType.quantityType(forIdentifier: .uvExposure)].compactMap{$0}
        case "READ_AUDIO_EXPOSURE":
            return [HKObjectType.quantityType(forIdentifier: .environmentalAudioExposure)].compactMap{$0}
        default:
            return []
        }
    }
    
    func aggregateTypeToHKQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "steps":
            return HKObjectType.quantityType(forIdentifier: .stepCount)
        case "active-calories":
            return HKObjectType.quantityType(forIdentifier: .activeEnergyBurned)
        // Biometric data types
        case "height":
            return HKObjectType.quantityType(forIdentifier: .height)
        case "weight":
            return HKObjectType.quantityType(forIdentifier: .bodyMass)
        case "bmi":
            return HKObjectType.quantityType(forIdentifier: .bodyMassIndex)
        case "body-fat":
            return HKObjectType.quantityType(forIdentifier: .bodyFatPercentage)
        case "lean-body-mass":
            return HKObjectType.quantityType(forIdentifier: .leanBodyMass)
        case "waist-circumference":
            return HKObjectType.quantityType(forIdentifier: .waistCircumference)
        // Vital signs data types
        case "blood-pressure-systolic":
            return HKObjectType.quantityType(forIdentifier: .bloodPressureSystolic)
        case "blood-pressure-diastolic":
            return HKObjectType.quantityType(forIdentifier: .bloodPressureDiastolic)
        case "heart-rate-variability":
            return HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN)
        case "respiratory-rate":
            return HKObjectType.quantityType(forIdentifier: .respiratoryRate)
        case "oxygen-saturation":
            return HKObjectType.quantityType(forIdentifier: .oxygenSaturation)
        // Nutrition data types
        case "dietary-energy":
            return HKObjectType.quantityType(forIdentifier: .dietaryEnergyConsumed)
        case "protein":
            return HKObjectType.quantityType(forIdentifier: .dietaryProtein)
        case "carbohydrates":
            return HKObjectType.quantityType(forIdentifier: .dietaryCarbohydrates)
        case "dietary-fats":
            return HKObjectType.quantityType(forIdentifier: .dietaryFatTotal)
        case "water":
            return HKObjectType.quantityType(forIdentifier: .dietaryWater)
        default:
            return nil
        }
    }
    
    
    @objc func queryAggregated(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataTypeString = call.getString("dataType"),
              let bucket = call.getString("bucket"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        if(dataTypeString == "mindfulness") {
            self.queryMindfulnessAggregated(startDate: startDate, endDate: endDate) {result, error in
                    if let error = error {
                    call.reject(error.localizedDescription)
                } else if let result = result {
                    call.resolve(["aggregatedData": result])
                }
            }
        } else {
            
            guard let dataType = aggregateTypeToHKQuantityType(dataTypeString) else {
                call.reject("Invalid data type")
                return
            }
            
            
            let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
            
            guard let interval = calculateInterval(bucket: bucket) else {
                call.reject("Invalid bucket")
                return
            }
            
            let query = HKStatisticsCollectionQuery(
                quantityType: dataType,
                quantitySamplePredicate: predicate,
                options: [.cumulativeSum],
                anchorDate: startDate,
                intervalComponents: interval
            )
            
            query.initialResultsHandler = { query, result, error in
                if let error = error {
                    call.reject("Error fetching aggregated data: \(error.localizedDescription)")
                    return
                }
                
                var aggregatedSamples: [[String: Any]] = []
                
                result?.enumerateStatistics(from: startDate, to: endDate) { statistics, stop in
                    if let sum = statistics.sumQuantity() {
                        let startDate = statistics.startDate.timeIntervalSince1970 * 1000
                        let endDate = statistics.endDate.timeIntervalSince1970 * 1000
                        
                        var value: Double = -1.0
                        let unitSystem = call.getString("unit") ?? "metric"
                        
                        if(dataTypeString == "steps" && dataType.is(compatibleWith: HKUnit.count())) {
                            value = sum.doubleValue(for: HKUnit.count())
                        } else if(dataTypeString == "active-calories" && dataType.is(compatibleWith: HKUnit.kilocalorie())) {
                            value = sum.doubleValue(for: HKUnit.kilocalorie())
                        } else if(dataTypeString == "mindfulness" && dataType.is(compatibleWith: HKUnit.second())) {
                            value = sum.doubleValue(for: HKUnit.second())
                        } else if let biometricUnit = self.getBiometricUnitForAggregation(dataTypeString, unitSystem: unitSystem), dataType.is(compatibleWith: biometricUnit) {
                            value = sum.doubleValue(for: biometricUnit)
                        }
                        
                        
                        aggregatedSamples.append([
                            "startDate": startDate,
                            "endDate": endDate,
                            "value": value
                        ])
                    }
                }
                
                call.resolve(["aggregatedData": aggregatedSamples])
            }
            
            healthStore.execute(query)
        }
    }
    
    func queryMindfulnessAggregated(startDate: Date, endDate: Date, completion: @escaping ([[String: Any]]?, Error?) -> Void) {
        guard let mindfulType = HKObjectType.categoryType(forIdentifier: .mindfulSession) else {
            completion(nil, NSError(domain: "HealthKit", code: -1, userInfo: [NSLocalizedDescriptionKey: "MindfulSession type unavailable"]))
            return
        }

        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        let query = HKSampleQuery(sampleType: mindfulType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { _, samples, error in
            guard let categorySamples = samples as? [HKCategorySample], error == nil else {
                completion(nil, error)
                return
            }

            // Aggregate total time per day
            
            var dailyDurations: [Date: TimeInterval] = [:]
            let calendar = Calendar.current

            for sample in categorySamples {
                let startOfDay = calendar.startOfDay(for: sample.startDate)
                let duration = sample.endDate.timeIntervalSince(sample.startDate)

                if let existingDuration = dailyDurations[startOfDay] {
                    dailyDurations[startOfDay] = existingDuration + duration
                } else {
                    dailyDurations[startOfDay] = duration
                }
            }

            var aggregatedSamples: [[String: Any]] = []
            var dayComponent = DateComponents()
            dayComponent.day = 1
            dailyDurations.forEach { (dateAndDuration) in
                aggregatedSamples.append([
                    "startDate": dateAndDuration.key,
                    "endDate": calendar.date(byAdding: dayComponent, to: dateAndDuration.key),
                    "value": dateAndDuration.value
                ])
            }
            
            completion(aggregatedSamples, nil)
        }

        healthStore.execute(query)
    }
    
    
    
    private func queryAggregated(for startDate: Date, for endDate: Date, for dataType: HKQuantityType?, completion: @escaping(Double?) -> Void) {
        
    
        guard let quantityType = dataType else {
            completion(nil)
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)

        let query = HKStatisticsQuery(
            quantityType: quantityType,
            quantitySamplePredicate: predicate,
            options: .cumulativeSum
        ) { _, result, _ in
            guard let result = result, let sum = result.sumQuantity() else {
                completion(0.0)
                return
            }
            completion(sum.doubleValue(for: HKUnit.count()))
        }
        
        healthStore.execute(query)
        
    }
    

    
    
    
    func calculateInterval(bucket: String) -> DateComponents? {
        switch bucket {
        case "hour":
            return DateComponents(hour: 1)
        case "day":
            return DateComponents(day: 1)
        case "week":
            return DateComponents(weekOfYear: 1)
        default:
            return nil
        }
    }
    
    var isoDateFormatter: ISO8601DateFormatter = {
        let f = ISO8601DateFormatter()
        f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return f
    }()
    
    
    @objc func queryWorkouts(_ call: CAPPluginCall) {
        guard let startDateString =  call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let includeHeartRate = call.getBool("includeHeartRate"),
              let includeRoute = call.getBool("includeRoute"),
              let includeSteps = call.getBool("includeSteps"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        
        
        // Create a predicate to filter workouts by date
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let workoutQuery = HKSampleQuery(sampleType: HKObjectType.workoutType(), predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { query, samples, error in
            if let error = error {
                call.reject("Error querying workouts: \(error.localizedDescription)")
                return
            }
            
            guard let workouts = samples as? [HKWorkout] else {
                call.resolve(["workouts": []])
                return
            }
            
            var workoutList: [[String: Any]] = []
            var errors: [String: String] = [:]
            let dispatchGroup = DispatchGroup()
            
            // Process each workout
            for workout in workouts {
                var workoutDict: [String: Any] = [
                    "startDate": workout.startDate,
                    "endDate": workout.endDate,
                    "workoutType": self.workoutTypeMapping[workout.workoutActivityType.rawValue, default: "other"],
                    "sourceName": workout.sourceRevision.source.name,
                    "sourceBundleId": workout.sourceRevision.source.bundleIdentifier,
                    "id": workout.uuid.uuidString,
                    "duration": workout.duration,
                    "calories": workout.totalEnergyBurned?.doubleValue(for: .kilocalorie()) ?? 0,
                    "distance": workout.totalDistance?.doubleValue(for: .meter()) ?? 0
                ]
                
                
                var heartRateSamples: [[String: Any]] = []
                var routeSamples: [[String: Any]] = []
                
                // Query heart rate data if requested
                if includeHeartRate {
                    dispatchGroup.enter()
                    self.queryHeartRate(for: workout, completion: { (heartRates, error) in
                        if(error != nil) {
                            errors["heart-rate"] = error
                        }
                        heartRateSamples = heartRates
                        dispatchGroup.leave()
                    })
                }
                
                // Query route data if requested
                if includeRoute {
                    dispatchGroup.enter()
                    self.queryRoute(for: workout, completion: { (routes, error) in
                        if(error != nil) {
                            errors["route"] = error
                        }
                        routeSamples = routes
                        dispatchGroup.leave()
                    })
                }
                
                if includeSteps {
                    dispatchGroup.enter()
                    self.queryAggregated(for: workout.startDate, for: workout.endDate, for: HKObjectType.quantityType(forIdentifier: .stepCount), completion:{ (steps) in
                        if(steps != nil) {
                            workoutDict["steps"] = steps
                        }
                        dispatchGroup.leave()
                    })
                }
                
                dispatchGroup.notify(queue: .main) {
                    workoutDict["heartRate"] = heartRateSamples
                    workoutDict["route"] = routeSamples
                    workoutList.append(workoutDict)
                }
                
                
            }
            
            dispatchGroup.notify(queue: .main) {
                call.resolve(["workouts": workoutList, "errors": errors])
            }
        }
        
        healthStore.execute(workoutQuery)
    }
    
    
    
    // MARK: - Query Heart Rate Data
    private func queryHeartRate(for workout: HKWorkout, completion: @escaping ([[String: Any]], String?) -> Void) {
        let heartRateType = HKObjectType.quantityType(forIdentifier: .heartRate)!
        let predicate = HKQuery.predicateForSamples(withStart: workout.startDate, end: workout.endDate, options: .strictStartDate)
        
        let heartRateQuery = HKSampleQuery(sampleType: heartRateType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { query, samples, error in
            guard let heartRateSamplesData =  samples as? [HKQuantitySample], error == nil else {
                completion([], error?.localizedDescription)
                return
            }
            
            var heartRateSamples: [[String: Any]] = []
            
            for sample in heartRateSamplesData {
                let heartRateUnit = HKUnit.count().unitDivided(by: HKUnit.minute())
                
                let sampleDict: [String: Any] = [
                    "timestamp": sample.startDate,
                    "bpm": sample.quantity.doubleValue(for: heartRateUnit)
                ]
                
                heartRateSamples.append(sampleDict)
            }
            
            
            completion(heartRateSamples, nil)
        }
        
        healthStore.execute(heartRateQuery)
    }
    
    // MARK: - Query Route Data
    private func queryRoute(for workout: HKWorkout, completion: @escaping ([[String: Any]], String?) -> Void) {
        let routeType = HKSeriesType.workoutRoute()
        let predicate = HKQuery.predicateForObjects(from: workout)
        
        let routeQuery = HKSampleQuery(sampleType: routeType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: nil) { query, samples, error in
            guard let routes = samples as? [HKWorkoutRoute], error == nil else {
                completion([], error?.localizedDescription)
                return
            }
            
            var routeLocations: [[String: Any]] = []
            let routeDispatchGroup = DispatchGroup()
            
            // Query locations for each route
            for route in routes {
                routeDispatchGroup.enter()
                self.queryLocations(for: route) { locations in
                    routeLocations.append(contentsOf: locations)
                    routeDispatchGroup.leave()
                }
            }
            
            routeDispatchGroup.notify(queue: .main) {
                completion(routeLocations, nil)
            }
        }
        
        healthStore.execute(routeQuery)
    }
    
    // MARK: - Query Route Locations
    private func queryLocations(for route: HKWorkoutRoute, completion: @escaping ([[String: Any]]) -> Void) {
        var routeLocations: [[String: Any]] = []
        
        let locationQuery = HKWorkoutRouteQuery(route: route) { query, locations, done, error in
            guard let locations = locations, error == nil else {
                completion([])
                return
            }
            
            for location in locations {
                let locationDict: [String: Any] = [
                    "timestamp": location.timestamp,
                    "lat": location.coordinate.latitude,
                    "lng": location.coordinate.longitude,
                    "alt": location.altitude
                ]
                routeLocations.append(locationDict)
            }
            
            if done {
                completion(routeLocations)
            }
        }
        
        healthStore.execute(locationQuery)
    }
    
    
    // MARK: - Biometric Data Query
    @objc func queryBiometricData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        let unitSystem = call.getString("unit") ?? "metric"
        
        guard let quantityType = getBiometricQuantityType(dataType) else {
            call.reject("Invalid biometric data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying biometric data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var biometricSamples: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getBiometricUnit(for: dataType, unitSystem: unitSystem)
                let value = sample.quantity.doubleValue(for: unit)
                
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                biometricSamples.append(sampleDict)
            }
            
            call.resolve(["samples": biometricSamples])
        }
        
        healthStore.execute(query)
    }
    
    private func getBiometricQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "height":
            return HKObjectType.quantityType(forIdentifier: .height)
        case "weight":
            return HKObjectType.quantityType(forIdentifier: .bodyMass)
        case "bmi":
            return HKObjectType.quantityType(forIdentifier: .bodyMassIndex)
        case "body-fat":
            return HKObjectType.quantityType(forIdentifier: .bodyFatPercentage)
        case "lean-body-mass":
            return HKObjectType.quantityType(forIdentifier: .leanBodyMass)
        case "waist-circumference":
            return HKObjectType.quantityType(forIdentifier: .waistCircumference)
        default:
            return nil
        }
    }
    
    private func getBiometricUnit(for dataType: String, unitSystem: String) -> HKUnit {
        switch dataType {
        case "height":
            return unitSystem == "imperial" ? HKUnit.inch() : HKUnit.meter()
        case "weight", "lean-body-mass":
            return unitSystem == "imperial" ? HKUnit.pound() : HKUnit.gramUnit(with: .kilo)
        case "bmi":
            return HKUnit.count()
        case "body-fat":
            return HKUnit.percent()
        case "waist-circumference":
            return unitSystem == "imperial" ? HKUnit.inch() : HKUnit.meter()
        default:
            return HKUnit.count()
        }
    }
    
    private func getBiometricUnitForAggregation(_ dataType: String, unitSystem: String) -> HKUnit? {
        switch dataType {
        case "height":
            return unitSystem == "imperial" ? HKUnit.inch() : HKUnit.meter()
        case "weight":
            return unitSystem == "imperial" ? HKUnit.pound() : HKUnit.gramUnit(with: .kilo)
        case "bmi":
            return HKUnit.count()
        case "body-fat":
            return HKUnit.percent()
        case "lean-body-mass":
            return unitSystem == "imperial" ? HKUnit.pound() : HKUnit.gramUnit(with: .kilo)
        case "waist-circumference":
            return unitSystem == "imperial" ? HKUnit.inch() : HKUnit.meter()
        default:
            return nil
        }
    }
    
    // MARK: - Vital Signs Data Query
    @objc func queryVitalSigns(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        if dataType == "blood-pressure" {
            queryBloodPressureData(startDate: startDate, endDate: endDate, call: call)
        } else {
            querySingleVitalSign(dataType: dataType, startDate: startDate, endDate: endDate, call: call)
        }
    }
    
    private func queryBloodPressureData(startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let systolicType = HKObjectType.quantityType(forIdentifier: .bloodPressureSystolic),
              let diastolicType = HKObjectType.quantityType(forIdentifier: .bloodPressureDiastolic) else {
            call.reject("Blood pressure types not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        let sortDescriptor = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        
        let systolicQuery = HKSampleQuery(sampleType: systolicType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [sortDescriptor]) { _, systolicSamples, error in
            
            if let error = error {
                call.reject("Error querying systolic blood pressure: \(error.localizedDescription)")
                return
            }
            
            let diastolicQuery = HKSampleQuery(sampleType: diastolicType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [sortDescriptor]) { _, diastolicSamples, error in
                
                if let error = error {
                    call.reject("Error querying diastolic blood pressure: \(error.localizedDescription)")
                    return
                }
                
                let systolicData = systolicSamples as? [HKQuantitySample] ?? []
                let diastolicData = diastolicSamples as? [HKQuantitySample] ?? []
                
                var bloodPressureSamples: [[String: Any]] = []
                
                // Match systolic and diastolic readings by timestamp
                for systolicSample in systolicData {
                    if let matchingDiastolic = diastolicData.first(where: { abs($0.startDate.timeIntervalSince(systolicSample.startDate)) < 60 }) {
                        
                        let systolicValue = systolicSample.quantity.doubleValue(for: HKUnit.millimeterOfMercury())
                        let diastolicValue = matchingDiastolic.quantity.doubleValue(for: HKUnit.millimeterOfMercury())
                        
                        let sampleDict: [String: Any] = [
                            "startDate": systolicSample.startDate.timeIntervalSince1970 * 1000,
                            "endDate": systolicSample.endDate.timeIntervalSince1970 * 1000,
                            "systolic": systolicValue,
                            "diastolic": diastolicValue,
                            "unit": "mmHg",
                            "sourceName": systolicSample.sourceRevision.source.name,
                            "sourceBundleId": systolicSample.sourceRevision.source.bundleIdentifier
                        ]
                        
                        bloodPressureSamples.append(sampleDict)
                    }
                }
                
                call.resolve(["samples": bloodPressureSamples])
            }
            
            self.healthStore.execute(diastolicQuery)
        }
        
        healthStore.execute(systolicQuery)
    }
    
    private func querySingleVitalSign(dataType: String, startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let quantityType = getVitalSignQuantityType(dataType) else {
            call.reject("Invalid vital sign data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying vital signs data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var vitalSignSamples: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getVitalSignUnit(for: dataType)
                let value = sample.quantity.doubleValue(for: unit)
                
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                vitalSignSamples.append(sampleDict)
            }
            
            call.resolve(["samples": vitalSignSamples])
        }
        
        healthStore.execute(query)
    }
    
    private func getVitalSignQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "heart-rate-variability":
            return HKObjectType.quantityType(forIdentifier: .heartRateVariabilitySDNN)
        case "respiratory-rate":
            return HKObjectType.quantityType(forIdentifier: .respiratoryRate)
        case "oxygen-saturation":
            return HKObjectType.quantityType(forIdentifier: .oxygenSaturation)
        default:
            return nil
        }
    }
    
    private func getVitalSignUnit(for dataType: String) -> HKUnit {
        switch dataType {
        case "heart-rate-variability":
            return HKUnit.secondUnit(with: .milli)
        case "respiratory-rate":
            return HKUnit.count().unitDivided(by: HKUnit.minute())
        case "oxygen-saturation":
            return HKUnit.percent()
        default:
            return HKUnit.count()
        }
    }
    
    // MARK: - Nutrition Data Query
    @objc func queryNutritionData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        let aggregationType = call.getString("aggregation") ?? "raw"
        let mealType = call.getString("mealType")
        
        if aggregationType == "daily" {
            queryNutritionAggregated(dataType: dataType, startDate: startDate, endDate: endDate, mealType: mealType, call: call)
        } else {
            queryNutritionSamples(dataType: dataType, startDate: startDate, endDate: endDate, mealType: mealType, call: call)
        }
    }
    
    private func queryNutritionSamples(dataType: String, startDate: Date, endDate: Date, mealType: String?, call: CAPPluginCall) {
        guard let quantityType = getNutritionQuantityType(dataType) else {
            call.reject("Invalid nutrition data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying nutrition data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var nutritionSamples: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getNutritionUnit(for: dataType)
                let value = sample.quantity.doubleValue(for: unit)
                
                var sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                // Extract meal type from metadata if available
                if let metadata = sample.metadata,
                   let mealTypeValue = metadata[HKMetadataKeyFoodType] as? String {
                    sampleDict["mealType"] = mealTypeValue
                }
                
                nutritionSamples.append(sampleDict)
            }
            
            call.resolve(["samples": nutritionSamples])
        }
        
        healthStore.execute(query)
    }
    
    private func queryNutritionAggregated(dataType: String, startDate: Date, endDate: Date, mealType: String?, call: CAPPluginCall) {
        guard let quantityType = getNutritionQuantityType(dataType) else {
            call.reject("Invalid nutrition data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        let interval = DateComponents(day: 1)
        
        let query = HKStatisticsCollectionQuery(
            quantityType: quantityType,
            quantitySamplePredicate: predicate,
            options: [.cumulativeSum],
            anchorDate: startDate,
            intervalComponents: interval
        )
        
        query.initialResultsHandler = { query, result, error in
            if let error = error {
                call.reject("Error fetching aggregated nutrition data: \(error.localizedDescription)")
                return
            }
            
            var aggregatedSamples: [[String: Any]] = []
            let unit = self.getNutritionUnit(for: dataType)
            
            result?.enumerateStatistics(from: startDate, to: endDate) { statistics, stop in
                if let sum = statistics.sumQuantity() {
                    let value = sum.doubleValue(for: unit)
                    let startTimestamp = statistics.startDate.timeIntervalSince1970 * 1000
                    let endTimestamp = statistics.endDate.timeIntervalSince1970 * 1000
                    
                    aggregatedSamples.append([
                        "startDate": startTimestamp,
                        "endDate": endTimestamp,
                        "value": value,
                        "unit": unit.unitString
                    ])
                }
            }
            
            call.resolve(["samples": aggregatedSamples])
        }
        
        healthStore.execute(query)
    }
    
    private func getNutritionQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "dietary-energy":
            return HKObjectType.quantityType(forIdentifier: .dietaryEnergyConsumed)
        case "protein":
            return HKObjectType.quantityType(forIdentifier: .dietaryProtein)
        case "carbohydrates":
            return HKObjectType.quantityType(forIdentifier: .dietaryCarbohydrates)
        case "dietary-fats":
            return HKObjectType.quantityType(forIdentifier: .dietaryFatTotal)
        case "water":
            return HKObjectType.quantityType(forIdentifier: .dietaryWater)
        case "fiber":
            return HKObjectType.quantityType(forIdentifier: .dietaryFiber)
        case "sugar":
            return HKObjectType.quantityType(forIdentifier: .dietarySugar)
        case "sodium":
            return HKObjectType.quantityType(forIdentifier: .dietarySodium)
        default:
            return nil
        }
    }
    
    private func getNutritionUnit(for dataType: String) -> HKUnit {
        switch dataType {
        case "dietary-energy":
            return HKUnit.kilocalorie()
        case "protein", "carbohydrates", "dietary-fats", "fiber", "sugar", "sodium":
            return HKUnit.gram()
        case "water":
            return HKUnit.liter()
        default:
            return HKUnit.gram()
        }
    }
    
    // MARK: - Sleep Data Query
    @objc func querySleepData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        let includeHeartRate = call.getBool("includeHeartRate") ?? false
        let dataType = call.getString("dataType") ?? "sleep-analysis"
        
        if dataType == "sleep-stages" {
            querySleepStages(startDate: startDate, endDate: endDate, includeHeartRate: includeHeartRate, call: call)
        } else {
            querySleepAnalysis(startDate: startDate, endDate: endDate, includeHeartRate: includeHeartRate, call: call)
        }
    }
    
    private func querySleepAnalysis(startDate: Date, endDate: Date, includeHeartRate: Bool, call: CAPPluginCall) {
        guard let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
            call.reject("Sleep analysis type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: sleepType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying sleep data: \(error.localizedDescription)")
                return
            }
            
            guard let sleepSamples = samples as? [HKCategorySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var sleepData: [[String: Any]] = []
            let dispatchGroup = DispatchGroup()
            
            for sample in sleepSamples {
                var sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "duration": sample.endDate.timeIntervalSince(sample.startDate) / 60, // in minutes
                    "sleepStage": self.getSleepStageString(sample.value),
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                if includeHeartRate {
                    dispatchGroup.enter()
                    self.querySleepHeartRate(startDate: sample.startDate, endDate: sample.endDate) { heartRateData in
                        sampleDict["heartRate"] = heartRateData
                        dispatchGroup.leave()
                    }
                }
                
                sleepData.append(sampleDict)
            }
            
            dispatchGroup.notify(queue: .main) {
                call.resolve(["samples": sleepData])
            }
        }
        
        healthStore.execute(query)
    }
    
    private func querySleepStages(startDate: Date, endDate: Date, includeHeartRate: Bool, call: CAPPluginCall) {
        guard let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
            call.reject("Sleep analysis type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: sleepType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying sleep stages: \(error.localizedDescription)")
                return
            }
            
            guard let sleepSamples = samples as? [HKCategorySample] else {
                call.resolve(["samples": []])
                return
            }
            
            // Group sleep samples by night
            let groupedSleep = self.groupSleepByNight(sleepSamples)
            var sleepNights: [[String: Any]] = []
            
            for (nightDate, samples) in groupedSleep {
                let stageBreakdown = self.calculateSleepStages(samples)
                
                var nightData: [String: Any] = [
                    "date": nightDate.timeIntervalSince1970 * 1000,
                    "stages": stageBreakdown,
                    "totalSleepTime": stageBreakdown.values.reduce(0, +),
                    "sleepEfficiency": self.calculateSleepEfficiency(samples)
                ]
                
                if includeHeartRate {
                    let sleepStart = samples.map { $0.startDate }.min() ?? nightDate
                    let sleepEnd = samples.map { $0.endDate }.max() ?? nightDate
                    
                    self.querySleepHeartRate(startDate: sleepStart, endDate: sleepEnd) { heartRateData in
                        nightData["heartRate"] = heartRateData
                    }
                }
                
                sleepNights.append(nightData)
            }
            
            call.resolve(["samples": sleepNights])
        }
        
        healthStore.execute(query)
    }
    
    private func querySleepHeartRate(startDate: Date, endDate: Date, completion: @escaping ([[String: Any]]) -> Void) {
        guard let heartRateType = HKObjectType.quantityType(forIdentifier: .heartRate) else {
            completion([])
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: heartRateType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            guard let heartRateSamples = samples as? [HKQuantitySample], error == nil else {
                completion([])
                return
            }
            
            var heartRateData: [[String: Any]] = []
            let heartRateUnit = HKUnit.count().unitDivided(by: HKUnit.minute())
            
            for sample in heartRateSamples {
                heartRateData.append([
                    "timestamp": sample.startDate.timeIntervalSince1970 * 1000,
                    "bpm": sample.quantity.doubleValue(for: heartRateUnit)
                ])
            }
            
            completion(heartRateData)
        }
        
        healthStore.execute(query)
    }
    
    private func getSleepStageString(_ value: Int) -> String {
        switch value {
        case HKCategoryValueSleepAnalysis.inBed.rawValue:
            return "inBed"
        case HKCategoryValueSleepAnalysis.asleepUnspecified.rawValue:
            return "asleep"
        case HKCategoryValueSleepAnalysis.awake.rawValue:
            return "awake"
        case HKCategoryValueSleepAnalysis.asleepCore.rawValue:
            return "light"
        case HKCategoryValueSleepAnalysis.asleepDeep.rawValue:
            return "deep"
        case HKCategoryValueSleepAnalysis.asleepREM.rawValue:
            return "rem"
        default:
            return "unknown"
        }
    }
    
    private func groupSleepByNight(_ samples: [HKCategorySample]) -> [Date: [HKCategorySample]] {
        var grouped: [Date: [HKCategorySample]] = [:]
        let calendar = Calendar.current
        
        for sample in samples {
            // Use the start date to determine which night this belongs to
            let nightDate = calendar.startOfDay(for: sample.startDate)
            
            if grouped[nightDate] == nil {
                grouped[nightDate] = []
            }
            grouped[nightDate]?.append(sample)
        }
        
        return grouped
    }
    
    private func calculateSleepStages(_ samples: [HKCategorySample]) -> [String: Double] {
        var stages: [String: Double] = [
            "awake": 0,
            "light": 0,
            "deep": 0,
            "rem": 0,
            "inBed": 0
        ]
        
        for sample in samples {
            let duration = sample.endDate.timeIntervalSince(sample.startDate) / 60 // in minutes
            let stage = getSleepStageString(sample.value)
            stages[stage] = (stages[stage] ?? 0) + duration
        }
        
        return stages
    }
    
    private func calculateSleepEfficiency(_ samples: [HKCategorySample]) -> Double {
        let totalTimeInBed = samples.reduce(0) { total, sample in
            return total + sample.endDate.timeIntervalSince(sample.startDate)
        }
        
        let totalSleepTime = samples.filter { sample in
            let stage = getSleepStageString(sample.value)
            return stage != "awake" && stage != "inBed"
        }.reduce(0) { total, sample in
            return total + sample.endDate.timeIntervalSince(sample.startDate)
        }
        
        return totalTimeInBed > 0 ? (totalSleepTime / totalTimeInBed) * 100 : 0
    }
    
    // MARK: - Reproductive Health Data Query
    @objc func queryReproductiveHealth(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        switch dataType {
        case "menstrual-flow":
            queryMenstrualFlow(startDate: startDate, endDate: endDate, call: call)
        case "ovulation-test":
            queryOvulationTest(startDate: startDate, endDate: endDate, call: call)
        case "basal-body-temperature":
            queryBasalBodyTemperature(startDate: startDate, endDate: endDate, call: call)
        case "cycle-analysis":
            queryCycleAnalysis(startDate: startDate, endDate: endDate, call: call)
        default:
            call.reject("Invalid reproductive health data type")
        }
    }
    
    private func queryMenstrualFlow(startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let menstrualType = HKObjectType.categoryType(forIdentifier: .menstrualFlow) else {
            call.reject("Menstrual flow type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: menstrualType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying menstrual flow: \(error.localizedDescription)")
                return
            }
            
            guard let menstrualSamples = samples as? [HKCategorySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var menstrualData: [[String: Any]] = []
            
            for sample in menstrualSamples {
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "flowIntensity": self.getMenstrualFlowString(sample.value),
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                menstrualData.append(sampleDict)
            }
            
            call.resolve(["samples": menstrualData])
        }
        
        healthStore.execute(query)
    }
    
    private func queryOvulationTest(startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let ovulationType = HKObjectType.categoryType(forIdentifier: .ovulationTestResult) else {
            call.reject("Ovulation test type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: ovulationType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying ovulation test: \(error.localizedDescription)")
                return
            }
            
            guard let ovulationSamples = samples as? [HKCategorySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var ovulationData: [[String: Any]] = []
            
            for sample in ovulationSamples {
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "testResult": self.getOvulationTestString(sample.value),
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                ovulationData.append(sampleDict)
            }
            
            call.resolve(["samples": ovulationData])
        }
        
        healthStore.execute(query)
    }
    
    private func queryBasalBodyTemperature(startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let bbtType = HKObjectType.quantityType(forIdentifier: .basalBodyTemperature) else {
            call.reject("Basal body temperature type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: bbtType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying basal body temperature: \(error.localizedDescription)")
                return
            }
            
            guard let bbtSamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var bbtData: [[String: Any]] = []
            
            for sample in bbtSamples {
                let temperatureValue = sample.quantity.doubleValue(for: HKUnit.degreeCelsius())
                
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "temperature": temperatureValue,
                    "unit": "°C",
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                bbtData.append(sampleDict)
            }
            
            call.resolve(["samples": bbtData])
        }
        
        healthStore.execute(query)
    }
    
    private func queryCycleAnalysis(startDate: Date, endDate: Date, call: CAPPluginCall) {
        // Query menstrual flow data to analyze cycles
        guard let menstrualType = HKObjectType.categoryType(forIdentifier: .menstrualFlow) else {
            call.reject("Menstrual flow type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: menstrualType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying cycle analysis: \(error.localizedDescription)")
                return
            }
            
            guard let menstrualSamples = samples as? [HKCategorySample] else {
                call.resolve(["cycles": []])
                return
            }
            
            let cycles = self.analyzeMenstrualCycles(menstrualSamples)
            call.resolve(["cycles": cycles])
        }
        
        healthStore.execute(query)
    }
    
    private func getMenstrualFlowString(_ value: Int) -> String {
        switch value {
        case HKCategoryValueMenstrualFlow.unspecified.rawValue:
            return "unspecified"
        case HKCategoryValueMenstrualFlow.light.rawValue:
            return "light"
        case HKCategoryValueMenstrualFlow.medium.rawValue:
            return "medium"
        case HKCategoryValueMenstrualFlow.heavy.rawValue:
            return "heavy"
        case HKCategoryValueMenstrualFlow.none.rawValue:
            return "none"
        default:
            return "unknown"
        }
    }
    
    private func getOvulationTestString(_ value: Int) -> String {
        switch value {
        case HKCategoryValueOvulationTestResult.negative.rawValue:
            return "negative"
        case HKCategoryValueOvulationTestResult.luteinizingHormoneSurge.rawValue:
            return "positive"
        case HKCategoryValueOvulationTestResult.indeterminate.rawValue:
            return "indeterminate"
        default:
            return "unknown"
        }
    }
    
    private func analyzeMenstrualCycles(_ samples: [HKCategorySample]) -> [[String: Any]] {
        var cycles: [[String: Any]] = []
        let calendar = Calendar.current
        
        // Group samples by cycle (assuming cycle starts with first flow day)
        var currentCycleStart: Date?
        var currentCycleSamples: [HKCategorySample] = []
        
        for sample in samples {
            let flowIntensity = getMenstrualFlowString(sample.value)
            
            if flowIntensity != "none" && flowIntensity != "unspecified" {
                if currentCycleStart == nil {
                    currentCycleStart = sample.startDate
                    currentCycleSamples = [sample]
                } else if let cycleStart = currentCycleStart,
                          calendar.dateInterval(of: .day, for: sample.startDate)!.start.timeIntervalSince(cycleStart) > 20 * 24 * 60 * 60 {
                    // New cycle detected (more than 20 days since last cycle start)
                    if let cycleStart = currentCycleStart {
                        let cycleData = self.createCycleData(start: cycleStart, samples: currentCycleSamples)
                        cycles.append(cycleData)
                    }
                    
                    currentCycleStart = sample.startDate
                    currentCycleSamples = [sample]
                } else {
                    currentCycleSamples.append(sample)
                }
            }
        }
        
        // Add the last cycle if it exists
        if let cycleStart = currentCycleStart {
            let cycleData = self.createCycleData(start: cycleStart, samples: currentCycleSamples)
            cycles.append(cycleData)
        }
        
        return cycles
    }
    
    private func createCycleData(start: Date, samples: [HKCategorySample]) -> [String: Any] {
        let flowDays = samples.filter { getMenstrualFlowString($0.value) != "none" }.count
        let cycleLength = samples.last?.endDate.timeIntervalSince(start) ?? 0
        
        return [
            "startDate": start.timeIntervalSince1970 * 1000,
            "cycleLength": Int(cycleLength / (24 * 60 * 60)), // in days
            "flowDays": flowDays,
            "averageFlowIntensity": calculateAverageFlowIntensity(samples)
        ]
    }
    
    private func calculateAverageFlowIntensity(_ samples: [HKCategorySample]) -> String {
        let flowSamples = samples.filter { getMenstrualFlowString($0.value) != "none" }
        guard !flowSamples.isEmpty else { return "none" }
        
        let intensityValues = flowSamples.map { $0.value }
        let averageValue = intensityValues.reduce(0, +) / intensityValues.count
        
        return getMenstrualFlowString(averageValue)
    }
    
    // MARK: - Clinical Data Query
    @objc func queryClinicalData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        switch dataType {
        case "blood-glucose":
            queryBloodGlucose(startDate: startDate, endDate: endDate, call: call)
        case "lab-results":
            queryLabResults(startDate: startDate, endDate: endDate, call: call)
        case "medical-records":
            queryMedicalRecords(startDate: startDate, endDate: endDate, call: call)
        default:
            call.reject("Invalid clinical data type")
        }
    }
    
    private func queryBloodGlucose(startDate: Date, endDate: Date, call: CAPPluginCall) {
        guard let glucoseType = HKObjectType.quantityType(forIdentifier: .bloodGlucose) else {
            call.reject("Blood glucose type not available")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: glucoseType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying blood glucose: \(error.localizedDescription)")
                return
            }
            
            guard let glucoseSamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var glucoseData: [[String: Any]] = []
            
            for sample in glucoseSamples {
                let glucoseValue = sample.quantity.doubleValue(for: HKUnit.milligramsPerDeciliter())
                
                var sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": glucoseValue,
                    "unit": "mg/dL",
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                // Extract meal context from metadata if available
                if let metadata = sample.metadata {
                    if let mealTime = metadata[HKMetadataKeyFoodType] as? String {
                        sampleDict["mealContext"] = mealTime
                    }
                }
                
                glucoseData.append(sampleDict)
            }
            
            call.resolve(["samples": glucoseData])
        }
        
        healthStore.execute(query)
    }
    
    private func queryLabResults(startDate: Date, endDate: Date, call: CAPPluginCall) {
        // Query multiple lab result types
        let labTypes: [(HKQuantityTypeIdentifier, String, HKUnit)] = [
            (.bloodGlucose, "glucose", HKUnit.milligramsPerDeciliter()),
            (.bloodPressureSystolic, "systolic_bp", HKUnit.millimeterOfMercury()),
            (.bloodPressureDiastolic, "diastolic_bp", HKUnit.millimeterOfMercury())
        ]
        
        var allLabResults: [[String: Any]] = []
        let dispatchGroup = DispatchGroup()
        
        for (typeIdentifier, testName, unit) in labTypes {
            guard let quantityType = HKObjectType.quantityType(forIdentifier: typeIdentifier) else { continue }
            
            dispatchGroup.enter()
            
            let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
            
            let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
                
                defer { dispatchGroup.leave() }
                
                guard let quantitySamples = samples as? [HKQuantitySample], error == nil else { return }
                
                for sample in quantitySamples {
                    let value = sample.quantity.doubleValue(for: unit)
                    
                    let labResult: [String: Any] = [
                        "testName": testName,
                        "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                        "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                        "value": value,
                        "unit": unit.unitString,
                        "status": self.getLabResultStatus(testName: testName, value: value),
                        "sourceName": sample.sourceRevision.source.name,
                        "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                    ]
                    
                    allLabResults.append(labResult)
                }
            }
            
            healthStore.execute(query)
        }
        
        dispatchGroup.notify(queue: .main) {
            call.resolve(["samples": allLabResults])
        }
    }
    
    private func queryMedicalRecords(startDate: Date, endDate: Date, call: CAPPluginCall) {
        // Note: Clinical records require special entitlements and are limited in iOS
        // This is a basic implementation for demonstration
        
        guard let allergyType = HKObjectType.clinicalType(forIdentifier: .allergyRecord) else {
            call.reject("Medical records not available - requires clinical data entitlements")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: allergyType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying medical records: \(error.localizedDescription)")
                return
            }
            
            guard let clinicalSamples = samples as? [HKClinicalRecord] else {
                call.resolve(["samples": []])
                return
            }
            
            var medicalRecords: [[String: Any]] = []
            
            for sample in clinicalSamples {
                var recordDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "recordType": sample.clinicalType.identifier,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier
                ]
                
                // Extract FHIR data if available
                if let fhirResource = sample.fhirResource {
                    recordDict["fhirData"] = String(data: fhirResource.data, encoding: .utf8) ?? ""
                }
                
                medicalRecords.append(recordDict)
            }
            
            call.resolve(["samples": medicalRecords])
        }
        
        healthStore.execute(query)
    }
    
    private func getLabResultStatus(testName: String, value: Double) -> String {
        // Basic reference ranges - in production, these should be more comprehensive
        switch testName {
        case "glucose":
            if value < 70 { return "low" }
            else if value > 140 { return "high" }
            else { return "normal" }
        case "systolic_bp":
            if value < 90 { return "low" }
            else if value > 140 { return "high" }
            else { return "normal" }
        case "diastolic_bp":
            if value < 60 { return "low" }
            else if value > 90 { return "high" }
            else { return "normal" }
        default:
            return "unknown"
        }
    }

    let workoutTypeMapping: [UInt : String] =  [
        1 : "americanFootball" ,
        2 : "archery" ,
        3 : "australianFootball" ,
        4 : "badminton" ,
        5 : "baseball" ,
        6 : "basketball" ,
        7 : "bowling" ,
        8 : "boxing" ,
        9 : "climbing" ,
        10 : "cricket" ,
        11 : "crossTraining" ,
        12 : "curling" ,
        13 : "cycling" ,
        14 : "dance" ,
        15 : "danceInspiredTraining" ,
        16 : "elliptical" ,
        17 : "equestrianSports" ,
        18 : "fencing" ,
        19 : "fishing" ,
        20 : "functionalStrengthTraining" ,
        21 : "golf" ,
        22 : "gymnastics" ,
        23 : "handball" ,
        24 : "hiking" ,
        25 : "hockey" ,
        26 : "hunting" ,
        27 : "lacrosse" ,
        28 : "martialArts" ,
        29 : "mindAndBody" ,
        30 : "mixedMetabolicCardioTraining" ,
        31 : "paddleSports" ,
        32 : "play" ,
        33 : "preparationAndRecovery" ,
        34 : "racquetball" ,
        35 : "rowing" ,
        36 : "rugby" ,
        37 : "running" ,
        38 : "sailing" ,
        39 : "skatingSports" ,
        40 : "snowSports" ,
        41 : "soccer" ,
        42 : "softball" ,
        43 : "squash" ,
        44 : "stairClimbing" ,
        45 : "surfingSports" ,
        46 : "swimming" ,
        47 : "tableTennis" ,
        48 : "tennis" ,
        49 : "trackAndField" ,
        50 : "traditionalStrengthTraining" ,
        51 : "volleyball" ,
        52 : "walking" ,
        53 : "waterFitness" ,
        54 : "waterPolo" ,
        55 : "waterSports" ,
        56 : "wrestling" ,
        57 : "yoga" ,
        58 : "barre" ,
        59 : "coreTraining" ,
        60 : "crossCountrySkiing" ,
        61 : "downhillSkiing" ,
        62 : "flexibility" ,
        63 : "highIntensityIntervalTraining" ,
        64 : "jumpRope" ,
        65 : "kickboxing" ,
        66 : "pilates" ,
        67 : "snowboarding" ,
        68 : "stairs" ,
        69 : "stepTraining" ,
        70 : "wheelchairWalkPace" ,
        71 : "wheelchairRunPace" ,
        72 : "taiChi" ,
        73 : "mixedCardio" ,
        74 : "handCycling" ,
        75 : "discSports" ,
        76 : "fitnessGaming" ,
        77 : "cardioDance" ,
        78 : "socialDance" ,
        79 : "pickleball" ,
        80 : "cooldown" ,
        82 : "swimBikeRun" ,
        83 : "transition" ,
        84 : "underwaterDiving" ,
        3000 : "other"
    ]
    
}
    
    // MARK: - Mobility Data Query
    @objc func queryMobilityData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        guard let quantityType = getMobilityQuantityType(dataType) else {
            call.reject("Invalid mobility data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying mobility data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var mobilityData: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getMobilityUnit(for: dataType)
                let value = sample.quantity.doubleValue(for: unit)
                
                let sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier,
                    "mobilityMetric": dataType
                ]
                
                mobilityData.append(sampleDict)
            }
            
            call.resolve(["samples": mobilityData])
        }
        
        healthStore.execute(query)
    }
    
    // MARK: - Environmental Data Query
    @objc func queryEnvironmentalData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        guard let quantityType = getEnvironmentalQuantityType(dataType) else {
            call.reject("Invalid environmental data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying environmental data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var environmentalData: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getEnvironmentalUnit(for: dataType)
                let value = sample.quantity.doubleValue(for: unit)
                
                var sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier,
                    "environmentalMetric": dataType
                ]
                
                // Add exposure level assessment
                if dataType == "audio-exposure" {
                    sampleDict["exposureLevel"] = self.getAudioExposureLevel(value)
                } else if dataType == "uv-exposure" {
                    sampleDict["uvIndex"] = self.getUVIndexLevel(value)
                }
                
                environmentalData.append(sampleDict)
            }
            
            call.resolve(["samples": environmentalData])
        }
        
        healthStore.execute(query)
    }
    
    private func getMobilityQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "walking-speed":
            return HKObjectType.quantityType(forIdentifier: .walkingSpeed)
        case "step-length":
            return HKObjectType.quantityType(forIdentifier: .stepLength)
        case "walking-asymmetry":
            return HKObjectType.quantityType(forIdentifier: .walkingAsymmetryPercentage)
        case "double-support-time":
            return HKObjectType.quantityType(forIdentifier: .walkingDoubleSupportPercentage)
        default:
            return nil
        }
    }
    
    private func getEnvironmentalQuantityType(_ dataType: String) -> HKQuantityType? {
        switch dataType {
        case "uv-exposure":
            return HKObjectType.quantityType(forIdentifier: .uvExposure)
        case "audio-exposure":
            return HKObjectType.quantityType(forIdentifier: .environmentalAudioExposure)
        default:
            return nil
        }
    }
    
    private func getMobilityUnit(for dataType: String) -> HKUnit {
        switch dataType {
        case "walking-speed":
            return HKUnit.meter().unitDivided(by: HKUnit.second())
        case "step-length":
            return HKUnit.meter()
        case "walking-asymmetry", "double-support-time":
            return HKUnit.percent()
        default:
            return HKUnit.count()
        }
    }
    
    private func getEnvironmentalUnit(for dataType: String) -> HKUnit {
        switch dataType {
        case "uv-exposure":
            return HKUnit.count() // UV Index
        case "audio-exposure":
            return HKUnit.decibelAWeighted()
        default:
            return HKUnit.count()
        }
    }
    
    private func getAudioExposureLevel(_ decibels: Double) -> String {
        switch decibels {
        case 0..<50:
            return "quiet"
        case 50..<70:
            return "moderate"
        case 70..<85:
            return "loud"
        case 85..<100:
            return "very_loud"
        default:
            return "dangerous"
        }
    }
    
    private func getUVIndexLevel(_ uvIndex: Double) -> String {
        switch uvIndex {
        case 0..<3:
            return "low"
        case 3..<6:
            return "moderate"
        case 6..<8:
            return "high"
        case 8..<11:
            return "very_high"
        default:
            return "extreme"
        }
    }
    
    // MARK: - Environmental Data Query
    @objc func queryEnvironmentalData(_ call: CAPPluginCall) {
        guard let startDateString = call.getString("startDate"),
              let endDateString = call.getString("endDate"),
              let dataType = call.getString("dataType"),
              let startDate = self.isoDateFormatter.date(from: startDateString),
              let endDate = self.isoDateFormatter.date(from: endDateString) else {
            call.reject("Invalid parameters")
            return
        }
        
        guard let quantityType = getEnvironmentalQuantityType(dataType) else {
            call.reject("Invalid environmental data type")
            return
        }
        
        let predicate = HKQuery.predicateForSamples(withStart: startDate, end: endDate, options: .strictStartDate)
        
        let query = HKSampleQuery(sampleType: quantityType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)]) { query, samples, error in
            
            if let error = error {
                call.reject("Error querying environmental data: \(error.localizedDescription)")
                return
            }
            
            guard let quantitySamples = samples as? [HKQuantitySample] else {
                call.resolve(["samples": []])
                return
            }
            
            var environmentalData: [[String: Any]] = []
            
            for sample in quantitySamples {
                let unit = self.getEnvironmentalUnit(for: dataType)
                let value = sample.quantity.doubleValue(for: unit)
                
                var sampleDict: [String: Any] = [
                    "startDate": sample.startDate.timeIntervalSince1970 * 1000,
                    "endDate": sample.endDate.timeIntervalSince1970 * 1000,
                    "value": value,
                    "unit": unit.unitString,
                    "sourceName": sample.sourceRevision.source.name,
                    "sourceBundleId": sample.sourceRevision.source.bundleIdentifier,
                    "environmentalMetric": dataType
                ]
                
                // Add exposure level assessment
                if dataType == "audio-exposure" {
                    sampleDict["exposureLevel"] = self.getAudioExposureLevel(value)
                } else if dataType == "uv-exposure" {
                    sampleDict["uvIndex"] = self.getUVIndexLevel(value)
                }
                
                environmentalData.append(sampleDict)
            }
            
            call.resolve(["samples": environmentalData])
        }
        
        healthStore.execute(query)
    }