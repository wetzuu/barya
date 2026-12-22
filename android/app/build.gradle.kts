import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
}

// Release signing details live in android/keystore.properties (not committed).
val keystoreProperties = Properties().apply {
    val file = rootProject.file("keystore.properties")
    if (file.exists()) file.inputStream().use { load(it) }
}
val hasReleaseKey = keystoreProperties.getProperty("storeFile") != null

android {
    namespace = "ph.barya.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "ph.barya.app"
        minSdk = 23
        // Kept at 34 so Android 15 doesn't force edge-to-edge drawing under the status bar.
        targetSdk = 34
        versionCode = 2
        versionName = "1.1.0"
    }

    // The app is the web build in ../web, served from inside the APK.
    sourceSets {
        getByName("main") {
            assets.srcDir(rootProject.file("../web"))
        }
    }

    signingConfigs {
        if (hasReleaseKey) {
            create("release") {
                storeFile = rootProject.file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (hasReleaseKey) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
