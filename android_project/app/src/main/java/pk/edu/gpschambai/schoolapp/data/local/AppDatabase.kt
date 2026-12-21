package pk.edu.gpschambai.schoolapp.data.local

import android.content.Context
import androidx.room.*
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.launch
import pk.edu.gpschambai.schoolapp.data.model.*

@Dao
interface SchoolDao {
    // Classes
    @Query("SELECT * FROM classes ORDER BY gradeLevel ASC")
    fun getAllClasses(): Flow<List<ClassEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertClass(classEntity: ClassEntity): Long

    @Update
    suspend fun updateClass(classEntity: ClassEntity)

    @Delete
    suspend fun deleteClass(classEntity: ClassEntity)

    // Books & Guides
    @Query("SELECT * FROM books WHERE isGuide = :isGuide ORDER BY id DESC")
    fun getBooks(isGuide: Boolean): Flow<List<BookEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertBook(book: BookEntity): Long

    @Delete
    suspend fun deleteBook(book: BookEntity)

    // Videos
    @Query("SELECT * FROM videos ORDER BY id DESC")
    fun getAllVideos(): Flow<List<VideoEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertVideo(video: VideoEntity): Long

    @Delete
    suspend fun deleteVideo(video: VideoEntity)

    // Students
    @Query("SELECT * FROM students ORDER BY admissionNo ASC")
    fun getAllStudents(): Flow<List<StudentEntity>>

    @Insert(onConflict = OnConflictStrategy.ABORT)
    suspend fun insertStudent(student: StudentEntity): Long

    @Update
    suspend fun updateStudent(student: StudentEntity)

    @Delete
    suspend fun deleteStudent(student: StudentEntity)

    // Attendance
    @Query("SELECT * FROM attendance WHERE date = :date AND classId = :classId")
    fun getAttendanceForDateAndClass(date: String, classId: Long): Flow<List<AttendanceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertAttendance(records: List<AttendanceEntity>)

    // Results
    @Query("SELECT * FROM exam_results WHERE classId = :classId")
    fun getResultsForClass(classId: Long): Flow<List<ResultEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertResult(result: ResultEntity): Long

    // Timetable
    @Query("SELECT * FROM timetable WHERE classId = :classId AND dayOfWeek = :day ORDER BY periodNumber ASC")
    fun getTimetableForDay(classId: Long, day: String): Flow<List<TimetableEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTimetableSlot(slot: TimetableEntity): Long

    // Lesson Plans
    @Query("SELECT * FROM lesson_plans WHERE classId = :classId ORDER BY date DESC")
    fun getLessonPlansForClass(classId: Long): Flow<List<LessonPlanEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertLessonPlan(plan: LessonPlanEntity): Long

    // Staff Directory
    @Query("SELECT * FROM staff ORDER BY id ASC")
    fun getAllStaff(): Flow<List<StaffEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertStaff(staff: StaffEntity): Long

    @Delete
    suspend fun deleteStaff(staff: StaffEntity)

    // Gallery
    @Query("SELECT * FROM gallery ORDER BY date DESC")
    fun getAllGalleryItems(): Flow<List<GalleryEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGalleryItem(item: GalleryEntity): Long

    @Delete
    suspend fun deleteGalleryItem(item: GalleryEntity)

    // Certificates
    @Query("SELECT * FROM certificates ORDER BY issueDate DESC")
    fun getAllCertificates(): Flow<List<CertificateEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertCertificate(cert: CertificateEntity): Long

    // Staff Attendance
    @Query("SELECT * FROM staff_attendance WHERE date = :date")
    fun getStaffAttendanceForDate(date: String): Flow<List<StaffAttendanceEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertStaffAttendance(records: List<StaffAttendanceEntity>)

    // PTC Transactions & Grant Allocations
    @Query("SELECT * FROM ptc_transactions ORDER BY date DESC")
    fun getAllPtcTransactions(): Flow<List<PtcTransactionEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPtcTransaction(tx: PtcTransactionEntity): Long

    @Query("SELECT * FROM grant_allocations ORDER BY allocatedDate DESC")
    fun getAllGrantAllocations(): Flow<List<GrantAllocationEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertGrantAllocation(allocation: GrantAllocationEntity): Long

    // Vault Folders & Files (Persistent Media/Sticker Storage)
    @Query("SELECT * FROM vault_folders ORDER BY createdAt ASC")
    fun getAllVaultFolders(): Flow<List<VaultFolderEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVaultFolder(folder: VaultFolderEntity)

    @Query("DELETE FROM vault_folders WHERE id = :id")
    suspend fun deleteVaultFolderById(id: String)

    @Query("SELECT * FROM vault_files ORDER BY createdAt DESC")
    fun getAllVaultFiles(): Flow<List<VaultFileEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertVaultFile(file: VaultFileEntity)

    @Query("DELETE FROM vault_files WHERE id = :id")
    suspend fun deleteVaultFileById(id: String)
}

@Database(
    entities = [
        ClassEntity::class,
        BookEntity::class,
        VideoEntity::class,
        StudentEntity::class,
        AttendanceEntity::class,
        ResultEntity::class,
        LessonPlanEntity::class,
        TimetableEntity::class,
        StaffEntity::class,
        GalleryEntity::class,
        CertificateEntity::class,
        StaffAttendanceEntity::class,
        PtcTransactionEntity::class,
        GrantAllocationEntity::class,
        VaultFolderEntity::class,
        VaultFileEntity::class
    ],
    version = 4,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun schoolDao(): SchoolDao

    companion object {
        @Volatile
        private var INSTANCE: AppDatabase? = null

        private val MIGRATION_1_2 = object : androidx.room.migration.Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `staff` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `name` TEXT NOT NULL, `designation` TEXT NOT NULL, `bps` TEXT NOT NULL, `cnic` TEXT NOT NULL, `phone` TEXT NOT NULL, `joiningDate` TEXT NOT NULL)"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `gallery` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `title` TEXT NOT NULL, `category` TEXT NOT NULL, `imageUri` TEXT NOT NULL, `date` TEXT NOT NULL)"
                )
            }
        }

        private val MIGRATION_2_3 = object : androidx.room.migration.Migration(2, 3) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `certificates` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `studentId` INTEGER NOT NULL, `admissionNo` TEXT NOT NULL, `studentName` TEXT NOT NULL, `fatherName` TEXT NOT NULL, `certificateType` TEXT NOT NULL, `issueDate` TEXT NOT NULL, `fileNo` TEXT NOT NULL, `classAtIssue` TEXT NOT NULL, `remarks` TEXT)"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `staff_attendance` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `staffId` INTEGER NOT NULL, `date` TEXT NOT NULL, `status` TEXT NOT NULL, `notes` TEXT)"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `ptc_transactions` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `date` TEXT NOT NULL, `fundType` TEXT NOT NULL, `type` TEXT NOT NULL, `title` TEXT NOT NULL, `amount` REAL NOT NULL, `voucherNo` TEXT NOT NULL, `description` TEXT, `approvedBy` TEXT)"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `grant_allocations` (`id` INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, `financialPeriod` TEXT NOT NULL, `allocatedDate` TEXT NOT NULL, `eligibleClassesCount` INTEGER NOT NULL, `activeStudentsCount` INTEGER NOT NULL, `consumableRate` REAL NOT NULL, `prettyRepairRate` REAL NOT NULL, `capitationRate` REAL NOT NULL, `consumableGrantAmount` REAL NOT NULL, `prettyRepairGrantAmount` REAL NOT NULL, `capitationGrantAmount` REAL NOT NULL, `totalAllocatedGrants` REAL NOT NULL, `availableFundBefore` REAL NOT NULL, `remainingBalanceAfter` REAL NOT NULL, `status` TEXT NOT NULL)"
                )
            }
        }

        private val MIGRATION_3_4 = object : androidx.room.migration.Migration(3, 4) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `vault_folders` (`id` TEXT NOT NULL PRIMARY KEY, `name` TEXT NOT NULL, `color` TEXT NOT NULL, `kind` TEXT NOT NULL, `section` TEXT NOT NULL, `parentId` TEXT, `isBuiltIn` INTEGER NOT NULL, `createdAt` TEXT NOT NULL, `updatedAt` TEXT)"
                )
                db.execSQL(
                    "CREATE TABLE IF NOT EXISTS `vault_files` (`id` TEXT NOT NULL PRIMARY KEY, `folderId` TEXT NOT NULL, `name` TEXT NOT NULL, `fileName` TEXT NOT NULL, `mimeType` TEXT NOT NULL, `extension` TEXT NOT NULL, `fileKind` TEXT NOT NULL, `assetRole` TEXT NOT NULL, `sizeBytes` INTEGER NOT NULL, `localPath` TEXT, `checksum` TEXT, `isBuiltIn` INTEGER NOT NULL, `createdAt` TEXT NOT NULL, `updatedAt` TEXT)"
                )
            }
        }

        fun getDatabase(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                val instance = Room.databaseBuilder(
                    context.applicationContext,
                    AppDatabase::class.java,
                    "gps_chambai_db"
                )
                .addMigrations(MIGRATION_1_2, MIGRATION_2_3, MIGRATION_3_4)
                .addCallback(DatabaseCallback())
                .build()
                INSTANCE = instance
                instance
            }
        }

        private class DatabaseCallback : RoomDatabase.Callback() {
            override fun onCreate(db: SupportSQLiteDatabase) {
                super.onCreate(db)
                // Pre-populate initial classes for GPS Chambai
                CoroutineScope(Dispatchers.IO).launch {
                    INSTANCE?.let { database ->
                        val dao = database.schoolDao()
                        dao.insertClass(ClassEntity(name = "Kachi (ECE)", urduName = "کچی", gradeLevel = 0, section = "A"))
                        dao.insertClass(ClassEntity(name = "Nursery", urduName = "نرسری", gradeLevel = 0, section = "A"))
                        dao.insertClass(ClassEntity(name = "Class 1", urduName = "جماعت اول", gradeLevel = 1, section = "A"))
                        dao.insertClass(ClassEntity(name = "Class 2", urduName = "جماعت دوم", gradeLevel = 2, section = "A"))
                        dao.insertClass(ClassEntity(name = "Class 3", urduName = "جماعت سوم", gradeLevel = 3, section = "A"))
                        dao.insertClass(ClassEntity(name = "Class 4", urduName = "جماعت چہارم", gradeLevel = 4, section = "A"))
                        dao.insertClass(ClassEntity(name = "Class 5", urduName = "جماعت پنجم", gradeLevel = 5, section = "A"))
                    }
                }
            }
        }
    }
}
