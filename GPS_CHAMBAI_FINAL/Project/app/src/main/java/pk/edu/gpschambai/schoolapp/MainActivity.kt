package pk.edu.gpschambai.schoolapp

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.StatFs
import android.print.PrintAttributes
import android.print.PrintManager
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.JsPromptResult
import android.webkit.PermissionRequest
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private var pendingExportBase64: String? = null
    private var pendingExportFileName: String = "export.bin"

    companion object {
        private const val FILE_CHOOSER_RESULT_CODE = 1001
        private const val FONT_PICKER_RESULT_CODE = 1002
        private const val UNIVERSAL_PICKER_RESULT_CODE = 1003
        private const val UNIVERSAL_EXPORT_RESULT_CODE = 1004
        private const val CAMERA_AUDIO_PERMISSION_CODE = 1005
        private const val FOLDER_TREE_RESULT_CODE = 1006
        private const val MAX_FONT_BYTES = Long.MAX_VALUE
        private const val MAX_GENERAL_FILE_BYTES = Long.MAX_VALUE
        private const val PREFS_NAME = "gps_chambai_native_store"
        private const val KEY_SAF_TREE_URI = "saf_downloads_tree_uri"
    }

    private var pendingWebPermissionRequest: PermissionRequest? = null

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == CAMERA_AUDIO_PERMISSION_CODE) {
            val req = pendingWebPermissionRequest
            pendingWebPermissionRequest = null
            if (req != null) {
                val cameraGranted = ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.CAMERA
                ) == PackageManager.PERMISSION_GRANTED
                val audioGranted = ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.RECORD_AUDIO
                ) == PackageManager.PERMISSION_GRANTED
                val grantedList = req.resources.filter { res ->
                    (res == PermissionRequest.RESOURCE_VIDEO_CAPTURE && cameraGranted) ||
                        (res == PermissionRequest.RESOURCE_AUDIO_CAPTURE && audioGranted)
                }.toTypedArray()
                runOnUiThread {
                    if (grantedList.isNotEmpty()) {
                        req.grant(grantedList)
                    } else {
                        req.deny()
                    }
                }
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val app = application as GPSChambaiApp
        // Initialize Room SQLite database on launch to guarantee offline schema readiness
        val database = app.database

        webView = WebView(this)
        setContentView(webView)

        val assetLoader = WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .addPathHandler("/res/", WebViewAssetLoader.ResourcesPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            mediaPlaybackRequiresUserGesture = false
            loadsImagesAutomatically = true
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            cacheMode = WebSettings.LOAD_DEFAULT
            setSupportZoom(false)
        }

        webView.addJavascriptInterface(AndroidBridge(this, webView, database), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url ?: return false
                val host = url.host ?: ""
                if (url.scheme == "file" || host == "appassets.androidplatform.net") {
                    return false
                }
                return try {
                    val intent = Intent(Intent.ACTION_VIEW, url).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    startActivity(intent)
                    true
                } catch (_: Exception) {
                    true
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                this@MainActivity.filePathCallback?.onReceiveValue(null)
                this@MainActivity.filePathCallback = filePathCallback
                return try {
                    val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                        addCategory(Intent.CATEGORY_OPENABLE)
                        type = "*/*"
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                        if (fileChooserParams?.mode == FileChooserParams.MODE_OPEN_MULTIPLE) {
                            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                        }
                        val accepts = fileChooserParams?.acceptTypes
                            ?.flatMap { it.split(",") }
                            ?.map { it.trim() }
                            ?.filter { it.isNotEmpty() }
                            ?: emptyList()
                        val onlyImages = accepts.isNotEmpty() && accepts.all { it.startsWith("image/") }
                        val onlyVideo = accepts.isNotEmpty() && accepts.all { it.startsWith("video/") }
                        val onlyAudio = accepts.isNotEmpty() && accepts.all { it.startsWith("audio/") }
                        if (onlyImages) {
                            type = "image/*"
                        } else if (onlyVideo) {
                            type = "video/*"
                        } else if (onlyAudio) {
                            type = "audio/*"
                        } else {
                            type = "*/*"
                        }
                    }
                    startActivityForResult(intent, FILE_CHOOSER_RESULT_CODE)
                    true
                } catch (_: Exception) {
                    this@MainActivity.filePathCallback = null
                    false
                }
            }
            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val needed = mutableListOf<String>()
                if (request.resources.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.CAMERA) !=
                    PackageManager.PERMISSION_GRANTED
                ) {
                    needed.add(Manifest.permission.CAMERA)
                }
                if (request.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE) &&
                    ContextCompat.checkSelfPermission(this@MainActivity, Manifest.permission.RECORD_AUDIO) !=
                    PackageManager.PERMISSION_GRANTED
                ) {
                    needed.add(Manifest.permission.RECORD_AUDIO)
                }
                if (needed.isEmpty()) {
                    runOnUiThread { request.grant(request.resources) }
                } else {
                    pendingWebPermissionRequest?.deny()
                    pendingWebPermissionRequest = request
                    ActivityCompat.requestPermissions(
                        this@MainActivity,
                        needed.toTypedArray(),
                        CAMERA_AUDIO_PERMISSION_CODE
                    )
                }
            }

            override fun onJsPrompt(
                view: WebView?,
                url: String?,
                message: String?,
                defaultValue: String?,
                result: JsPromptResult?
            ): Boolean {
                if (message == "__GPS_EXIT_APP__") {
                    result?.confirm("EXIT")
                    finish()
                    return true
                }
                return super.onJsPrompt(view, url, message, defaultValue, result)
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "window.__gpsHandleAndroidBack && window.__gpsHandleAndroidBack()",
                    null
                )
            }
        })

        if (savedInstanceState == null) {
            webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    fun launchFontDocumentPicker() {
        runOnUiThread {
            try {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    putExtra(
                        Intent.EXTRA_MIME_TYPES,
                        arrayOf(
                            "font/ttf",
                            "font/otf",
                            "font/woff",
                            "font/woff2",
                            "application/x-font-ttf",
                            "application/x-font-otf",
                            "application/font-woff",
                            "application/font-woff2",
                            "application/octet-stream"
                        )
                    )
                }
                startActivityForResult(intent, FONT_PICKER_RESULT_CODE)
            } catch (_: Exception) {
                deliverFontPickerResult(
                    JSONObject().apply {
                        put("status", "error")
                        put("errorCode", "PICKER_UNAVAILABLE")
                        put("errorMessage", "Unable to open Android document picker.")
                    }
                )
            }
        }
    }

    private fun deliverFontPickerResult(payload: JSONObject) {
        val json = payload.toString()
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__gpsFontPickerCallback && window.__gpsFontPickerCallback($json);",
                null
            )
        }
    }

    private fun isValidFontMagicBytes(bytes: ByteArray, ext: String): Boolean {
        if (bytes.size < 12) return false
        val tag = String(bytes, 0, 4, Charsets.ISO_8859_1)
        val isTtf0001 =
            bytes[0].toInt() == 0x00 &&
                bytes[1].toInt() == 0x01 &&
                bytes[2].toInt() == 0x00 &&
                bytes[3].toInt() == 0x00
        return when (ext) {
            "ttf" -> isTtf0001 || tag == "true" || tag == "typ1" || tag == "ttcf"
            "otf" -> tag == "OTTO" || isTtf0001
            "woff" -> tag == "wOFF"
            "woff2" -> tag == "wOF2"
            else -> false
        }
    }

    private fun handleSelectedFontUri(resultCode: Int, uri: Uri?) {
        if (resultCode != Activity.RESULT_OK || uri == null) {
            deliverFontPickerResult(JSONObject().apply { put("status", "cancelled") })
            return
        }
        Thread {
            try {
                var originalName = "custom_font.ttf"
                var reportedSize = -1L
                contentResolver.query(
                    uri,
                    arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE),
                    null,
                    null,
                    null
                )?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                        val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                        if (nameIdx >= 0) {
                            val queried = cursor.getString(nameIdx)
                            if (!queried.isNullOrBlank()) originalName = queried
                        }
                        if (sizeIdx >= 0 && !cursor.isNull(sizeIdx)) {
                            reportedSize = cursor.getLong(sizeIdx)
                        }
                    }
                }

                val ext = originalName.substringAfterLast('.', "").lowercase()
                if (ext !in setOf("ttf", "otf", "woff", "woff2")) {
                    deliverFontPickerResult(
                        JSONObject().apply {
                            put("status", "error")
                            put("errorCode", "INVALID_EXTENSION")
                            put("errorMessage", "Unsupported file extension .$ext. Allowed: .ttf, .otf, .woff, .woff2.")
                        }
                    )
                    return@Thread
                }

                if (reportedSize > MAX_FONT_BYTES) {
                    deliverFontPickerResult(
                        JSONObject().apply {
                            put("status", "error")
                            put("errorCode", "TOO_LARGE")
                            put("errorMessage", "Font file exceeds 25 MB limit.")
                        }
                    )
                    return@Thread
                }

                val rawBytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                if (rawBytes == null || rawBytes.isEmpty()) {
                    deliverFontPickerResult(
                        JSONObject().apply {
                            put("status", "error")
                            put("errorCode", "EMPTY_FILE")
                            put("errorMessage", "The selected font file is empty or unreadable.")
                        }
                    )
                    return@Thread
                }

                if (rawBytes.size.toLong() > MAX_FONT_BYTES) {
                    deliverFontPickerResult(
                        JSONObject().apply {
                            put("status", "error")
                            put("errorCode", "TOO_LARGE")
                            put("errorMessage", "Font file exceeds 25 MB limit.")
                        }
                    )
                    return@Thread
                }

                if (!isValidFontMagicBytes(rawBytes, ext)) {
                    deliverFontPickerResult(
                        JSONObject().apply {
                            put("status", "error")
                            put("errorCode", "INVALID_HEADER")
                            put("errorMessage", "\"$originalName\" is not a valid .$ext font file.")
                        }
                    )
                    return@Thread
                }

                // Write strictly into application-private storage (never touches Android system fonts)
                val fontsDir = File(filesDir, "GPS_Chambai/Fonts")
                if (!fontsDir.exists()) fontsDir.mkdirs()
                val safeFileName = "font_${System.currentTimeMillis()}.$ext"
                val destFile = File(fontsDir, safeFileName)
                destFile.writeBytes(rawBytes)

                // Verify native Android Typeface readability for .ttf / .otf
                if (ext == "ttf" || ext == "otf") {
                    try {
                        val tf = Typeface.createFromFile(destFile)
                        if (tf == null) {
                            destFile.delete()
                            throw IllegalArgumentException("Unreadable typeface")
                        }
                    } catch (_: Exception) {
                        destFile.delete()
                        deliverFontPickerResult(
                            JSONObject().apply {
                                put("status", "error")
                                put("errorCode", "UNREADABLE_FONT")
                                put("errorMessage", "\"$originalName\" could not be decoded as a readable font.")
                            }
                        )
                        return@Thread
                    }
                }

                val base64 = Base64.encodeToString(rawBytes, Base64.NO_WRAP)
                deliverFontPickerResult(
                    JSONObject().apply {
                        put("status", "ok")
                        put("originalFileName", originalName)
                        put("fileName", safeFileName)
                        put("extension", ext)
                        put("sizeBytes", rawBytes.size)
                        put("base64", base64)
                    }
                )
            } catch (_: Exception) {
                deliverFontPickerResult(
                    JSONObject().apply {
                        put("status", "error")
                        put("errorCode", "READ_ERROR")
                        put("errorMessage", "Failed to read the selected font file.")
                    }
                )
            }
        }.start()
    }

    fun launchUniversalDocumentPicker(mimeTypesJson: String, allowMultiple: Boolean) {
        runOnUiThread {
            try {
                val mimes = mutableListOf<String>()
                try {
                    val arr = JSONArray(mimeTypesJson)
                    for (i in 0 until arr.length()) {
                        val m = arr.optString(i).trim()
                        if (m.isNotEmpty()) mimes.add(m)
                    }
                } catch (_: Exception) {}

                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "*/*"
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    addFlags(Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                    putExtra(Intent.EXTRA_ALLOW_MULTIPLE, allowMultiple)
                    if (mimes.isNotEmpty()) {
                        putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
                    }
                }
                startActivityForResult(intent, UNIVERSAL_PICKER_RESULT_CODE)
            } catch (_: Exception) {
                deliverUniversalPickerResult(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", "Unable to open Android Storage Access Framework picker.")
                })
            }
        }
    }

    fun launchUniversalExportDocument(fileName: String, mimeType: String, base64Data: String) {
        runOnUiThread {
            try {
                pendingExportBase64 = base64Data
                pendingExportFileName = fileName.ifBlank { "export.bin" }
                val intent = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mimeType.ifBlank { "application/octet-stream" }
                    putExtra(Intent.EXTRA_TITLE, pendingExportFileName)
                }
                startActivityForResult(intent, UNIVERSAL_EXPORT_RESULT_CODE)
            } catch (_: Exception) {
                pendingExportBase64 = null
                deliverUniversalExportResult(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", "Unable to open Android Save Destination picker.")
                })
            }
        }
    }

    private fun deliverUniversalPickerResult(payload: JSONObject) {
        val json = payload.toString()
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__gpsUniversalPickerCallback && window.__gpsUniversalPickerCallback($json);",
                null
            )
        }
    }

    private fun deliverUniversalExportResult(payload: JSONObject) {
        val json = payload.toString()
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__gpsUniversalExportCallback && window.__gpsUniversalExportCallback($json);",
                null
            )
        }
    }

    private fun handleUniversalPickedUris(resultCode: Int, data: Intent?) {
        if (resultCode != Activity.RESULT_OK || data == null) {
            deliverUniversalPickerResult(JSONObject().apply { put("status", "cancelled") })
            return
        }
        Thread {
            try {
                val uris = mutableListOf<Uri>()
                val clip = data.clipData
                if (clip != null) {
                    for (i in 0 until clip.itemCount) {
                        clip.getItemAt(i)?.uri?.let { uris.add(it) }
                    }
                } else {
                    data.data?.let { uris.add(it) }
                }

                val filesJson = JSONArray()
                for (uri in uris) {
                    try {
                        contentResolver.takePersistableUriPermission(
                            uri,
                            Intent.FLAG_GRANT_READ_URI_PERMISSION
                        )
                    } catch (_: Exception) {}

                    var name = "imported_file"
                    contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                        if (c.moveToFirst()) {
                            val idx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                            if (idx >= 0) c.getString(idx)?.let { if (it.isNotBlank()) name = it }
                        }
                    }
                    val vaultDir = File(filesDir, "GPS_Chambai/Vault")
                    if (!vaultDir.exists()) vaultDir.mkdirs()
                    val safeName = name.replace(Regex("[^a-zA-Z0-9._-]"), "_")
                    val destFile = File(vaultDir, "saf_${System.currentTimeMillis()}_$safeName")
                    var copiedBytes = 0L
                    contentResolver.openInputStream(uri)?.use { input ->
                        destFile.outputStream().use { output ->
                            val buf = ByteArray(64 * 1024)
                            while (true) {
                                val read = input.read(buf)
                                if (read <= 0) break
                                output.write(buf, 0, read)
                                copiedBytes += read
                            }
                            output.flush()
                        }
                    } ?: continue

                    val mime = contentResolver.getType(uri) ?: "application/octet-stream"
                    val base64 = if (copiedBytes <= 12L * 1024L * 1024L) {
                        Base64.encodeToString(destFile.readBytes(), Base64.NO_WRAP)
                    } else {
                        ""
                    }
                    filesJson.put(JSONObject().apply {
                        put("name", name)
                        put("mimeType", mime)
                        put("sizeBytes", copiedBytes)
                        put("localPath", destFile.absolutePath)
                        put("base64", base64)
                    })
                }

                deliverUniversalPickerResult(JSONObject().apply {
                    put("status", "ok")
                    put("files", filesJson)
                })
            } catch (ex: Exception) {
                deliverUniversalPickerResult(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", ex.message ?: "Failed to read selected file from phone storage.")
                })
            }
        }.start()
    }

    private fun handleUniversalExportUri(resultCode: Int, uri: Uri?) {
        val rawB64 = pendingExportBase64
        val fName = pendingExportFileName
        pendingExportBase64 = null
        if (resultCode != Activity.RESULT_OK || uri == null || rawB64 == null) {
            deliverUniversalExportResult(JSONObject().apply { put("status", "cancelled") })
            return
        }
        Thread {
            try {
                val bytes = Base64.decode(rawB64, Base64.DEFAULT)
                contentResolver.openOutputStream(uri, "wt")?.use { out ->
                    out.write(bytes)
                    out.flush()
                }
                // Verify exported file exists and is readable with matching byte count
                val readBackSize = contentResolver.openInputStream(uri)?.use { it.readBytes().size } ?: -1
                val verified = readBackSize == bytes.size
                deliverUniversalExportResult(JSONObject().apply {
                    put("status", if (verified) "ok" else "error")
                    put("fileName", fName)
                    put("destinationPath", uri.toString())
                    put("bytesWritten", bytes.size)
                    put("verified", verified)
                    if (!verified) put("errorMessage", "Exported file size verification failed.")
                })
            } catch (ex: Exception) {
                deliverUniversalExportResult(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", ex.message ?: "Failed to write exported file to phone storage.")
                })
            }
        }.start()
    }

    @Deprecated("Handled via Activity Result for native WebView file chooser compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == FILE_CHOOSER_RESULT_CODE) {
            val callback = filePathCallback ?: return
            val results: Array<Uri>? = if (resultCode == Activity.RESULT_OK && data != null) {
                val clip = data.clipData
                if (clip != null && clip.itemCount > 0) {
                    Array(clip.itemCount) { i -> clip.getItemAt(i).uri }
                } else {
                    WebChromeClient.FileChooserParams.parseResult(resultCode, data)
                        ?: data.data?.let { arrayOf(it) }
                }
            } else {
                null
            }
            callback.onReceiveValue(results)
            filePathCallback = null
        } else if (requestCode == FONT_PICKER_RESULT_CODE) {
            handleSelectedFontUri(resultCode, data?.data)
        } else if (requestCode == UNIVERSAL_PICKER_RESULT_CODE) {
            handleUniversalPickedUris(resultCode, data)
        } else if (requestCode == UNIVERSAL_EXPORT_RESULT_CODE) {
            handleUniversalExportUri(resultCode, data?.data)
        } else if (requestCode == FOLDER_TREE_RESULT_CODE) {
            handleFolderTreeAuthorizationResult(resultCode, data)
        }
    }

    fun launchFolderTreeAuthorization() {
        runOnUiThread {
            try {
                val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
                    addFlags(
                        Intent.FLAG_GRANT_READ_URI_PERMISSION or
                            Intent.FLAG_GRANT_WRITE_URI_PERMISSION or
                            Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                            Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
                    )
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        val downloadsUri = Uri.parse(
                            "content://com.android.externalstorage.documents/document/primary%3ADownload"
                        )
                        putExtra(DocumentsContract.EXTRA_INITIAL_URI, downloadsUri)
                    }
                }
                startActivityForResult(intent, FOLDER_TREE_RESULT_CODE)
            } catch (ex: Exception) {
                deliverFolderTreeCallback(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", ex.message ?: "Unable to launch Android folder authorization.")
                })
            }
        }
    }

    private fun deliverFolderTreeCallback(payload: JSONObject) {
        val json = payload.toString()
        runOnUiThread {
            webView.evaluateJavascript(
                "window.__gpsFolderTreeCallback && window.__gpsFolderTreeCallback($json);",
                null
            )
        }
    }

    private fun handleFolderTreeAuthorizationResult(resultCode: Int, data: Intent?) {
        val treeUri = data?.data
        if (resultCode != Activity.RESULT_OK || treeUri == null) {
            deliverFolderTreeCallback(JSONObject().apply {
                put("status", "cancelled")
            })
            return
        }
        Thread {
            try {
                val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                try {
                    contentResolver.takePersistableUriPermission(treeUri, flags)
                } catch (_: Exception) {}

                getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_SAF_TREE_URI, treeUri.toString())
                    .apply()

                deliverFolderTreeCallback(JSONObject().apply {
                    put("status", "ok")
                    put("treeUri", treeUri.toString())
                    put("displayPath", "Downloads/GPS Chambai Kohat/")
                })
            } catch (ex: Exception) {
                deliverFolderTreeCallback(JSONObject().apply {
                    put("status", "error")
                    put("errorMessage", ex.message ?: "Failed to persist Android folder permission.")
                })
            }
        }.start()
    }

    private fun getPersistedSafTreeUri(): Uri? {
        val raw = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_SAF_TREE_URI, null) ?: return null
        val uri = Uri.parse(raw)
        val hasPerm = contentResolver.persistedUriPermissions.any {
            it.uri == uri && it.isReadPermission && it.isWritePermission
        }
        return if (hasPerm) uri else null
    }

    private fun findOrCreateSafFolder(treeUri: Uri, relativePath: String, createMissing: Boolean): Uri? {
        var currentDocUri = DocumentsContract.buildDocumentUriUsingTree(
            treeUri,
            DocumentsContract.getTreeDocumentId(treeUri)
        )
        val treeDocId = DocumentsContract.getTreeDocumentId(treeUri).lowercase()
        val cleanSegments = relativePath
            .trim()
            .replace('\\', '/')
            .trim('/')
            .split('/')
            .filter { it.isNotBlank() }

        val effectiveSegments = if (
            cleanSegments.isNotEmpty() &&
            cleanSegments[0].equals("GPS Chambai Kohat", ignoreCase = true) &&
            treeDocId.endsWith("gps chambai kohat")
        ) {
            cleanSegments.drop(1)
        } else {
            cleanSegments
        }

        for (seg in effectiveSegments) {
            val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                treeUri,
                DocumentsContract.getDocumentId(currentDocUri)
            )
            var foundDocId: String? = null
            contentResolver.query(
                childrenUri,
                arrayOf(
                    DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                    DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                    DocumentsContract.Document.COLUMN_MIME_TYPE
                ),
                null,
                null,
                null
            )?.use { c ->
                val idIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                val nameIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                val mimeIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                while (c.moveToNext()) {
                    val name = if (nameIdx >= 0) c.getString(nameIdx) else null
                    val mime = if (mimeIdx >= 0) c.getString(mimeIdx) else null
                    if (
                        name != null &&
                        name.equals(seg, ignoreCase = true) &&
                        mime == DocumentsContract.Document.MIME_TYPE_DIR
                    ) {
                        foundDocId = if (idIdx >= 0) c.getString(idIdx) else null
                        break
                    }
                }
            }
            if (foundDocId != null) {
                currentDocUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, foundDocId)
            } else if (createMissing) {
                val created = DocumentsContract.createDocument(
                    contentResolver,
                    currentDocUri,
                    DocumentsContract.Document.MIME_TYPE_DIR,
                    seg
                ) ?: return null
                currentDocUri = created
            } else {
                return null
            }
        }
        return currentDocUri
    }

    private fun findSafFileInFolder(treeUri: Uri, folderDocUri: Uri, fileName: String): Uri? {
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
            treeUri,
            DocumentsContract.getDocumentId(folderDocUri)
        )
        contentResolver.query(
            childrenUri,
            arrayOf(
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE
            ),
            null,
            null,
            null
        )?.use { c ->
            val idIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
            val nameIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
            val mimeIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
            while (c.moveToNext()) {
                val name = if (nameIdx >= 0) c.getString(nameIdx) else null
                val mime = if (mimeIdx >= 0) c.getString(mimeIdx) else null
                if (
                    name != null &&
                    name.equals(fileName, ignoreCase = true) &&
                    mime != DocumentsContract.Document.MIME_TYPE_DIR
                ) {
                    val docId = if (idIdx >= 0) c.getString(idIdx) else null
                    if (docId != null) {
                        return DocumentsContract.buildDocumentUriUsingTree(treeUri, docId)
                    }
                }
            }
        }
        return null
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    class AndroidBridge(
        private val activity: MainActivity,
        private val webView: WebView,
        private val database: pk.edu.gpschambai.schoolapp.data.local.AppDatabase
    ) {
        private val context: Context = activity
        private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

        @JavascriptInterface
        fun saveBackupJson(key: String, jsonPayload: String): Boolean {
            return try {
                prefs.edit().putString(key, jsonPayload).apply()
                val backupDir = File(context.filesDir, "GPS_Chambai/Backups")
                if (!backupDir.exists()) backupDir.mkdirs()
                File(backupDir, "${key}.json").writeText(jsonPayload, Charsets.UTF_8)
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun loadBackupJson(key: String): String {
            return prefs.getString(key, "") ?: ""
        }

        @JavascriptInterface
        fun initFolders(foldersJson: String): Boolean {
            return try {
                val arr = JSONArray(foldersJson)
                for (i in 0 until arr.length()) {
                    val relPath = arr.optString(i).trim()
                    if (relPath.isNotEmpty()) {
                        val dir = File(context.filesDir, relPath)
                        if (!dir.exists()) dir.mkdirs()
                    }
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun printCurrentDocument(jobName: String) {
            webView.post {
                val printManager = context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
                val adapter = webView.createPrintDocumentAdapter(jobName.ifBlank { "GPS_Chambai_Document" })
                printManager?.print(
                    jobName.ifBlank { "GPS_Chambai_Document" },
                    adapter,
                    PrintAttributes.Builder()
                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                        .build()
                )
            }
        }

        @JavascriptInterface
        fun openExternalUrl(url: String): String {
            val trimmed = url.trim()
            if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
                return "ERROR"
            }
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            val network = cm?.activeNetwork
            val caps = if (network != null) cm.getNetworkCapabilities(network) else null
            val hasInternet = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
            if (!hasInternet) {
                return "NO_INTERNET"
            }
            return try {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(trimmed)).apply {
                    addCategory(Intent.CATEGORY_BROWSABLE)
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                if (intent.resolveActivity(context.packageManager) == null) {
                    return "NO_BROWSER"
                }
                context.startActivity(intent)
                "OK"
            } catch (_: ActivityNotFoundException) {
                "NO_BROWSER"
            } catch (_: Exception) {
                "ERROR"
            }
        }

        @JavascriptInterface
        fun pickFontFile() {
            activity.launchFontDocumentPicker()
        }

        @JavascriptInterface
        fun deletePrivateFont(fileName: String): Boolean {
            return try {
                val baseName = File(fileName).name
                if (baseName.isBlank() || baseName != fileName || baseName.contains("..")) {
                    return false
                }
                val fontsDir = File(context.filesDir, "GPS_Chambai/Fonts").canonicalFile
                val target = File(fontsDir, baseName).canonicalFile
                if (!target.path.startsWith(fontsDir.path + File.separator)) {
                    return false
                }
                if (target.exists()) target.delete() else true
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun openUniversalFilePicker(mimeTypesJson: String, allowMultiple: Boolean) {
            activity.launchUniversalDocumentPicker(mimeTypesJson, allowMultiple)
        }

        @JavascriptInterface
        fun exportFileToPhoneStorage(fileName: String, mimeType: String, base64Data: String) {
            activity.launchUniversalExportDocument(fileName, mimeType, base64Data)
        }

        @JavascriptInterface
        fun requestFolderTreePermission() {
            activity.launchFolderTreeAuthorization()
        }

        @JavascriptInterface
        fun hasSafFolderTreePermission(): Boolean {
            return activity.getPersistedSafTreeUri() != null
        }

        @JavascriptInterface
        fun ensureDownloadsHierarchy(foldersJson: String): String {
            return try {
                val arr = JSONArray(foldersJson)
                var createdCount = 0
                val treeUri = activity.getPersistedSafTreeUri()
                for (i in 0 until arr.length()) {
                    val relPath = arr.optString(i).trim()
                    if (relPath.isNotEmpty()) {
                        val internalDir = File(context.filesDir, relPath)
                        if (!internalDir.exists() && internalDir.mkdirs()) createdCount++
                        if (treeUri != null) {
                            val safDir = activity.findOrCreateSafFolder(treeUri, relPath, true)
                            if (safDir != null) createdCount++
                        }
                    }
                }
                JSONObject().apply {
                    put("ok", true)
                    put("mode", if (treeUri != null) "android_saf" else "app_sandbox_downloads")
                    put("createdCount", createdCount)
                    put("displayPath", "Downloads/GPS Chambai Kohat/")
                }.toString()
            } catch (ex: Exception) {
                JSONObject().apply {
                    put("ok", false)
                    put("error", ex.message ?: "Failed to create hierarchy")
                }.toString()
            }
        }

        @JavascriptInterface
        fun checkDownloadsFileExists(relativeFolderPath: String, fileName: String): Boolean {
            return try {
                val cleanFolder = relativeFolderPath.trim().replace('\\', '/').trim('/')
                val safeFile = File(fileName).name
                val treeUri = activity.getPersistedSafTreeUri()
                if (treeUri != null) {
                    val folderDoc = activity.findOrCreateSafFolder(treeUri, cleanFolder, false)
                    if (folderDoc != null && activity.findSafFileInFolder(treeUri, folderDoc, safeFile) != null) {
                        return true
                    }
                }
                val internalTarget = File(File(context.filesDir, cleanFolder), safeFile)
                internalTarget.exists()
            } catch (_: Exception) {
                false
            }
        }

        @JavascriptInterface
        fun saveFileToDownloadsSubfolder(
            relativeFolderPath: String,
            fileName: String,
            mimeType: String,
            base64Data: String,
            overwrite: Boolean
        ): String {
            return try {
                val bytes = Base64.decode(base64Data, Base64.DEFAULT)
                val cleanFolder = relativeFolderPath
                    .trim()
                    .replace('\\', '/')
                    .trim('/')
                    .ifBlank { "GPS Chambai Kohat" }
                val safeFile = File(fileName).name.ifBlank { "export_${System.currentTimeMillis()}.bin" }
                val resolvedMime = mimeType.ifBlank { "application/octet-stream" }

                // 1. Authorized SAF Tree inside Downloads/GPS Chambai Kohat/
                val treeUri = activity.getPersistedSafTreeUri()
                if (treeUri != null) {
                    val folderDoc = activity.findOrCreateSafFolder(treeUri, cleanFolder, true)
                    if (folderDoc != null) {
                        var fileUri = activity.findSafFileInFolder(treeUri, folderDoc, safeFile)
                        if (fileUri != null && overwrite) {
                            try {
                                DocumentsContract.deleteDocument(context.contentResolver, fileUri)
                            } catch (_: Exception) {}
                            fileUri = null
                        }
                        val destUri = fileUri ?: DocumentsContract.createDocument(
                            context.contentResolver,
                            folderDoc,
                            resolvedMime,
                            safeFile
                        )
                        if (destUri != null) {
                            context.contentResolver.openOutputStream(destUri, "wt")?.use { out ->
                                out.write(bytes)
                                out.flush()
                            }
                            return JSONObject().apply {
                                put("ok", true)
                                put("mode", "android_saf")
                                put("fileName", safeFile)
                                put("folderPath", "Downloads/$cleanFolder/")
                                put("uri", destUri.toString())
                                put("bytesWritten", bytes.size)
                            }.toString()
                        }
                    }
                }

                // 2. Android MediaStore.Downloads (API 29+) direct save without root picker
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val subAfterRoot = cleanFolder.removePrefix("GPS Chambai Kohat").trim('/')
                    val relDownloadPath = if (subAfterRoot.isNotEmpty()) {
                        "${Environment.DIRECTORY_DOWNLOADS}/GPS Chambai Kohat/$subAfterRoot"
                    } else {
                        "${Environment.DIRECTORY_DOWNLOADS}/GPS Chambai Kohat"
                    }
                    val values = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, safeFile)
                        put(MediaStore.Downloads.MIME_TYPE, resolvedMime)
                        put(MediaStore.Downloads.RELATIVE_PATH, relDownloadPath)
                        put(MediaStore.Downloads.IS_PENDING, 1)
                    }
                    val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    val itemUri = context.contentResolver.insert(collection, values)
                    if (itemUri != null) {
                        context.contentResolver.openOutputStream(itemUri)?.use { out ->
                            out.write(bytes)
                            out.flush()
                        }
                        values.clear()
                        values.put(MediaStore.Downloads.IS_PENDING, 0)
                        context.contentResolver.update(itemUri, values, null, null)
                        return JSONObject().apply {
                            put("ok", true)
                            put("mode", "mediastore_downloads")
                            put("fileName", safeFile)
                            put("folderPath", "$relDownloadPath/")
                            put("uri", itemUri.toString())
                            put("bytesWritten", bytes.size)
                        }.toString()
                    }
                }

                // 3. Fallback mirror inside app-private directory
                val dir = File(context.filesDir, cleanFolder)
                if (!dir.exists()) dir.mkdirs()
                val outFile = File(dir, safeFile)
                outFile.writeBytes(bytes)
                JSONObject().apply {
                    put("ok", true)
                    put("mode", "app_files")
                    put("fileName", safeFile)
                    put("folderPath", cleanFolder)
                    put("bytesWritten", bytes.size)
                }.toString()
            } catch (ex: Exception) {
                JSONObject().apply {
                    put("ok", false)
                    put("error", ex.message ?: "Failed to save file to Downloads")
                }.toString()
            }
        }

        @JavascriptInterface
        fun listDownloadsSubfolderFiles(relativeFolderPath: String): String {
            return try {
                val arr = JSONArray()
                val cleanFolder = relativeFolderPath.trim().replace('\\', '/').trim('/')
                val treeUri = activity.getPersistedSafTreeUri()
                if (treeUri != null) {
                    val folderDoc = activity.findOrCreateSafFolder(treeUri, cleanFolder, false)
                    if (folderDoc != null) {
                        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(
                            treeUri,
                            DocumentsContract.getDocumentId(folderDoc)
                        )
                        contentResolver.query(
                            childrenUri,
                            arrayOf(
                                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                                DocumentsContract.Document.COLUMN_MIME_TYPE,
                                DocumentsContract.Document.COLUMN_SIZE,
                                DocumentsContract.Document.COLUMN_LAST_MODIFIED
                            ),
                            null,
                            null,
                            null
                        )?.use { c ->
                            val nameIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                            val mimeIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                            val sizeIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_SIZE)
                            val modIdx = c.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
                            while (c.moveToNext()) {
                                val mime = if (mimeIdx >= 0) c.getString(mimeIdx) else ""
                                if (mime == DocumentsContract.Document.MIME_TYPE_DIR) continue
                                arr.put(JSONObject().apply {
                                    put("fileName", if (nameIdx >= 0) c.getString(nameIdx) ?: "" else "")
                                    put("mimeType", mime)
                                    put("sizeBytes", if (sizeIdx >= 0 && !c.isNull(sizeIdx)) c.getLong(sizeIdx) else 0L)
                                    put("lastModified", if (modIdx >= 0 && !c.isNull(modIdx)) c.getLong(modIdx) else 0L)
                                })
                            }
                        }
                    }
                }
                arr.toString()
            } catch (_: Exception) {
                "[]"
            }
        }

        @JavascriptInterface
        fun getAvailableStorageBytes(): Long {
            return try {
                val stat = StatFs(context.filesDir.absolutePath)
                stat.availableBytes
            } catch (_: Exception) {
                -1L
            }
        }

        @JavascriptInterface
        fun getAppVersion(): String = "1.5.5 (Build 65)"
    }
}

