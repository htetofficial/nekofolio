package com.nekofolio.keyboard.ime

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import com.nekofolio.keyboard.engine.NekoKeyboardExtras
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.KeyboardTheme
import com.nekofolio.keyboard.model.NekoThemes
import java.io.File
import java.io.InputStream

/**
 * Built-In On-Device OCR Text Scanner (ML Kit Text Recognition + Full-Res Camera + Clipboard Image)
 * Automatically extracts text from Gallery photos, Screenshots, Camera shots, and Clipboard images
 * and commits the scanned text back into the active editor cursor!
 */
class NekoOcrScanActivity : Activity() {

    private lateinit var previewImg: ImageView
    private lateinit var resultEdit: EditText
    private lateinit var statusTv: TextView
    private lateinit var prefs: KeyboardPrefs
    private var selectedImageUri: Uri? = null
    private var cameraOutputUri: Uri? = null
    private var myanmarTypeface: Typeface = Typeface.DEFAULT

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = KeyboardPrefs(this)
        val t = NekoThemes.byId(prefs.themeId)
        myanmarTypeface = try {
            Typeface.createFromAsset(assets, "fonts/Pyidaungsu-Regular.ttf")
        } catch (_: Exception) {
            Typeface.DEFAULT
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(t.bgTop)
            setPadding(dp(16), dp(22), dp(16), dp(18))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }

        val titleTv = TextView(this).apply {
            text = "📷 Neko Scan Text (On-Device OCR)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f)
            setTextColor(t.keyText)
            typeface = myanmarTypeface
            paint.isFakeBoldText = true
        }
        root.addView(titleTv)

        statusTv = TextView(this).apply {
            text = "Gallery ပုံ၊ ဖုန်း Camera သို့ Clipboard Screenshot ကိုရွေးပါ — စာသားကို အလိုအလျောက် ဖတ်ထုတ်ပေးပါမည်။"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.2f)
            setTextColor(t.hintText)
            typeface = myanmarTypeface
            setPadding(0, dp(4), 0, dp(10))
        }
        root.addView(statusTv)

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8) }
        }

        fun pillBtn(label: String, bg: Int, fg: Int, weight: Float = 1f, onClick: () -> Unit): TextView =
            TextView(this).apply {
                text = label
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
                setTextColor(fg)
                typeface = myanmarTypeface
                paint.isFakeBoldText = true
                gravity = Gravity.CENTER
                setPadding(dp(10), dp(10), dp(10), dp(10))
                background = GradientDrawable().apply {
                    setColor(bg)
                    cornerRadius = dp(12).toFloat()
                    setStroke(dp(1), t.keyBorder)
                }
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, weight).apply {
                    marginEnd = dp(6)
                }
                setOnClickListener { onClick() }
            }

        btnRow.addView(pillBtn("🖼️ Pick Image", t.accentBg, t.accentText) {
            try {
                val pick = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "image/*"
                }
                @Suppress("DEPRECATION")
                startActivityForResult(pick, REQ_PICK_IMAGE)
            } catch (_: Exception) {
                try {
                    val fallbackPick = Intent(Intent.ACTION_GET_CONTENT).apply { type = "image/*" }
                    @Suppress("DEPRECATION")
                    startActivityForResult(Intent.createChooser(fallbackPick, "Select Image to Scan"), REQ_PICK_IMAGE)
                } catch (_: Exception) {
                    Toast.makeText(this, "No image picker found", Toast.LENGTH_SHORT).show()
                }
            }
        })

        btnRow.addView(pillBtn("📸 Camera", t.specialKeyBg, t.specialKeyText) {
            launchFullResCamera()
        })

        btnRow.addView(pillBtn("📋 Clipboard", t.keyBg, t.keyText) {
            scanImageFromClipboard()
        })
        root.addView(btnRow)

        val row2 = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(8) }
        }
        row2.addView(pillBtn("🔎 Re-Scan Image", t.keyBg, t.keyText) {
            val u = selectedImageUri
            if (u != null) {
                runMlKitOcrFromUri(u)
            } else {
                Toast.makeText(this, "Pick or capture an image first", Toast.LENGTH_SHORT).show()
            }
        })
        row2.addView(pillBtn("🌐 Google Lens", t.keyBg, t.hintText) {
            launchExternalScannerOrShare()
        })
        root.addView(row2)

        previewImg = ImageView(this).apply {
            adjustViewBounds = true
            maxHeight = dp(150)
            setPadding(0, 0, 0, dp(8))
        }
        root.addView(previewImg)

        resultEdit = EditText(this).apply {
            hint = "Extracted text appears here (editable before inserting)…"
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            typeface = myanmarTypeface
            textSize = 14.5f
            minLines = 5
            gravity = Gravity.TOP or Gravity.START
            setPadding(dp(12), dp(10), dp(12), dp(10))
            background = GradientDrawable().apply {
                setColor(t.keyBg)
                cornerRadius = dp(14).toFloat()
                setStroke(dp(1), t.keyBorder)
            }
            setText(NekoKeyboardExtras.pendingOcrDraft)
        }
        root.addView(
            ScrollView(this).apply {
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f)
                addView(resultEdit)
            }
        )

        val bottomRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, dp(10), 0, 0)
        }
        bottomRow.addView(pillBtn("Close", t.keyBg, t.keyText, weight = 1f) { finish() })
        bottomRow.addView(pillBtn("✨ Insert Text to Keyboard", t.accentBg, t.accentText, weight = 1.7f) {
            val out = resultEdit.text?.toString()?.trim().orEmpty()
            if (out.isNotEmpty()) {
                NekoKeyboardExtras.pendingOcrResult = out
                NekoKeyboardExtras.pendingOcrDraft = ""
                prefs.pushClipboardItem(out)
                try {
                    val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                    cm?.setPrimaryClip(ClipData.newPlainText("Neko OCR", out))
                } catch (_: Exception) {
                }
            }
            finish()
        })
        root.addView(bottomRow)

        setContentView(root)

        // Automatically check if user already has an image in Clipboard!
        scanImageFromClipboard(silent = true)
    }

    private fun launchFullResCamera() {
        try {
            val imgFile = File(cacheDir, "neko_ocr_capture.jpg")
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", imgFile)
            cameraOutputUri = uri
            val cam = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            @Suppress("DEPRECATION")
            startActivityForResult(cam, REQ_CAMERA_FULL)
        } catch (_: Exception) {
            try {
                val cam = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                @Suppress("DEPRECATION")
                startActivityForResult(cam, REQ_CAMERA_THUMB)
            } catch (_: Exception) {
                Toast.makeText(this, "Camera unavailable", Toast.LENGTH_SHORT).show()
            }
        }
    }

    private fun scanImageFromClipboard(silent: Boolean = false) {
        try {
            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
            val clip = cm?.primaryClip
            val item = clip?.takeIf { it.itemCount > 0 }?.getItemAt(0)
            val uri = item?.uri
            if (uri != null) {
                selectedImageUri = uri
                runMlKitOcrFromUri(uri)
            } else if (!silent) {
                Toast.makeText(this, "No image found in Clipboard — try Pick Image", Toast.LENGTH_SHORT).show()
            }
        } catch (_: Exception) {
            if (!silent) Toast.makeText(this, "Cannot read clipboard image", Toast.LENGTH_SHORT).show()
        }
    }

    private fun runMlKitOcrFromUri(uri: Uri) {
        statusTv.text = "⏳ Scanning text from image (On-Device OCR)…"
        try {
            contentResolver.openInputStream(uri)?.use { stream ->
                val bmp = BitmapFactory.decodeStream(stream)
                if (bmp != null) previewImg.setImageBitmap(bmp)
            }
            val inputImage = InputImage.fromFilePath(this, uri)
            recognizeInputImage(inputImage)
        } catch (e: Exception) {
            statusTv.text = "Could not load image (${e.message ?: "error"}). Try Pick Image again."
        }
    }

    private fun runMlKitOcrFromBitmap(bmp: Bitmap) {
        previewImg.setImageBitmap(bmp)
        statusTv.text = "⏳ Scanning text from captured photo…"
        recognizeInputImage(InputImage.fromBitmap(bmp, 0))
    }

    private fun recognizeInputImage(inputImage: InputImage) {
        val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        recognizer.process(inputImage)
            .addOnSuccessListener { result ->
                val extracted = result.text.trim()
                if (extracted.isNotEmpty()) {
                    val prev = resultEdit.text?.toString()?.trim().orEmpty()
                    val combined = if (prev.isEmpty()) extracted else "$prev\n$extracted"
                    resultEdit.setText(combined)
                    resultEdit.setSelection(resultEdit.text.length)
                    val lineCount = extracted.lines().size
                    statusTv.text = "✓ Extracted $lineCount lines! Tap 'Insert Text to Keyboard' below."
                } else {
                    statusTv.text = "စာသားမတွေ့ပါ (အင်္ဂလိပ်/ဂဏန်းစာများကို တိကျစွာဖတ်နိုင်ပြီး မြန်မာစာပုံများအတွက် 'Google Lens' ခလုတ်ကို နှိပ်သုံးနိုင်ပါသည်)။"
                }
            }
            .addOnFailureListener { e ->
                statusTv.text = "OCR Ready Note: ${e.localizedMessage ?: "Scanner failed"}. Try another photo or Google Lens."
            }
    }

    private fun launchExternalScannerOrShare() {
        val uri = selectedImageUri
        try {
            if (uri != null) {
                val shareIntent = Intent(Intent.ACTION_SEND).apply {
                    type = "image/*"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                startActivity(Intent.createChooser(shareIntent, "Extract Text via Google Lens / Scanner"))
                return
            }
            val lensIntent = packageManager.getLaunchIntentForPackage("com.google.ar.lens")
                ?: packageManager.getLaunchIntentForPackage("com.google.android.googlequicksearchbox")
            if (lensIntent != null) {
                startActivity(lensIntent)
            } else {
                Toast.makeText(this, "Pick an image first, then share to Google Lens/Scanner", Toast.LENGTH_SHORT).show()
            }
        } catch (_: Exception) {
            Toast.makeText(this, "Could not launch external scanner", Toast.LENGTH_SHORT).show()
        }
    }

    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK) return
        when (requestCode) {
            REQ_PICK_IMAGE -> {
                val uri = data?.data ?: return
                selectedImageUri = uri
                runMlKitOcrFromUri(uri)
            }
            REQ_CAMERA_FULL -> {
                val uri = cameraOutputUri ?: return
                selectedImageUri = uri
                runMlKitOcrFromUri(uri)
            }
            REQ_CAMERA_THUMB -> {
                val bmp = data?.extras?.get("data") as? Bitmap
                if (bmp != null) {
                    runMlKitOcrFromBitmap(bmp)
                }
            }
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    companion object {
        private const val REQ_PICK_IMAGE = 5101
        private const val REQ_CAMERA_FULL = 5102
        private const val REQ_CAMERA_THUMB = 5103
    }
}
