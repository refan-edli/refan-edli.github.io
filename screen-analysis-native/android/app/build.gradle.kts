plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.refan.chess.screenanalysis"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.refan.chess.screenanalysis"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0-dev"
    }
}
