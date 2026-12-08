package com.nekofolio.keyboard.engine

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import androidx.core.content.ContextCompat
import java.util.Locale

enum class VoiceCaptureMode(val labelEn: String, val badge: String) {
    DICTATE_TYPE("Voice Type", "🎙️ Type"),
    DICTATE_GRAMMAR("Voice + Grammar", "🎙️ 📘"),
    DICTATE_DICTIONARY("Voice → Dictionary", "🎙️ 📖"),
    DICTATE_SEARCH("Voice Search", "🎙️ 🔍"),
}

/**
 * Unified Android Built-in Text-to-Speech (TTS) & Speech-to-Text (STT) Engine:
 * - Zero external dependencies — 100% Android OS `TextToSpeech` + `SpeechRecognizer`.
 * - Auto-detects Myanmar vs English for TTS locale selection + adjustable speed (0.75x / 1.0x / 1.25x).
 * - Parses spoken punctuation & voice commands ("new line", "comma", "period", "ပုဒ်မ", "စာကြောင်းသစ်").
 * - Graceful pending-result queue if Android System Voice Intent (`NekoVoiceDictationActivity`) is used.
 */
class SpeechAndVoiceEngine(private val context: Context) {

    interface Listener {
        fun onVoiceReady(listening: Boolean, partialText: String)
        fun onVoiceResult(finalText: String, mode: VoiceCaptureMode)
        fun onVoiceError(message: String, needsSystemPicker: Boolean)
        fun onTtsStatusChanged(ready: Boolean)
    }

    var listener: Listener? = null

    private var tts: TextToSpeech? = null
    @Volatile
    var isTtsReady: Boolean = false
        private set

    @Volatile
    var isListening: Boolean = false
        private set

    private var activeMode: VoiceCaptureMode = VoiceCaptureMode.DICTATE_TYPE
    private var speechRecognizer: SpeechRecognizer? = null

    fun ensureTtsInitialized() {
        if (tts != null) return
        try {
            tts = TextToSpeech(context.applicationContext) { status ->
                isTtsReady = status == TextToSpeech.SUCCESS
                listener?.onTtsStatusChanged(isTtsReady)
            }
        } catch (_: Exception) {
            isTtsReady = false
        }
    }

    fun speak(rawText: String, rate: Float = 1.0f): Boolean {
        val clean = rawText.trim()
        if (clean.isEmpty()) return false
        ensureTtsInitialized()
        val engine = tts ?: return false
        if (!isTtsReady) return false

        val hasMyanmar = clean.any { it.code in 0x1000..0x109F }
        val preferred = if (hasMyanmar) Locale("my", "MM") else Locale.US
        val res = engine.setLanguage(preferred)
        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
            // Fall back cleanly to system default locale if Burmese TTS voice pack isn't installed
            engine.language = Locale.US
            if (hasMyanmar) {
                return false
            }
        }
        engine.setSpeechRate(rate.coerceIn(0.6f, 1.6f))
        engine.speak(clean, TextToSpeech.QUEUE_FLUSH, null, "neko_tts_${System.currentTimeMillis()}")
        return true
    }

    fun stopSpeaking() {
        try {
            tts?.stop()
        } catch (_: Exception) {
            // ignore
        }
    }

    fun hasRecordAudioPermission(): Boolean =
        ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED

    fun isInlineSpeechAvailable(): Boolean =
        hasRecordAudioPermission() && SpeechRecognizer.isRecognitionAvailable(context)

    fun startInlineListening(langTag: String, mode: VoiceCaptureMode) {
        activeMode = mode
        if (!hasRecordAudioPermission()) {
            listener?.onVoiceError("Opening System Voice Recognizer…", true)
            return
        }
        if (!SpeechRecognizer.isRecognitionAvailable(context)) {
            listener?.onVoiceError("Device speech service unavailable", true)
            return
        }
        stopListening()
        try {
            val sr = SpeechRecognizer.createSpeechRecognizer(context)
            speechRecognizer = sr
            sr.setRecognitionListener(object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {
                    isListening = true
                    listener?.onVoiceReady(true, "")
                }

                override fun onBeginningOfSpeech() = Unit
                override fun onRmsChanged(rmsdB: Float) = Unit
                override fun onBufferReceived(buffer: ByteArray?) = Unit

                override fun onEndOfSpeech() {
                    isListening = false
                    listener?.onVoiceReady(false, "")
                }

                override fun onError(error: Int) {
                    isListening = false
                    val msg = when (error) {
                        SpeechRecognizer.ERROR_NO_MATCH,
                        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "No speech heard — tap Mic & speak clearly"
                        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Mic permission needed"
                        SpeechRecognizer.ERROR_NETWORK,
                        SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "Voice engine offline — download Offline Speech pack in Android Settings"
                        else -> "Speech error ($error)"
                    }
                    listener?.onVoiceError(msg, error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS)
                }

                override fun onResults(results: Bundle?) {
                    isListening = false
                    val matches = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                    val best = matches?.firstOrNull()?.trim().orEmpty()
                    if (best.isNotEmpty()) {
                        val processed = applyVoiceFormatting(best, mode)
                        listener?.onVoiceResult(processed, mode)
                    } else {
                        listener?.onVoiceError("Could not recognize speech", false)
                    }
                }

                override fun onPartialResults(partialResults: Bundle?) {
                    val partial = partialResults
                        ?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
                        ?.firstOrNull()
                        ?.trim()
                        .orEmpty()
                    if (partial.isNotEmpty()) {
                        listener?.onVoiceReady(true, partial)
                    }
                }

                override fun onEvent(eventType: Int, params: Bundle?) = Unit
            })

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, langTag)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, langTag)
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
            }
            sr.startListening(intent)
        } catch (e: Exception) {
            isListening = false
            listener?.onVoiceError("Switching to System Voice dialog…", true)
        }
    }

    fun stopListening() {
        isListening = false
        try {
            speechRecognizer?.stopListening()
            speechRecognizer?.destroy()
        } catch (_: Exception) {
            // ignore
        }
        speechRecognizer = null
    }

    fun shutdown() {
        stopListening()
        try {
            tts?.stop()
            tts?.shutdown()
        } catch (_: Exception) {
            // ignore
        }
        tts = null
    }

    fun isOnDeviceSpeechSupported(): Boolean =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            SpeechRecognizer.isOnDeviceRecognitionAvailable(context)

    fun getVoiceProcessingLabel(): String =
        if (isOnDeviceSpeechSupported()) {
            "🔒 Offline On-Device Speech Supported (Zero Cloud Audio)"
        } else {
            "🌐 Online Cloud Speech Recognition (System Speech Service)"
        }

    companion object {
        @Volatile
        var pendingText: String? = null
        @Volatile
        var pendingMode: VoiceCaptureMode = VoiceCaptureMode.DICTATE_TYPE

        fun consumePendingResult(): Pair<String, VoiceCaptureMode>? {
            val txt = pendingText ?: return null
            val mode = pendingMode
            pendingText = null
            return txt to mode
        }

        /**
         * Cleans dictated transcripts: converts spoken punctuation commands and runs
         * English Grammar fix or Myanmar Visual/Unicode normalization depending on [mode].
         */
        fun applyVoiceFormatting(rawTranscript: String, mode: VoiceCaptureMode): String {
            var txt = rawTranscript.trim()
            if (txt.isEmpty()) return txt

            if (mode == VoiceCaptureMode.DICTATE_DICTIONARY || mode == VoiceCaptureMode.DICTATE_SEARCH) {
                return txt
            }

            txt = txt
                .replace(Regex("\\s*\\b(new line|next line)\\b\\s*", RegexOption.IGNORE_CASE), "\n")
                .replace(Regex("\\s*\\bquestion mark\\b", RegexOption.IGNORE_CASE), "?")
                .replace(Regex("\\s*\\bexclamation (?:mark|point)\\b", RegexOption.IGNORE_CASE), "!")
                .replace(Regex("\\s*\\b(?:period|full stop)\\b", RegexOption.IGNORE_CASE), ".")
                .replace(Regex("\\s*\\bcomma\\b", RegexOption.IGNORE_CASE), ",")
                .replace("စာကြောင်းသစ်", "\n")
                .replace("ပုဒ်မ", "။")
                .replace("ပုဒ်ဖြတ်", "၊")
                .trim()

            val hasMyanmar = txt.any { it.code in 0x1000..0x109F }
            if (hasMyanmar) {
                return MyanmarReorderEngine.autoFixMyanmarVisualOrder(txt)
            }

            // English sentence polish & grammar fix when requested
            if (txt.isNotEmpty() && txt[0].isLowerCase()) {
                txt = txt[0].uppercase() + txt.substring(1)
            }
            if (mode == VoiceCaptureMode.DICTATE_GRAMMAR) {
                val fix = EnglishGrammarEngine.checkClauseFix(txt)
                if (fix != null && fix.replaceLength in 1..txt.length) {
                    txt = txt.dropLast(fix.replaceLength) + fix.commitText
                }
            }
            return txt
        }
    }
}
