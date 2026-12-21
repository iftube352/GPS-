# ProGuard / R8 configuration for GPS Chambai School Management System (pk.edu.gpschambai.schoolapp)
-keepattributes JavascriptInterface,Signature,InnerClasses,EnclosingMethod,Annotation

-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}

-keep class pk.edu.gpschambai.schoolapp.MainActivity { *; }
-keep class pk.edu.gpschambai.schoolapp.MainActivity$* { *; }
-keep class pk.edu.gpschambai.schoolapp.GPSChambaiApp { *; }
-keep class pk.edu.gpschambai.schoolapp.data.** { *; }

# Keep Room SQLite generated DAO and Database implementations
-keep class * extends androidx.room.RoomDatabase { *; }
-keep @androidx.room.Entity class * { *; }
-dontwarn androidx.room.paging.**

