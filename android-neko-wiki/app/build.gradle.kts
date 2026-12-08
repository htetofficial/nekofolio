plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.nekofolio.wiki"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.nekofolio.wiki"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0-nightly"
    }

    flavorDimensions += "device"
    productFlavors {
        create("phone") {
            dimension = "device"
            applicationId = "com.nekofolio.wiki"
            versionNameSuffix = "-phone"
            buildConfigField("boolean", "IS_TABLET_EDITION", "false")
            resValue("string", "app_name", "NekoWiki")
        }
        create("tablet") {
            dimension = "device"
            applicationId = "com.nekofolio.wiki.tablet"
            versionNameSuffix = "-tablet"
            buildConfigField("boolean", "IS_TABLET_EDITION", "true")
            resValue("string", "app_name", "NekoWiki Tablet")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    androidResources {
        noCompress += listOf("ttf", "json")
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("com.google.android.material:material:1.12.0")
}
