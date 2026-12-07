package com.nekofolio.keyboard.ime

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.speech.RecognizerIntent
import android.widget.Toast
import com.nekofolio.keyboard.engine.SpeechAndVoiceEngine
import com.nekofolio.keyboard.engine.VoiceCaptureMode

/**
 * Lightweight translucent Activity that bridges Android's System Speech Recognizer dialog
 * (`RecognizerIntent.ACTION_RECOGNIZE_SPEECH`) back into Neko Keyboard IME seamlessly
 * when inline `RECORD_AUDIO` permission hasn't been granted yet or a custom ROM prefers system STT.
 */
class NekoVoiceDictationActivity : Activity() {

    private var captureMode: VoiceCaptureMode = VoiceCaptureMode.DICTATE_TYPE

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val modeName = intent?.getStringExtra(EXTRA_MODE) ?: VoiceCaptureMode.DICTATE_TYPE.name
        captureMode = VoiceCaptureMode.entries.firstOrNull { it.name == modeName } ?: VoiceCaptureMode.DICTATE_TYPE
        val langTag = intent?.getStringExtra(EXTRA_LANG_TAG) ?: "en-US"

        val speechIntent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langTag)
            putExtra(
                RecognizerIntent.EXTRA_PROMPT,
                when (captureMode) {
                    VoiceCaptureMode.DICTATE_DICTIONARY -> "Say a word to look up in Neko Dictionary…"
                    VoiceCaptureMode.DICTATE_SEARCH -> "Speak to search…"
                    VoiceCaptureMode.DICTATE_GRAMMAR -> "Speak English (Grammar Fix ready)…"
                    VoiceCaptureMode.DICTATE_TYPE -> "Speak naturally ($langTag)…"
                },
            )
        }
        try {
            @Suppress("DEPRECATION")
            startActivityForResult(speechIntent, REQ_SPEECH)
        } catch (_: Exception) {
            Toast.makeText(this, "No Speech-to-Text service available on this device", Toast.LENGTH_SHORT).show()
            finish()
        }
    }

    @Suppress("DEPRECATION")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_SPEECH && resultCode == RESULT_OK) {
            val matches = data?.getStringArrayListExtra(RecognizerIntent.RESULTS_RECOGNITION)
            val raw = matches?.firstOrNull()?.trim().orEmpty()
            if (raw.isNotEmpty()) {
                val formatted = SpeechAndVoiceEngine.applyVoiceFormatting(raw, captureMode)
                SpeechAndVoiceEngine.pendingMode = captureMode
                SpeechAndVoiceEngine.pendingText = formatted
            }
        }
        finish()
        overridePendingTransition(0, 0)
    }

    companion object {
        const val EXTRA_MODE = "neko_voice_mode"
        const val EXTRA_LANG_TAG = "neko_voice_lang"
        private const val REQ_SPEECH = 4092
    }
}
