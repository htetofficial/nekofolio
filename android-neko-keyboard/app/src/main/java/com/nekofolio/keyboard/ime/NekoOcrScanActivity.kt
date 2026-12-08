package com.nekofolio.keyboard.ime

import android.app.Activity
import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.util.TypedValue
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import com.nekofolio.keyboard.engine.NekoKeyboardExtras
import com.nekofolio.keyboard.model.KeyboardPrefs
import com.nekofolio.keyboard.model.NekoThemes
import java.io.InputStream

/**
 * Privacy-first Image/Camera/Text Scan Bridge for Neko Keyboard v2.1 (zero INTERNET permission).
 * Lets the user capture a photo, pick a gallery image / screenshot, or hand off to System Text Scan / Google Lens
 * and commit extracted or reviewed text straight back to the active input field!
 */
class NekoOcrScanActivity : Activity() {

    private lateinit var previewImg: ImageView
    private lateinit var resultEdit: EditText
    private lateinit var statusTv: TextView
    private var selectedImageUri: Uri? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = KeyboardPrefs(this)
        val t = NekoThemes.byId(prefs.themeId)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(t.keyboardBg)
            setPadding(dp(16), dp(22), dp(16), dp(18))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
        }

        val titleTv = TextView(this).apply {
            text = "📷 Neko Scan Text (OCR & Image Bridge)"
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 18f)
            setTextColor(t.accentBg)
            paint.isFakeBoldText = true
        }
        root.addView(titleTv)

        statusTv = TextView(this).apply {
            text = "Choose an image/screenshot or launch System Lens/Scanner, then tap Insert to Keyboard."
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setTextColor(t.hintText)
            setPadding(0, dp(4), 0, dp(10))
        }
        root.addView(statusTv)

        val btnRow = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
            ).apply { bottomMargin = dp(10) }
        }

        val galleryBtn = Button(this).apply {
            text = "🖼️ Pick Image"
            setOnClickListener {
                try {
                    val pick = Intent(Intent.ACTION_GET_CONTENT).apply { type = "image/*" }
                    @Suppress("DEPRECATION")
                    startActivityForResult(Intent.createChooser(pick, "Select Image to Scan"), REQ_PICK_IMAGE)
                } catch (_: Exception) {
                    Toast.makeText(this@NekoOcrScanActivity, "No image picker available", Toast.LENGTH_SHORT).show()
                }
            }
        }
        val camBtn = Button(this).apply {
            text = "📸 Camera"
            setOnClickListener {
                try {
                    val cam = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
                    @Suppress("DEPRECATION")
                    startActivityForResult(cam, REQ_CAMERA_THUMB)
                } catch (_: Exception) {
                    Toast.makeText(this@NekoOcrScanActivity, "Camera unavailable", Toast.LENGTH_SHORT).show()
                }
            }
        }
        val lensBtn = Button(this).apply {
            text = "🔎 System Scan / Lens"
            setOnClickListener {
                launchExternalScannerOrShare()
            }
        }
        btnRow.addView(galleryBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        btnRow.addView(camBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        btnRow.addView(lensBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.2f))
        root.addView(btnRow)

        previewImg = ImageView(this).apply {
            adjustViewBounds = true
            maxHeight = dp(160)
            setPadding(0, 0, 0, dp(8))
        }
        root.addView(previewImg)

        resultEdit = EditText(this).apply {
            hint = "Scanned or pasted text appears here (editable before inserting)…"
            setTextColor(t.keyText)
            setHintTextColor(t.hintText)
            minLines = 4
            gravity = Gravity.TOP or Gravity.START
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
        val insertBtn = Button(this).apply {
            text = "✨ Insert Text to Keyboard"
            setOnClickListener {
                val out = resultEdit.text?.toString()?.trim().orEmpty()
                if (out.isNotEmpty()) {
                    NekoKeyboardExtras.pendingOcrResult = out
                }
                finish()
            }
        }
        val cancelBtn = Button(this).apply {
            text = "Close"
            setOnClickListener { finish() }
        }
        bottomRow.addView(cancelBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
        bottomRow.addView(insertBtn, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1.6f))
        root.addView(bottomRow)

        setContentView(root)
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
        if (resultCode != RESULT_OK || data == null) return
        if (requestCode == REQ_PICK_IMAGE) {
            val uri = data.data ?: return
            selectedImageUri = uri
            try {
                val stream: InputStream? = contentResolver.openInputStream(uri)
                val bmp = BitmapFactory.decodeStream(stream)
                stream?.close()
                if (bmp != null) previewImg.setImageBitmap(bmp)
                statusTv.text = "Image loaded ✓ Tap 'System Scan / Lens' to copy text from image or type/paste below."
            } catch (_: Exception) {
                statusTv.text = "Image selected ✓"
            }
        } else if (requestCode == REQ_CAMERA_THUMB) {
            val bmp = data.extras?.get("data") as? android.graphics.Bitmap
            if (bmp != null) {
                previewImg.setImageBitmap(bmp)
                statusTv.text = "Photo captured ✓ Use clipboard or type extracted text below."
            }
        }
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    companion object {
        private const val REQ_PICK_IMAGE = 5101
        private const val REQ_CAMERA_THUMB = 5102
    }
}
