package com.fit_up.health.capacitor

import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.activity.result.ActivityResultCallback
import androidx.activity.result.ActivityResultLauncher
import androidx.activity.result.contract.ActivityResultContract
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.aggregate.AggregationResult
import androidx.health.connect.client.aggregate.AggregationResultGroupedByPeriod
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
// Biometric records
import androidx.health.connect.client.records.HeightRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
// Vital signs records
import androidx.health.connect.client.records.BloodPressureRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.RespiratoryRateRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
// Nutrition records
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.HydrationRecord
// Sleep records
import androidx.health.connect.client.records.SleepSessionRecord
// Reproductive health records
import androidx.health.connect.client.records.MenstruationFlowRecord
import androidx.health.connect.client.records.OvulationTestRecord
import androidx.health.connect.client.records.BasalBodyTemperatureRecord
import androidx.health.connect.client.records.CervicalMucusRecord
// Clinical records
import androidx.health.connect.client.records.BloodGlucoseRecord
// Mobility records
import androidx.health.connect.client.records.SpeedRecord
import androidx.health.connect.client.records.WheelchairPushesRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import java.util.Optional
import java.util.concurrent.atomic.AtomicReference
import kotlin.jvm.optionals.getOrDefault

enum class CapHealthPermission {
    // Existing permissions
    READ_STEPS, READ_WORKOUTS, READ_HEART_RATE, READ_ROUTE, READ_ACTIVE_CALORIES, READ_TOTAL_CALORIES, READ_DISTANCE,
    // Biometric permissions
    READ_HEIGHT, READ_WEIGHT, READ_BMI, READ_BODY_FAT, READ_LEAN_BODY_MASS, READ_WAIST_CIRCUMFERENCE,
    // Vital signs permissions
    READ_BLOOD_PRESSURE, READ_HEART_RATE_VARIABILITY, READ_RESTING_HEART_RATE, READ_RESPIRATORY_RATE, READ_OXYGEN_SATURATION,
    // Nutrition permissions
    READ_DIETARY_ENERGY, READ_PROTEIN, READ_CARBOHYDRATES, READ_DIETARY_FATS, READ_FIBER, READ_SUGAR, READ_SODIUM, READ_WATER,
    READ_VITAMIN_C, READ_VITAMIN_D, READ_CALCIUM, READ_IRON,
    // Sleep permissions
    READ_SLEEP_ANALYSIS, READ_SLEEP_STAGES, READ_TIME_IN_BED, READ_SLEEP_HEART_RATE, READ_SLEEP_RESPIRATORY_RATE,
    // Reproductive health permissions
    READ_MENSTRUAL_FLOW, READ_OVULATION_TEST, READ_BASAL_BODY_TEMPERATURE, READ_CERVICAL_MUCUS_QUALITY, READ_PREGNANCY,
    // Clinical permissions
    READ_BLOOD_GLUCOSE, READ_CHOLESTEROL, READ_LAB_RESULTS, READ_MEDICAL_RECORDS, READ_MEDICAL_PROCEDURES, READ_MEDICATIONS,
    // Mobility permissions
    READ_WALKING_SPEED, READ_STEP_LENGTH, READ_DOUBLE_SUPPORT_TIME, READ_WALKING_ASYMMETRY, READ_WHEELCHAIR_USE,
    // Environmental permissions
    READ_UV_EXPOSURE, READ_AUDIO_EXPOSURE, READ_NOISE_LEVELS, READ_AIR_QUALITY;

    companion object {
        fun from(s: String): CapHealthPermission? {
            return try {
                CapHealthPermission.valueOf(s)
            } catch (e: Exception) {
                null
            }
        }
    }
}


@CapacitorPlugin(
    name = "HealthPlugin",
    permissions = [
        // Existing permissions
        Permission(alias = "READ_STEPS", strings = ["android.permission.health.READ_STEPS"]),
        Permission(alias = "READ_WORKOUTS", strings = ["android.permission.health.READ_EXERCISE"]),
        Permission(alias = "READ_DISTANCE", strings = ["android.permission.health.READ_DISTANCE"]),
        Permission(alias = "READ_ACTIVE_CALORIES", strings = ["android.permission.health.READ_ACTIVE_CALORIES_BURNED"]),
        Permission(alias = "READ_TOTAL_CALORIES", strings = ["android.permission.health.READ_TOTAL_CALORIES_BURNED"]),
        Permission(alias = "READ_HEART_RATE", strings = ["android.permission.health.READ_HEART_RATE"]),
        Permission(alias = "READ_ROUTE", strings = ["android.permission.health.READ_EXERCISE_ROUTE"]),
        // Biometric permissions
        Permission(alias = "READ_HEIGHT", strings = ["android.permission.health.READ_HEIGHT"]),
        Permission(alias = "READ_WEIGHT", strings = ["android.permission.health.READ_WEIGHT"]),
        Permission(alias = "READ_BODY_FAT", strings = ["android.permission.health.READ_BODY_FAT"]),
        Permission(alias = "READ_LEAN_BODY_MASS", strings = ["android.permission.health.READ_LEAN_BODY_MASS"]),
        // Vital signs permissions
        Permission(alias = "READ_BLOOD_PRESSURE", strings = ["android.permission.health.READ_BLOOD_PRESSURE"]),
        Permission(alias = "READ_HEART_RATE_VARIABILITY", strings = ["android.permission.health.READ_HEART_RATE_VARIABILITY"]),
        Permission(alias = "READ_RESTING_HEART_RATE", strings = ["android.permission.health.READ_RESTING_HEART_RATE"]),
        Permission(alias = "READ_RESPIRATORY_RATE", strings = ["android.permission.health.READ_RESPIRATORY_RATE"]),
        Permission(alias = "READ_OXYGEN_SATURATION", strings = ["android.permission.health.READ_OXYGEN_SATURATION"]),
        // Nutrition permissions
        Permission(alias = "READ_NUTRITION", strings = ["android.permission.health.READ_NUTRITION"]),
        Permission(alias = "READ_WATER", strings = ["android.permission.health.READ_HYDRATION"]),
        // Sleep permissions
        Permission(alias = "READ_SLEEP_ANALYSIS", strings = ["android.permission.health.READ_SLEEP"]),
        // Reproductive health permissions
        Permission(alias = "READ_MENSTRUAL_FLOW", strings = ["android.permission.health.READ_MENSTRUATION"]),
        Permission(alias = "READ_OVULATION_TEST", strings = ["android.permission.health.READ_OVULATION_TEST"]),
        Permission(alias = "READ_BASAL_BODY_TEMPERATURE", strings = ["android.permission.health.READ_BASAL_BODY_TEMPERATURE"]),
        Permission(alias = "READ_CERVICAL_MUCUS_QUALITY", strings = ["android.permission.health.READ_CERVICAL_MUCUS"]),
        // Clinical permissions
        Permission(alias = "READ_BLOOD_GLUCOSE", strings = ["android.permission.health.READ_BLOOD_GLUCOSE"]),
        // Mobility permissions
        Permission(alias = "READ_WALKING_SPEED", strings = ["android.permission.health.READ_SPEED"]),
        Permission(alias = "READ_WHEELCHAIR_USE", strings = ["android.permission.health.READ_WHEELCHAIR_PUSHES"]),
        Permission(alias = "READ_STEP_LENGTH", strings = ["android.permission.health.READ_STEP_LENGTH"]),
        Permission(alias = "READ_DOUBLE_SUPPORT_TIME", strings = ["android.permission.health.READ_DOUBLE_SUPPORT_TIME"]),
        Permission(alias = "READ_WALKING_ASYMMETRY", strings = ["android.permission.health.READ_WALKING_ASYMMETRY"]),
        // Additional nutrition permissions
        Permission(alias = "READ_FIBER", strings = ["android.permission.health.READ_DIETARY_FIBER"]),
        Permission(alias = "READ_SUGAR", strings = ["android.permission.health.READ_DIETARY_SUGAR"]),
        Permission(alias = "READ_SODIUM", strings = ["android.permission.health.READ_DIETARY_SODIUM"]),
        Permission(alias = "READ_VITAMIN_C", strings = ["android.permission.health.READ_VITAMIN_C"]),
        Permission(alias = "READ_VITAMIN_D", strings = ["android.permission.health.READ_VITAMIN_D"]),
        Permission(alias = "READ_CALCIUM", strings = ["android.permission.health.READ_CALCIUM"]),
        Permission(alias = "READ_IRON", strings = ["android.permission.health.READ_IRON"]),
        // Additional clinical permissions
        Permission(alias = "READ_CHOLESTEROL", strings = ["android.permission.health.READ_CHOLESTEROL"]),
        Permission(alias = "READ_MEDICAL_RECORDS", strings = ["android.permission.health.READ_MEDICAL_RECORDS"]),
        Permission(alias = "READ_MEDICAL_PROCEDURES", strings = ["android.permission.health.READ_MEDICAL_PROCEDURES"]),
        Permission(alias = "READ_MEDICATIONS", strings = ["android.permission.health.READ_MEDICATIONS"]),
        // Environmental permissions
        Permission(alias = "READ_UV_EXPOSURE", strings = ["android.permission.health.READ_UV_EXPOSURE"]),
        Permission(alias = "READ_AUDIO_EXPOSURE", strings = ["android.permission.health.READ_AUDIO_EXPOSURE"]),
        Permission(alias = "READ_NOISE_LEVELS", strings = ["android.permission.health.READ_NOISE_LEVELS"]),
        Permission(alias = "READ_AIR_QUALITY", strings = ["android.permission.health.READ_AIR_QUALITY"]),
        // Additional sleep permissions
        Permission(alias = "READ_SLEEP_STAGES", strings = ["android.permission.health.READ_SLEEP"]),
        Permission(alias = "READ_TIME_IN_BED", strings = ["android.permission.health.READ_SLEEP"]),
        Permission(alias = "READ_SLEEP_HEART_RATE", strings = ["android.permission.health.READ_SLEEP"]),
        Permission(alias = "READ_SLEEP_RESPIRATORY_RATE", strings = ["android.permission.health.READ_SLEEP"]),
        // Additional reproductive health permissions
        Permission(alias = "READ_PREGNANCY", strings = ["android.permission.health.READ_PREGNANCY"]),
        // BMI and waist circumference permissions
        Permission(alias = "READ_BMI", strings = ["android.permission.health.READ_BMI"]),
        Permission(alias = "READ_WAIST_CIRCUMFERENCE", strings = ["android.permission.health.READ_WAIST_CIRCUMFERENCE"])
    ]
)
class HealthPlugin : Plugin() {


    private val tag = "CapHealth"

    private lateinit var healthConnectClient: HealthConnectClient
    private var available: Boolean = false

    private lateinit var permissionsLauncher: ActivityResultLauncher<Set<String>>
    override fun load() {
        super.load()

        val contract: ActivityResultContract<Set<String>, Set<String>> =
            PermissionController.createRequestPermissionResultContract()

        val callback: ActivityResultCallback<Set<String>> = ActivityResultCallback { grantedPermissions ->
            val context = requestPermissionContext.get()
            if (context != null) {
                try {
                    val result = grantedPermissionResult(context.requestedPermissions, grantedPermissions, true)
                    
                    // Add guidance if some permissions were denied
                    val deniedCount = context.requestedPermissions.size - grantedPermissions.size
                    if (deniedCount > 0) {
                        result.put("guidance", "Some permissions were not granted. Users can grant them manually in Health Connect settings. Use openHealthConnectSettings() to guide users there.")
                    }
                    
                    context.pluginCal.resolve(result)
                } catch (e: Exception) {
                    Log.e(tag, "Error processing permission result", e)
                    context.pluginCal.reject(
                        "PERMISSION_RESULT_ERROR",
                        "Error processing permission result: ${e.message}",
                        e
                    )
                } finally {
                    requestPermissionContext.set(null)
                }
            }
        }
        permissionsLauncher = activity.registerForActivityResult(contract, callback)
    }

    // Check if Google Health Connect is available. Must be called before anything else
    @PluginMethod
    fun isHealthAvailable(call: PluginCall) {

        if (!available) {
            try {
                healthConnectClient = HealthConnectClient.getOrCreate(context)
                available = true
            } catch (e: Exception) {
                Log.e("CAP-HEALTH", "error health connect client", e)
                available = false
            }
        }


        val result = JSObject()
        result.put("available", available)
        call.resolve(result)
    }


    private val permissionMapping = mapOf(
        // Existing permissions
        Pair(CapHealthPermission.READ_WORKOUTS, "android.permission.health.READ_EXERCISE"),
        Pair(CapHealthPermission.READ_ROUTE, "android.permission.health.READ_EXERCISE_ROUTE"),
        Pair(CapHealthPermission.READ_HEART_RATE, "android.permission.health.READ_HEART_RATE"),
        Pair(CapHealthPermission.READ_ACTIVE_CALORIES, "android.permission.health.READ_ACTIVE_CALORIES_BURNED"),
        Pair(CapHealthPermission.READ_TOTAL_CALORIES, "android.permission.health.READ_TOTAL_CALORIES_BURNED"),
        Pair(CapHealthPermission.READ_DISTANCE, "android.permission.health.READ_DISTANCE"),
        Pair(CapHealthPermission.READ_STEPS, "android.permission.health.READ_STEPS"),
        // Biometric permissions
        Pair(CapHealthPermission.READ_HEIGHT, "android.permission.health.READ_HEIGHT"),
        Pair(CapHealthPermission.READ_WEIGHT, "android.permission.health.READ_WEIGHT"),
        Pair(CapHealthPermission.READ_BODY_FAT, "android.permission.health.READ_BODY_FAT"),
        Pair(CapHealthPermission.READ_LEAN_BODY_MASS, "android.permission.health.READ_LEAN_BODY_MASS"),
        // Vital signs permissions
        Pair(CapHealthPermission.READ_BLOOD_PRESSURE, "android.permission.health.READ_BLOOD_PRESSURE"),
        Pair(CapHealthPermission.READ_HEART_RATE_VARIABILITY, "android.permission.health.READ_HEART_RATE_VARIABILITY"),
        Pair(CapHealthPermission.READ_RESTING_HEART_RATE, "android.permission.health.READ_RESTING_HEART_RATE"),
        Pair(CapHealthPermission.READ_RESPIRATORY_RATE, "android.permission.health.READ_RESPIRATORY_RATE"),
        Pair(CapHealthPermission.READ_OXYGEN_SATURATION, "android.permission.health.READ_OXYGEN_SATURATION"),
        // Nutrition permissions (Health Connect uses single NUTRITION permission for all nutrition data)
        Pair(CapHealthPermission.READ_DIETARY_ENERGY, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_PROTEIN, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_CARBOHYDRATES, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_DIETARY_FATS, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_FIBER, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_SUGAR, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_SODIUM, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_VITAMIN_C, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_VITAMIN_D, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_CALCIUM, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_IRON, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_WATER, "android.permission.health.READ_HYDRATION"),
        // Sleep permissions (Health Connect uses single SLEEP permission)
        Pair(CapHealthPermission.READ_SLEEP_ANALYSIS, "android.permission.health.READ_SLEEP"),
        Pair(CapHealthPermission.READ_SLEEP_STAGES, "android.permission.health.READ_SLEEP"),
        Pair(CapHealthPermission.READ_TIME_IN_BED, "android.permission.health.READ_SLEEP"),
        Pair(CapHealthPermission.READ_SLEEP_HEART_RATE, "android.permission.health.READ_SLEEP"),
        Pair(CapHealthPermission.READ_SLEEP_RESPIRATORY_RATE, "android.permission.health.READ_SLEEP"),
        // Reproductive health permissions
        Pair(CapHealthPermission.READ_MENSTRUAL_FLOW, "android.permission.health.READ_MENSTRUATION"),
        Pair(CapHealthPermission.READ_OVULATION_TEST, "android.permission.health.READ_OVULATION_TEST"),
        Pair(CapHealthPermission.READ_BASAL_BODY_TEMPERATURE, "android.permission.health.READ_BASAL_BODY_TEMPERATURE"),
        Pair(CapHealthPermission.READ_CERVICAL_MUCUS_QUALITY, "android.permission.health.READ_CERVICAL_MUCUS"),
        // Clinical permissions
        Pair(CapHealthPermission.READ_BLOOD_GLUCOSE, "android.permission.health.READ_BLOOD_GLUCOSE"),
        // Mobility permissions
        Pair(CapHealthPermission.READ_WALKING_SPEED, "android.permission.health.READ_SPEED"),
        Pair(CapHealthPermission.READ_WHEELCHAIR_USE, "android.permission.health.READ_WHEELCHAIR_PUSHES"),
        Pair(CapHealthPermission.READ_STEP_LENGTH, "android.permission.health.READ_STEP_LENGTH"),
        Pair(CapHealthPermission.READ_DOUBLE_SUPPORT_TIME, "android.permission.health.READ_DOUBLE_SUPPORT_TIME"),
        Pair(CapHealthPermission.READ_WALKING_ASYMMETRY, "android.permission.health.READ_WALKING_ASYMMETRY"),
        // Additional nutrition permissions (most use the general NUTRITION permission)
        Pair(CapHealthPermission.READ_FIBER, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_SUGAR, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_SODIUM, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_VITAMIN_C, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_VITAMIN_D, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_CALCIUM, "android.permission.health.READ_NUTRITION"),
        Pair(CapHealthPermission.READ_IRON, "android.permission.health.READ_NUTRITION"),
        // Additional clinical permissions
        Pair(CapHealthPermission.READ_CHOLESTEROL, "android.permission.health.READ_CHOLESTEROL"),
        Pair(CapHealthPermission.READ_MEDICAL_RECORDS, "android.permission.health.READ_MEDICAL_RECORDS"),
        Pair(CapHealthPermission.READ_MEDICAL_PROCEDURES, "android.permission.health.READ_MEDICAL_PROCEDURES"),
        Pair(CapHealthPermission.READ_MEDICATIONS, "android.permission.health.READ_MEDICATIONS"),
        // Environmental permissions
        Pair(CapHealthPermission.READ_UV_EXPOSURE, "android.permission.health.READ_UV_EXPOSURE"),
        Pair(CapHealthPermission.READ_AUDIO_EXPOSURE, "android.permission.health.READ_AUDIO_EXPOSURE"),
        Pair(CapHealthPermission.READ_NOISE_LEVELS, "android.permission.health.READ_NOISE_LEVELS"),
        Pair(CapHealthPermission.READ_AIR_QUALITY, "android.permission.health.READ_AIR_QUALITY"),
        // Additional reproductive health permissions
        Pair(CapHealthPermission.READ_PREGNANCY, "android.permission.health.READ_PREGNANCY"),
        // BMI and waist circumference permissions
        Pair(CapHealthPermission.READ_BMI, "android.permission.health.READ_BMI"),
        Pair(CapHealthPermission.READ_WAIST_CIRCUMFERENCE, "android.permission.health.READ_WAIST_CIRCUMFERENCE")
    )

    // Check if a set of permissions are granted
    @PluginMethod
    fun checkHealthPermissions(call: PluginCall) {
        val permissionsToCheck = call.getArray("permissions")
        if (permissionsToCheck == null) {
            call.reject("INVALID_PARAMETERS", "Must provide permissions to check")
            return
        }

        if (permissionsToCheck.length() == 0) {
            call.reject("INVALID_PARAMETERS", "Permissions array cannot be empty")
            return
        }

        val permissions =
            permissionsToCheck.toList<String>().mapNotNull { CapHealthPermission.from(it) }.toSet()

        if (permissions.isEmpty()) {
            call.reject("INVALID_PARAMETERS", "No valid permissions found in the request")
            return
        }

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val grantedPermissions = healthConnectClient.permissionController.getGrantedPermissions()
                val result = grantedPermissionResult(permissions, grantedPermissions, true)

                call.resolve(result)
            } catch (e: Exception) {
                Log.e(tag, "Error checking permissions", e)
                call.reject(
                    "PERMISSION_CHECK_FAILED",
                    "Checking permissions failed: ${e.message}",
                    e,
                    JSObject().apply {
                        put("errorType", e.javaClass.simpleName)
                        put("guidance", "Ensure Health Connect is installed and accessible. You can check with isHealthAvailable() first.")
                    }
                )
            }
        }
    }

    private fun grantedPermissionResult(
        requestPermissions: Set<CapHealthPermission>, 
        grantedPermissions: Set<String>,
        includeDetailedStatus: Boolean = false
    ): JSObject {
        val readPermissions = JSObject()
        val grantedPermissionsWithoutPrefix = grantedPermissions.map { it.substringAfterLast('.') }
        val detailedStatuses = JSArray()
        val grantedList = JSArray()
        val deniedList = JSArray()
        
        for (permission in requestPermissions) {
            val healthConnectPermission = permissionMapping[permission]?.substringAfterLast('.')
            val isGranted = grantedPermissionsWithoutPrefix.contains(healthConnectPermission)
            
            readPermissions.put(permission.name, isGranted)
            
            if (includeDetailedStatus) {
                val status = JSObject().apply {
                    put("permission", permission.name)
                    put("granted", isGranted)
                    put("canRequest", !isGranted) // Can request if not granted
                    put("shouldShowRationale", false) // Health Connect handles rationale internally
                }
                detailedStatuses.put(status)
                
                if (isGranted) {
                    grantedList.put(permission.name)
                } else {
                    deniedList.put(permission.name)
                }
            }
        }

        val result = JSObject()
        result.put("permissions", readPermissions)
        
        if (includeDetailedStatus) {
            result.put("statuses", detailedStatuses)
            result.put("grantedPermissions", grantedList)
            result.put("deniedPermissions", deniedList)
        }
        
        return result
    }

    data class RequestPermissionContext(val requestedPermissions: Set<CapHealthPermission>, val pluginCal: PluginCall)

    private val requestPermissionContext = AtomicReference<RequestPermissionContext>()

    // Request a set of permissions from the user
    @PluginMethod
    fun requestHealthPermissions(call: PluginCall) {
        val permissionsToRequest = call.getArray("permissions")
        if (permissionsToRequest == null) {
            call.reject("INVALID_PARAMETERS", "Must provide permissions to request")
            return
        }

        if (permissionsToRequest.length() == 0) {
            call.reject("INVALID_PARAMETERS", "Permissions array cannot be empty")
            return
        }

        val permissions = permissionsToRequest.toList<String>().mapNotNull { CapHealthPermission.from(it) }.toSet()
        
        if (permissions.isEmpty()) {
            call.reject("INVALID_PARAMETERS", "No valid permissions found in the request")
            return
        }
        
        val healthConnectPermissions = permissions.mapNotNull { permissionMapping[it] }.toSet()

        if (healthConnectPermissions.isEmpty()) {
            call.reject("INVALID_PARAMETERS", "No valid Health Connect permissions could be mapped")
            return
        }

        CoroutineScope(Dispatchers.IO).launch {
            try {
                requestPermissionContext.set(RequestPermissionContext(permissions, call))
                permissionsLauncher.launch(healthConnectPermissions)
            } catch (e: Exception) {
                Log.e(tag, "Error requesting permissions", e)
                call.reject(
                    "PERMISSION_REQUEST_FAILED",
                    "Permission request failed: ${e.message}",
                    e,
                    JSObject().apply {
                        put("errorType", e.javaClass.simpleName)
                        put("guidance", "Ensure Health Connect is installed and accessible. If you've requested permissions too many times, users must grant them manually in Health Connect settings. Use openHealthConnectSettings() to guide users.")
                    }
                )
                requestPermissionContext.set(null)
            }
        }
    }

    // Open Google Health Connect app settings
    @PluginMethod
    fun openHealthConnectSettings(call: PluginCall) {
        try {
            val intent = Intent().apply {
                action = HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS
            }
            context.startActivity(intent)
            call.resolve()
        } catch(e: Exception) {
            call.reject(e.message)
        }
    }

    // Open the Google Play Store to install Health Connect
    @PluginMethod
    fun showHealthConnectInPlayStore(call: PluginCall) {
        val uri =
            Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata")
        val intent = Intent(Intent.ACTION_VIEW, uri)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    // Android equivalent of iOS openAppleHealthSettings - opens Health Connect settings
    @PluginMethod
    fun openAppleHealthSettings(call: PluginCall) {
        // On Android, this redirects to Health Connect settings for API consistency
        openHealthConnectSettings(call)
    }

    private fun getMetricAndMapper(dataType: String): MetricAndMapper {
        return when (dataType) {
            "steps" -> metricAndMapper("steps", CapHealthPermission.READ_STEPS, StepsRecord.COUNT_TOTAL) { it?.toDouble() }
            "active-calories" -> metricAndMapper(
                "calories",
                CapHealthPermission.READ_ACTIVE_CALORIES,
                ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL
            ) { it?.inKilocalories }
            "total-calories" -> metricAndMapper(
                "calories",
                CapHealthPermission.READ_TOTAL_CALORIES,
                TotalCaloriesBurnedRecord.ENERGY_TOTAL
            ) { it?.inKilocalories }
            "distance" -> metricAndMapper("distance", CapHealthPermission.READ_DISTANCE, DistanceRecord.DISTANCE_TOTAL) { it?.inMeters }
            else -> throw RuntimeException("Unsupported dataType: $dataType")
        }
    }

    @PluginMethod
    fun queryAggregated(call: PluginCall) {
        try {
            val startDate = call.getString("startDate")
            val endDate = call.getString("endDate")
            val dataType = call.getString("dataType")
            val bucket = call.getString("bucket")

            if (startDate == null || endDate == null || dataType == null || bucket == null) {
                call.reject("Missing required parameters: startDate, endDate, dataType, or bucket")
                return
            }

            val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
            val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()

            val metricAndMapper = getMetricAndMapper(dataType)

            val period = when (bucket) {
                "day" -> Period.ofDays(1)
                else -> throw RuntimeException("Unsupported bucket: $bucket")
            }


            CoroutineScope(Dispatchers.IO).launch {
                try {

                    val r = queryAggregatedMetric(metricAndMapper, TimeRangeFilter.between(startDateTime, endDateTime), period)

                    val aggregatedList = JSArray()
                    r.forEach { aggregatedList.put(it.toJs()) }

                    val finalResult = JSObject()
                    finalResult.put("aggregatedData", aggregatedList)
                    call.resolve(finalResult)

                } catch (e: Exception) {
                    call.reject("Error querying aggregated data: ${e.message}")
                }
            }
        } catch (e: Exception) {
            call.reject(e.message)
            return
        }
    }


    private fun <M : Any> metricAndMapper(
        name: String,
        permission: CapHealthPermission,
        metric: AggregateMetric<M>,
        mapper: (M?) -> Double?
    ): MetricAndMapper {
        @Suppress("UNCHECKED_CAST")
        return MetricAndMapper(name, permission, metric, mapper as (Any?) -> Double?)
    }

    data class MetricAndMapper(
        val name: String,
        val permission: CapHealthPermission,
        val metric: AggregateMetric<Any>,
        val mapper: (Any?) -> Double?
    ) {
        fun getValue(a: AggregationResult): Double? {
            return mapper(a[metric])
        }
    }

    data class AggregatedSample(val startDate: LocalDateTime, val endDate: LocalDateTime, val value: Double?) {
        fun toJs(): JSObject {
            val o = JSObject()
            o.put("startDate", startDate)
            o.put("endDate", endDate)
            o.put("value", value)

            return o

        }
    }

    private suspend fun queryAggregatedMetric(
        metricAndMapper: MetricAndMapper, timeRange: TimeRangeFilter, period: Period,
    ): List<AggregatedSample> {
        if (!hasPermission(metricAndMapper.permission)) {
            return emptyList()
        }

        val response: List<AggregationResultGroupedByPeriod> = healthConnectClient.aggregateGroupByPeriod(
            AggregateGroupByPeriodRequest(
                metrics = setOf(metricAndMapper.metric),
                timeRangeFilter = timeRange,
                timeRangeSlicer = period
            )
        )

        return response.map {
            val mappedValue = metricAndMapper.getValue(it.result)
            AggregatedSample(it.startTime, it.endTime, mappedValue)
        }

    }

    private suspend fun hasPermission(p: CapHealthPermission): Boolean {
        return healthConnectClient.permissionController.getGrantedPermissions().map { it.substringAfterLast('.') }.toSet()
            .contains(permissionMapping[p]?.substringAfterLast('.'))
    }


    @PluginMethod
    fun queryWorkouts(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val includeHeartRate: Boolean = call.getBoolean("includeHeartRate", false) == true
        val includeRoute: Boolean = call.getBoolean("includeRoute", false) == true
        val includeSteps: Boolean = call.getBoolean("includeSteps", false) == true
        if (startDate == null || endDate == null) {
            call.reject("Missing required parameters: startDate or endDate")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()

        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)
        val request =
            ReadRecordsRequest(ExerciseSessionRecord::class, timeRange, emptySet(), true, 1000)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                // Query workouts (exercise sessions)
                val response = healthConnectClient.readRecords(request)

                val workoutsArray = JSArray()

                for (workout in response.records) {
                    val workoutObject = JSObject()
                    workoutObject.put("id", workout.metadata.id)
                    workoutObject.put(
                        "sourceName",
                        Optional.ofNullable(workout.metadata.device?.model).getOrDefault("") +
                                Optional.ofNullable(workout.metadata.device?.model).getOrDefault("")
                    )
                    workoutObject.put("sourceBundleId", workout.metadata.dataOrigin.packageName)
                    workoutObject.put("startDate", workout.startTime.toString())
                    workoutObject.put("endDate", workout.endTime.toString())
                    workoutObject.put("workoutType", exerciseTypeMapping.getOrDefault(workout.exerciseType, "OTHER"))
                    workoutObject.put("title", workout.title)
                    val duration = if (workout.segments.isEmpty()) {
                        workout.endTime.epochSecond - workout.startTime.epochSecond
                    } else {
                        workout.segments.map { it.endTime.epochSecond - it.startTime.epochSecond }
                            .stream().mapToLong { it }.sum()
                    }
                    workoutObject.put("duration", duration)

                    if (includeSteps) {
                        addWorkoutMetric(workout, workoutObject, getMetricAndMapper("steps"))
                    }

                    val readTotalCaloriesResult = addWorkoutMetric(workout, workoutObject, getMetricAndMapper("total-calories"))
                    if(!readTotalCaloriesResult) {
                        addWorkoutMetric(workout, workoutObject, getMetricAndMapper("active-calories"))
                    }

                    addWorkoutMetric(workout, workoutObject, getMetricAndMapper("distance"))

                    if (includeHeartRate && hasPermission(CapHealthPermission.READ_HEART_RATE)) {
                        // Query and add heart rate data if requested
                        val heartRates =
                            queryHeartRateForWorkout(workout.startTime, workout.endTime)
                        workoutObject.put("heartRate", heartRates)
                    }

                    if (includeRoute && workout.exerciseRouteResult is ExerciseRouteResult.Data) {
                        val route =
                            queryRouteForWorkout(workout.exerciseRouteResult as ExerciseRouteResult.Data)
                        workoutObject.put("route", route)
                    }

                    workoutsArray.put(workoutObject)
                }

                val result = JSObject()
                result.put("workouts", workoutsArray)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying workouts: ${e.message}")
            }
        }
    }

    private suspend fun addWorkoutMetric(
        workout: ExerciseSessionRecord,
        jsWorkout: JSObject,
        metricAndMapper: MetricAndMapper,
    ): Boolean {

        if (hasPermission(metricAndMapper.permission)) {
            try {
                val request = AggregateRequest(
                    setOf(metricAndMapper.metric),
                    TimeRangeFilter.Companion.between(workout.startTime, workout.endTime),
                    emptySet()
                )
                val aggregation = healthConnectClient.aggregate(request)
                val value = metricAndMapper.getValue(aggregation)
                if(value != null) {
                    jsWorkout.put(metricAndMapper.name, value)
                    return true
                }
            } catch (e: Exception) {
                Log.e(tag, "Error", e)
            }
        }
        return false;
    }


    private suspend fun queryHeartRateForWorkout(startTime: Instant, endTime: Instant): JSArray {
        val request =
            ReadRecordsRequest(HeartRateRecord::class, TimeRangeFilter.between(startTime, endTime))
        val heartRateRecords = healthConnectClient.readRecords(request)

        val heartRateArray = JSArray()
        val samples = heartRateRecords.records.flatMap { it.samples }
        for (sample in samples) {
            val heartRateObject = JSObject()
            heartRateObject.put("timestamp", sample.time.toString())
            heartRateObject.put("bpm", sample.beatsPerMinute)
            heartRateArray.put(heartRateObject)
        }
        return heartRateArray
    }

    private fun queryRouteForWorkout(routeResult: ExerciseRouteResult.Data): JSArray {

        val routeArray = JSArray()
        for (record in routeResult.exerciseRoute.route) {
            val routeObject = JSObject()
            routeObject.put("timestamp", record.time.toString())
            routeObject.put("lat", record.latitude)
            routeObject.put("lng", record.longitude)
            routeObject.put("alt", record.altitude)
            routeArray.put(routeObject)
        }
        return routeArray
    }


    private val exerciseTypeMapping = mapOf(
        0 to "OTHER",
        2 to "BADMINTON",
        4 to "BASEBALL",
        5 to "BASKETBALL",
        8 to "BIKING",
        9 to "BIKING_STATIONARY",
        10 to "BOOT_CAMP",
        11 to "BOXING",
        13 to "CALISTHENICS",
        14 to "CRICKET",
        16 to "DANCING",
        25 to "ELLIPTICAL",
        26 to "EXERCISE_CLASS",
        27 to "FENCING",
        28 to "FOOTBALL_AMERICAN",
        29 to "FOOTBALL_AUSTRALIAN",
        31 to "FRISBEE_DISC",
        32 to "GOLF",
        33 to "GUIDED_BREATHING",
        34 to "GYMNASTICS",
        35 to "HANDBALL",
        36 to "HIGH_INTENSITY_INTERVAL_TRAINING",
        37 to "HIKING",
        38 to "ICE_HOCKEY",
        39 to "ICE_SKATING",
        44 to "MARTIAL_ARTS",
        46 to "PADDLING",
        47 to "PARAGLIDING",
        48 to "PILATES",
        50 to "RACQUETBALL",
        51 to "ROCK_CLIMBING",
        52 to "ROLLER_HOCKEY",
        53 to "ROWING",
        54 to "ROWING_MACHINE",
        55 to "RUGBY",
        56 to "RUNNING",
        57 to "RUNNING_TREADMILL",
        58 to "SAILING",
        59 to "SCUBA_DIVING",
        60 to "SKATING",
        61 to "SKIING",
        62 to "SNOWBOARDING",
        63 to "SNOWSHOEING",
        64 to "SOCCER",
        65 to "SOFTBALL",
        66 to "SQUASH",
        68 to "STAIR_CLIMBING",
        69 to "STAIR_CLIMBING_MACHINE",
        70 to "STRENGTH_TRAINING",
        71 to "STRETCHING",
        72 to "SURFING",
        73 to "SWIMMING_OPEN_WATER",
        74 to "SWIMMING_POOL",
        75 to "TABLE_TENNIS",
        76 to "TENNIS",
        78 to "VOLLEYBALL",
        79 to "WALKING",
        80 to "WATER_POLO",
        81 to "WEIGHTLIFTING",
        82 to "WHEELCHAIR",
        83 to "YOGA"
    )

    // Query biometric data
    @PluginMethod
    fun queryBiometricData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val unit = call.getString("unit") ?: "metric"
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "height" -> queryHeightData(timeRange, limit, unit, includeSource)
                    "weight" -> queryWeightData(timeRange, limit, unit, includeSource)
                    "body-fat" -> queryBodyFatData(timeRange, limit, includeSource)
                    "lean-body-mass" -> queryLeanBodyMassData(timeRange, limit, unit, includeSource)
                    else -> {
                        call.reject("Unsupported biometric data type: $dataType")
                        return@launch
                    }
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("unit", if (unit == "imperial") getImperialUnit(dataType) else getMetricUnit(dataType))
                metadata.put("count", samples.length())

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying biometric data: ${e.message}")
            }
        }
    }

    private suspend fun queryHeightData(timeRange: TimeRangeFilter, limit: Int, unit: String, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_HEIGHT)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(HeightRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val heightValue = if (unit == "imperial") {
                // Convert meters to inches
                record.height.inMeters * 39.3701
            } else {
                record.height.inMeters
            }
            
            sample.put("value", heightValue)
            sample.put("unit", if (unit == "imperial") "in" else "m")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryWeightData(timeRange: TimeRangeFilter, limit: Int, unit: String, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_WEIGHT)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(WeightRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val weightValue = if (unit == "imperial") {
                // Convert kg to lbs
                record.weight.inKilograms * 2.20462
            } else {
                record.weight.inKilograms
            }
            
            sample.put("value", weightValue)
            sample.put("unit", if (unit == "imperial") "lb" else "kg")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryBodyFatData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_BODY_FAT)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(BodyFatRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("value", record.percentage.value)
            sample.put("unit", "%")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryLeanBodyMassData(timeRange: TimeRangeFilter, limit: Int, unit: String, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_LEAN_BODY_MASS)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(LeanBodyMassRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val massValue = if (unit == "imperial") {
                // Convert kg to lbs
                record.mass.inKilograms * 2.20462
            } else {
                record.mass.inKilograms
            }
            
            sample.put("value", massValue)
            sample.put("unit", if (unit == "imperial") "lb" else "kg")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun getMetricUnit(dataType: String): String {
        return when (dataType) {
            "height" -> "m"
            "weight", "lean-body-mass" -> "kg"
            "body-fat" -> "%"
            else -> ""
        }
    }

    private fun getImperialUnit(dataType: String): String {
        return when (dataType) {
            "height" -> "in"
            "weight", "lean-body-mass" -> "lb"
            "body-fat" -> "%"
            else -> ""
        }
    }

    // Query vital signs data
    @PluginMethod
    fun queryVitalSigns(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "blood-pressure" -> queryBloodPressureData(timeRange, limit, includeSource)
                    "heart-rate-variability" -> queryHeartRateVariabilityData(timeRange, limit, includeSource)
                    "resting-heart-rate" -> queryRestingHeartRateData(timeRange, limit, includeSource)
                    "respiratory-rate" -> queryRespiratoryRateData(timeRange, limit, includeSource)
                    "oxygen-saturation" -> queryOxygenSaturationData(timeRange, limit, includeSource)
                    else -> {
                        call.reject("Unsupported vital signs data type: $dataType")
                        return@launch
                    }
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("unit", getVitalSignsUnit(dataType))
                metadata.put("count", samples.length())

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying vital signs data: ${e.message}")
            }
        }
    }

    private suspend fun queryBloodPressureData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_BLOOD_PRESSURE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(BloodPressureRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("systolic", record.systolic.inMillimetersOfMercury)
            sample.put("diastolic", record.diastolic.inMillimetersOfMercury)
            sample.put("unit", "mmHg")
            
            // Determine measurement method based on metadata
            record.metadata.device?.let {
                sample.put("measurementMethod", if (it.type == 1) "automatic" else "manual")
            }
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryHeartRateVariabilityData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_HEART_RATE_VARIABILITY)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(HeartRateVariabilityRmssdRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("rmssd", record.heartRateVariabilityMillis)
            sample.put("unit", "ms")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryRestingHeartRateData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_RESTING_HEART_RATE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(RestingHeartRateRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("value", record.beatsPerMinute)
            sample.put("unit", "bpm")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryRespiratoryRateData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_RESPIRATORY_RATE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(RespiratoryRateRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("value", record.rate)
            sample.put("unit", "breaths/min")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryOxygenSaturationData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_OXYGEN_SATURATION)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(OxygenSaturationRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("value", record.percentage.value)
            sample.put("unit", "%")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun getVitalSignsUnit(dataType: String): String {
        return when (dataType) {
            "blood-pressure" -> "mmHg"
            "heart-rate-variability" -> "ms"
            "resting-heart-rate" -> "bpm"
            "respiratory-rate" -> "breaths/min"
            "oxygen-saturation" -> "%"
            else -> ""
        }
    }

    // Query nutrition data
    @PluginMethod
    fun queryNutritionData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val mealType = call.getString("mealType")
        val aggregateByMeal = call.getBoolean("aggregateByMeal", false) == true
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "water" -> queryWaterData(timeRange, limit, includeSource)
                    else -> queryNutritionRecordData(timeRange, dataType, mealType, limit, includeSource)
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("unit", getNutritionUnit(dataType))
                metadata.put("count", samples.length())
                
                // Calculate daily total if requested
                if (aggregateByMeal) {
                    val dailyTotal = calculateDailyTotal(samples)
                    metadata.put("dailyTotal", dailyTotal)
                }

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying nutrition data: ${e.message}")
            }
        }
    }

    private suspend fun queryNutritionRecordData(
        timeRange: TimeRangeFilter,
        dataType: String,
        mealType: String?,
        limit: Int,
        includeSource: Boolean
    ): JSArray {
        if (!hasPermission(CapHealthPermission.READ_DIETARY_ENERGY)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(NutritionRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            // Filter by meal type if specified
            if (mealType != null && record.mealType != getMealTypeCode(mealType)) {
                continue
            }

            val sample = JSObject()
            sample.put("timestamp", record.startTime.toString())
            
            // Extract the requested nutrient value
            val value = when (dataType) {
                "dietary-energy" -> record.energy?.inKilocalories
                "protein" -> record.protein?.inGrams
                "carbohydrates" -> record.totalCarbohydrate?.inGrams
                "dietary-fats" -> record.totalFat?.inGrams
                "fiber" -> record.dietaryFiber?.inGrams
                "sugar" -> record.sugar?.inGrams
                "sodium" -> record.sodium?.inGrams
                "vitamin-c" -> record.vitaminC?.inGrams
                "vitamin-d" -> record.vitaminD?.inGrams
                "calcium" -> record.calcium?.inGrams
                "iron" -> record.iron?.inGrams
                else -> null
            }
            
            if (value != null) {
                sample.put("value", value)
                sample.put("unit", getNutritionUnit(dataType))
                sample.put("mealType", getMealTypeName(record.mealType))
                record.name?.let { sample.put("foodItem", it) }
                
                if (includeSource) {
                    sample.put("source", record.metadata.dataOrigin.packageName)
                    sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                    record.metadata.device?.let {
                        sample.put("device", "${it.manufacturer} ${it.model}")
                    }
                }
                
                samplesArray.put(sample)
            }
        }

        return samplesArray
    }

    private suspend fun queryWaterData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_WATER)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(HydrationRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.startTime.toString())
            sample.put("value", record.volume.inLiters)
            sample.put("unit", "L")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun getMealTypeCode(mealType: String): Int {
        return when (mealType.lowercase()) {
            "breakfast" -> 1
            "lunch" -> 2
            "dinner" -> 3
            "snack" -> 4
            else -> 0 // Unknown
        }
    }

    private fun getMealTypeName(code: Int): String {
        return when (code) {
            1 -> "breakfast"
            2 -> "lunch"
            3 -> "dinner"
            4 -> "snack"
            else -> "unknown"
        }
    }

    private fun getNutritionUnit(dataType: String): String {
        return when (dataType) {
            "dietary-energy" -> "kcal"
            "protein", "carbohydrates", "dietary-fats", "fiber", "sugar", "sodium" -> "g"
            "vitamin-c", "vitamin-d", "calcium", "iron" -> "mg"
            "water" -> "L"
            else -> ""
        }
    }

    private fun calculateDailyTotal(samples: JSArray): Double {
        var total = 0.0
        for (i in 0 until samples.length()) {
            val sample = samples.getJSObject(i)
            total += sample?.getDouble("value") ?: 0.0
        }
        return total
    }

    // Query sleep data
    @PluginMethod
    fun querySleepData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val includeHeartRate = call.getBoolean("includeHeartRate", false) == true
        val includeRespiratoryRate = call.getBoolean("includeRespiratoryRate", false) == true
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = querySleepSessionData(timeRange, dataType, includeHeartRate, includeRespiratoryRate, limit, includeSource)

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("count", samples.length())
                
                // Calculate average sleep duration and efficiency
                if (samples.length() > 0) {
                    val avgDuration = calculateAverageSleepDuration(samples)
                    val avgEfficiency = calculateAverageSleepEfficiency(samples)
                    metadata.put("averageSleepDuration", avgDuration)
                    metadata.put("averageEfficiency", avgEfficiency)
                }

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying sleep data: ${e.message}")
            }
        }
    }

    private suspend fun querySleepSessionData(
        timeRange: TimeRangeFilter,
        dataType: String,
        includeHeartRate: Boolean,
        includeRespiratoryRate: Boolean,
        limit: Int,
        includeSource: Boolean
    ): JSArray {
        if (!hasPermission(CapHealthPermission.READ_SLEEP_ANALYSIS)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(SleepSessionRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            when (dataType) {
                "sleep-analysis", "time-in-bed" -> {
                    val sample = JSObject()
                    sample.put("timestamp", record.startTime.toString())
                    
                    val durationMinutes = (record.endTime.epochSecond - record.startTime.epochSecond) / 60.0
                    sample.put("duration", durationMinutes)
                    sample.put("sleepStage", "asleep") // Overall session
                    
                    // Calculate sleep efficiency if we have stage data
                    if (record.stages.isNotEmpty()) {
                        val totalSleep = calculateTotalSleepTime(record.stages)
                        val efficiency = (totalSleep / durationMinutes) * 100
                        sample.put("efficiency", efficiency)
                    }
                    
                    if (includeSource) {
                        sample.put("source", record.metadata.dataOrigin.packageName)
                        sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                        record.metadata.device?.let {
                            sample.put("device", "${it.manufacturer} ${it.model}")
                        }
                    }
                    
                    samplesArray.put(sample)
                }
                "sleep-stages" -> {
                    if (record.stages.isNotEmpty()) {
                        val sample = JSObject()
                        sample.put("timestamp", record.startTime.toString())
                        
                        val stages = JSObject()
                        var awakeTime = 0.0
                        var lightTime = 0.0
                        var deepTime = 0.0
                        var remTime = 0.0
                        
                        for (stage in record.stages) {
                            val stageDuration = (stage.endTime.epochSecond - stage.startTime.epochSecond) / 60.0
                            when (stage.stage) {
                                1 -> awakeTime += stageDuration // Awake
                                2 -> lightTime += stageDuration // Light
                                3 -> deepTime += stageDuration // Deep
                                4 -> remTime += stageDuration // REM
                                5 -> lightTime += stageDuration // Out of bed (treat as awake/light)
                                else -> lightTime += stageDuration // Unknown
                            }
                        }
                        
                        stages.put("awake", awakeTime)
                        stages.put("light", lightTime)
                        stages.put("deep", deepTime)
                        stages.put("rem", remTime)
                        
                        sample.put("stages", stages)
                        
                        val totalSleepTime = lightTime + deepTime + remTime
                        val timeInBed = (record.endTime.epochSecond - record.startTime.epochSecond) / 60.0
                        
                        sample.put("totalSleepTime", totalSleepTime)
                        sample.put("timeInBed", timeInBed)
                        
                        if (timeInBed > 0) {
                            sample.put("sleepEfficiency", (totalSleepTime / timeInBed) * 100)
                        }
                        
                        if (includeSource) {
                            sample.put("source", record.metadata.dataOrigin.packageName)
                            sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                            record.metadata.device?.let {
                                sample.put("device", "${it.manufacturer} ${it.model}")
                            }
                        }
                        
                        samplesArray.put(sample)
                    }
                }
            }
        }

        return samplesArray
    }

    private fun calculateTotalSleepTime(stages: List<SleepSessionRecord.Stage>): Double {
        var totalSleep = 0.0
        for (stage in stages) {
            // Count light, deep, and REM as sleep (stages 2, 3, 4)
            if (stage.stage in 2..4) {
                totalSleep += (stage.endTime.epochSecond - stage.startTime.epochSecond) / 60.0
            }
        }
        return totalSleep
    }

    private fun calculateAverageSleepDuration(samples: JSArray): Double {
        var total = 0.0
        var count = 0
        for (i in 0 until samples.length()) {
            val sample = samples.getJSObject(i)
            sample?.getDouble("duration")?.let {
                total += it
                count++
            }
            sample?.getDouble("totalSleepTime")?.let {
                total += it
                count++
            }
        }
        return if (count > 0) total / count else 0.0
    }

    private fun calculateAverageSleepEfficiency(samples: JSArray): Double {
        var total = 0.0
        var count = 0
        for (i in 0 until samples.length()) {
            val sample = samples.getJSObject(i)
            sample?.getDouble("efficiency")?.let {
                total += it
                count++
            }
            sample?.getDouble("sleepEfficiency")?.let {
                total += it
                count++
            }
        }
        return if (count > 0) total / count else 0.0
    }

    // Query reproductive health data
    @PluginMethod
    fun queryReproductiveHealth(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "menstrual-flow" -> queryMenstrualFlowData(timeRange, limit, includeSource)
                    "ovulation-test" -> queryOvulationTestData(timeRange, limit, includeSource)
                    "basal-body-temperature" -> queryBasalBodyTemperatureData(timeRange, limit, includeSource)
                    "cervical-mucus-quality" -> queryCervicalMucusData(timeRange, limit, includeSource)
                    else -> {
                        call.reject("Unsupported reproductive health data type: $dataType")
                        return@launch
                    }
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("count", samples.length())
                
                // Calculate cycle length if menstrual flow data
                if (dataType == "menstrual-flow" && samples.length() > 1) {
                    val cycleLength = calculateAverageCycleLength(samples)
                    metadata.put("cycleLength", cycleLength)
                }

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying reproductive health data: ${e.message}")
            }
        }
    }

    private suspend fun queryMenstrualFlowData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_MENSTRUAL_FLOW)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(MenstruationFlowRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val flow = when (record.flow) {
                1 -> "light"
                2 -> "medium"
                3 -> "heavy"
                else -> "none"
            }
            sample.put("flow", flow)
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryOvulationTestData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_OVULATION_TEST)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(OvulationTestRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val result = when (record.result) {
                1 -> "positive"
                2 -> "high"
                3 -> "peak"
                else -> "negative"
            }
            sample.put("result", result)
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryBasalBodyTemperatureData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_BASAL_BODY_TEMPERATURE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(BasalBodyTemperatureRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("temperature", record.temperature.inCelsius)
            sample.put("unit", "celsius")
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private suspend fun queryCervicalMucusData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_CERVICAL_MUCUS_QUALITY)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(CervicalMucusRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            
            val quality = when (record.appearance) {
                1 -> "dry"
                2 -> "sticky"
                3 -> "creamy"
                4 -> "watery"
                5 -> "egg-white"
                else -> "unknown"
            }
            sample.put("quality", quality)
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun calculateAverageCycleLength(samples: JSArray): Double {
        // Find cycle start dates (first day of flow)
        val cycleStarts = mutableListOf<Instant>()
        
        for (i in 0 until samples.length()) {
            val sample = samples.getJSObject(i)
            val flow = sample?.getString("flow")
            if (flow != null && flow != "none") {
                val timestamp = sample.getString("timestamp")
                timestamp?.let {
                    cycleStarts.add(Instant.parse(it))
                }
            }
        }
        
        if (cycleStarts.size < 2) {
            return 0.0
        }
        
        // Calculate average days between cycle starts
        cycleStarts.sort()
        var totalDays = 0.0
        for (i in 1 until cycleStarts.size) {
            val days = (cycleStarts[i].epochSecond - cycleStarts[i-1].epochSecond) / 86400.0
            totalDays += days
        }
        
        return totalDays / (cycleStarts.size - 1)
    }

    // Query clinical data
    @PluginMethod
    fun queryClinicalData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "blood-glucose" -> queryBloodGlucoseData(timeRange, limit, includeSource)
                    else -> {
                        call.reject("Unsupported clinical data type: $dataType")
                        return@launch
                    }
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("count", samples.length())
                metadata.put("unit", getClinicalUnit(dataType))

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying clinical data: ${e.message}")
            }
        }
    }

    private suspend fun queryBloodGlucoseData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_BLOOD_GLUCOSE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(BloodGlucoseRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.time.toString())
            sample.put("value", record.level.inMillimolesPerLiter)
            sample.put("unit", "mmol/L")
            
            // Map meal context
            val mealContext = when (record.mealType) {
                1 -> "before-meal"
                2 -> "after-meal"
                3 -> "fasting"
                else -> "unknown"
            }
            sample.put("mealContext", mealContext)
            
            // Map specimen source
            val specimenSource = when (record.specimenSource) {
                1 -> "interstitial-fluid"
                2 -> "capillary-blood"
                3 -> "plasma"
                4 -> "serum"
                5 -> "tears"
                6 -> "whole-blood"
                else -> "unknown"
            }
            sample.put("specimenSource", specimenSource)
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun getClinicalUnit(dataType: String): String {
        return when (dataType) {
            "blood-glucose" -> "mmol/L"
            "cholesterol" -> "mg/dL"
            else -> ""
        }
    }

    // Query mobility data
    @PluginMethod
    fun queryMobilityData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        val startDateTime = Instant.parse(startDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val endDateTime = Instant.parse(endDate).atZone(ZoneId.systemDefault()).toLocalDateTime()
        val timeRange = TimeRangeFilter.between(startDateTime, endDateTime)

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val samples = when (dataType) {
                    "walking-speed" -> queryWalkingSpeedData(timeRange, limit, includeSource)
                    "wheelchair-use" -> queryWheelchairPushesData(timeRange, limit, includeSource)
                    else -> {
                        call.reject("Unsupported mobility data type: $dataType")
                        return@launch
                    }
                }

                val metadata = JSObject()
                metadata.put("dataType", dataType)
                metadata.put("count", samples.length())
                metadata.put("unit", getMobilityUnit(dataType))
                
                // Calculate average value
                if (samples.length() > 0) {
                    val avgValue = calculateAverageValue(samples)
                    metadata.put("averageValue", avgValue)
                }

                val result = JSObject()
                result.put("samples", samples)
                result.put("metadata", metadata)
                call.resolve(result)

            } catch (e: Exception) {
                call.reject("Error querying mobility data: ${e.message}")
            }
        }
    }

    private suspend fun queryWalkingSpeedData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_WALKING_SPEED)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(SpeedRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            for (sample in record.samples) {
                val sampleObj = JSObject()
                sampleObj.put("timestamp", sample.time.toString())
                sampleObj.put("value", sample.speed.inMetersPerSecond)
                sampleObj.put("unit", "m/s")
                
                if (includeSource) {
                    sampleObj.put("source", record.metadata.dataOrigin.packageName)
                    sampleObj.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                    record.metadata.device?.let {
                        sampleObj.put("device", "${it.manufacturer} ${it.model}")
                    }
                }
                
                samplesArray.put(sampleObj)
            }
        }

        return samplesArray
    }

    private suspend fun queryWheelchairPushesData(timeRange: TimeRangeFilter, limit: Int, includeSource: Boolean): JSArray {
        if (!hasPermission(CapHealthPermission.READ_WHEELCHAIR_USE)) {
            return JSArray()
        }

        val request = ReadRecordsRequest(WheelchairPushesRecord::class, timeRange, emptySet(), false, limit)
        val response = healthConnectClient.readRecords(request)
        val samplesArray = JSArray()

        for (record in response.records) {
            val sample = JSObject()
            sample.put("timestamp", record.startTime.toString())
            sample.put("pushCount", record.count)
            
            val durationMinutes = (record.endTime.epochSecond - record.startTime.epochSecond) / 60.0
            sample.put("duration", durationMinutes)
            
            if (includeSource) {
                sample.put("source", record.metadata.dataOrigin.packageName)
                sample.put("sourceBundleId", record.metadata.dataOrigin.packageName)
                record.metadata.device?.let {
                    sample.put("device", "${it.manufacturer} ${it.model}")
                }
            }
            
            samplesArray.put(sample)
        }

        return samplesArray
    }

    private fun getMobilityUnit(dataType: String): String {
        return when (dataType) {
            "walking-speed" -> "m/s"
            "step-length" -> "m"
            "double-support-time" -> "ms"
            "walking-asymmetry" -> "%"
            "wheelchair-use" -> "pushes"
            else -> ""
        }
    }

    private fun calculateAverageValue(samples: JSArray): Double {
        var total = 0.0
        var count = 0
        for (i in 0 until samples.length()) {
            val sample = samples.getJSObject(i)
            sample?.getDouble("value")?.let {
                total += it
                count++
            }
        }
        return if (count > 0) total / count else 0.0
    }

    // Query environmental data
    @PluginMethod
    fun queryEnvironmentalData(call: PluginCall) {
        val startDate = call.getString("startDate")
        val endDate = call.getString("endDate")
        val dataType = call.getString("dataType")
        val limit = call.getInt("limit") ?: 1000
        val includeSource = call.getBoolean("includeSource", false) == true

        if (startDate == null || endDate == null || dataType == null) {
            call.reject("Missing required parameters: startDate, endDate, or dataType")
            return
        }

        // Note: Android Health Connect doesn't currently support environmental data types
        // like UV exposure or audio exposure. This method is included for API consistency
        // but will return empty results on Android.
        
        val metadata = JSObject()
        metadata.put("dataType", dataType)
        metadata.put("count", 0)
        metadata.put("platform", "android")
        metadata.put("note", "Environmental data types are not currently supported by Android Health Connect")

        val result = JSObject()
        result.put("samples", JSArray())
        result.put("metadata", metadata)
        call.resolve(result)
    }

}
