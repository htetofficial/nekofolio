package com.nekofolio.keyboard.engine

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.SoundPool
import com.nekofolio.keyboard.model.SoundStyle
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Ultra-Low-Latency Native Sound Engine for Neko Keyboard Android!
 *
 * Uses Android `SoundPool` backed by cached synthesized WAV files with `USAGE_MEDIA` so tactile
 * pops, bubbles, mechanical clicks, and Neko chirps are clearly audible on EVERY device even at
 * fast typing speeds (falls back cleanly to `AudioTrack` if `SoundPool` isn't initialized with Context).
 */
class CuteSoundEngine(context: Context? = null) {
    private val executor = Executors.newSingleThreadExecutor()
    private val sampleRate = 22050

    private var soundPool: SoundPool? = null
    private var spPop: Int = 0
    private var spPopSpace: Int = 0
    private var spBubble: Int = 0
    private var spBubbleSpace: Int = 0
    private var spClick: Int = 0
    private var spMeow: Int = 0

    private val popPcm: ShortArray by lazy { synthTone(680.0, 340.0, 22, 0.72) }
    private val popSpacePcm: ShortArray by lazy { synthTone(460.0, 240.0, 28, 0.76) }
    private val bubblePcm: ShortArray by lazy { synthTone(520.0, 1080.0, 28, 0.68) }
    private val bubbleSpacePcm: ShortArray by lazy { synthTone(400.0, 880.0, 34, 0.74) }
    private val clickPcm: ShortArray by lazy { synthClick(22, 0.78) }
    private val meowChirpPcm: ShortArray by lazy { synthMeowChirp(68, 0.68) }

    init {
        if (context != null) {
            initSoundPoolAsync(context.applicationContext)
        }
    }

    fun attachContext(context: Context) {
        if (soundPool == null) {
            initSoundPoolAsync(context.applicationContext)
        }
    }

    fun release() {
        try {
            soundPool?.release()
        } catch (_: Exception) {
            // ignore
        }
        soundPool = null
        executor.shutdownNow()
    }

    private fun initSoundPoolAsync(appContext: Context) {
        executor.execute {
            try {
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                val pool = SoundPool.Builder()
                    .setMaxStreams(6)
                    .setAudioAttributes(attrs)
                    .build()
                val dir = File(appContext.cacheDir, "neko_sfx").apply { mkdirs() }
                spPop = loadWav(pool, File(dir, "pop.wav"), popPcm)
                spPopSpace = loadWav(pool, File(dir, "pop_sp.wav"), popSpacePcm)
                spBubble = loadWav(pool, File(dir, "bubble.wav"), bubblePcm)
                spBubbleSpace = loadWav(pool, File(dir, "bubble_sp.wav"), bubbleSpacePcm)
                spClick = loadWav(pool, File(dir, "click.wav"), clickPcm)
                spMeow = loadWav(pool, File(dir, "meow.wav"), meowChirpPcm)
                soundPool = pool
            } catch (_: Exception) {
                soundPool = null
            }
        }
    }

    private fun loadWav(pool: SoundPool, file: File, pcm: ShortArray): Int {
        writeWavFile(file, pcm)
        return pool.load(file.absolutePath, 1)
    }

    fun play(style: SoundStyle, isSpecialKey: Boolean = false) {
        if (style == SoundStyle.SILENT) return
        val pool = soundPool
        val sampleId = when (style) {
            SoundStyle.SOFT_POP -> if (isSpecialKey) spPopSpace else spPop
            SoundStyle.BUBBLE -> if (isSpecialKey) spBubbleSpace else spBubble
            SoundStyle.MEOW_CHIRP -> if (isSpecialKey) spMeow else spBubble
            SoundStyle.MECHANICAL -> spClick
            SoundStyle.SILENT -> return
        }
        if (pool != null && sampleId > 0) {
            val streamId = pool.play(sampleId, 0.92f, 0.92f, 1, 0, 1.0f)
            if (streamId != 0) return
        }
        val pcm = when (style) {
            SoundStyle.SOFT_POP -> if (isSpecialKey) popSpacePcm else popPcm
            SoundStyle.BUBBLE -> if (isSpecialKey) bubbleSpacePcm else bubblePcm
            SoundStyle.MEOW_CHIRP -> if (isSpecialKey) meowChirpPcm else bubblePcm
            SoundStyle.MECHANICAL -> clickPcm
            SoundStyle.SILENT -> return
        }
        executor.execute { playPcm(pcm) }
    }

    private fun playPcm(pcm: ShortArray) {
        var track: AudioTrack? = null
        try {
            val bytes = pcm.size * 2
            track = AudioTrack.Builder()
                .setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build()
                )
                .setBufferSizeInBytes(bytes)
                .setTransferMode(AudioTrack.MODE_STATIC)
                .build()
            track.write(pcm, 0, pcm.size)
            track.play()
            Thread.sleep(((pcm.size * 1000L) / sampleRate) + 10L)
        } catch (_: Exception) {
            // Silently ignore audio device busy/muted errors
        } finally {
            try {
                track?.stop()
                track?.release()
            } catch (_: Exception) {
                // ignore
            }
        }
    }

    private fun writeWavFile(file: File, pcm: ShortArray) {
        val dataBytes = pcm.size * 2
        val totalLen = 36 + dataBytes
        val out = ByteArray(44 + dataBytes)
        fun putStr(off: Int, s: String) {
            for (i in s.indices) out[off + i] = s[i].code.toByte()
        }
        fun putInt(off: Int, v: Int) {
            out[off] = (v and 0xff).toByte()
            out[off + 1] = ((v ushr 8) and 0xff).toByte()
            out[off + 2] = ((v ushr 16) and 0xff).toByte()
            out[off + 3] = ((v ushr 24) and 0xff).toByte()
        }
        fun putShort(off: Int, v: Int) {
            out[off] = (v and 0xff).toByte()
            out[off + 1] = ((v ushr 8) and 0xff).toByte()
        }
        putStr(0, "RIFF")
        putInt(4, totalLen)
        putStr(8, "WAVE")
        putStr(12, "fmt ")
        putInt(16, 16)
        putShort(20, 1)
        putShort(22, 1)
        putInt(24, sampleRate)
        putInt(28, sampleRate * 2)
        putShort(32, 2)
        putShort(34, 16)
        putStr(36, "data")
        putInt(40, dataBytes)
        var pos = 44
        for (sample in pcm) {
            out[pos++] = (sample.toInt() and 0xff).toByte()
            out[pos++] = ((sample.toInt() ushr 8) and 0xff).toByte()
        }
        FileOutputStream(file).use { it.write(out) }
    }

    private fun synthTone(startHz: Double, endHz: Double, durationMs: Int, gain: Double): ShortArray {
        val count = (sampleRate * durationMs) / 1000
        val out = ShortArray(count)
        var phase = 0.0
        for (i in 0 until count) {
            val t = i.toDouble() / count
            val freq = startHz + (endHz - startHz) * t
            phase += 2.0 * PI * freq / sampleRate
            val env = sin(PI * t) * exp(-2.2 * t)
            val sample = (sin(phase) * env * gain * Short.MAX_VALUE).toInt()
                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            out[i] = sample.toShort()
        }
        return out
    }

    private fun synthClick(durationMs: Int, gain: Double): ShortArray {
        val count = (sampleRate * durationMs) / 1000
        val out = ShortArray(count)
        for (i in 0 until count) {
            val t = i.toDouble() / count
            val env = exp(-7.2 * t)
            val s = sin(2.0 * PI * 1650.0 * i / sampleRate) * 0.58 + sin(2.0 * PI * 460.0 * i / sampleRate) * 0.42
            out[i] = (s * env * gain * Short.MAX_VALUE).toInt()
                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }
        return out
    }

    private fun synthMeowChirp(durationMs: Int, gain: Double): ShortArray {
        val count = (sampleRate * durationMs) / 1000
        val out = ShortArray(count)
        var phase = 0.0
        for (i in 0 until count) {
            val t = i.toDouble() / count
            val freq = if (t < 0.45) {
                680.0 + (1160.0 - 680.0) * (t / 0.45)
            } else {
                1160.0 - (1160.0 - 780.0) * ((t - 0.45) / 0.55)
            }
            phase += 2.0 * PI * freq / sampleRate
            val env = sin(PI * t)
            val s = sin(phase) * 0.8 + sin(phase * 2.0) * 0.2
            out[i] = (s * env * gain * Short.MAX_VALUE).toInt()
                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }
        return out
    }
}
