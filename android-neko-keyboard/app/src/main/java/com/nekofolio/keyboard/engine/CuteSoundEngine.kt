package com.nekofolio.keyboard.engine

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import com.nekofolio.keyboard.model.SoundStyle
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin

/**
 * Lightweight synthesized PCM tactile sound engine for Neko Keyboard.
 * Produces zero-latency cute marshmallow pops, kawaii bubbles, creamy clicks,
 * and soft Neko chirps without requiring external audio files or risking MediaPlayer leaks.
 */
class CuteSoundEngine {
    private val executor = Executors.newSingleThreadExecutor()
    private val sampleRate = 22050

    private val popPcm: ShortArray by lazy { synthTone(520.0, 290.0, 20, 0.34) }
    private val popSpacePcm: ShortArray by lazy { synthTone(390.0, 220.0, 24, 0.36) }
    private val bubblePcm: ShortArray by lazy { synthTone(420.0, 880.0, 26, 0.32) }
    private val bubbleSpacePcm: ShortArray by lazy { synthTone(340.0, 740.0, 30, 0.35) }
    private val clickPcm: ShortArray by lazy { synthClick(18, 0.38) }
    private val meowChirpPcm: ShortArray by lazy { synthMeowChirp(62, 0.32) }

    fun play(style: SoundStyle, isSpecialKey: Boolean = false) {
        if (style == SoundStyle.SILENT) return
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
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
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
            Thread.sleep(((pcm.size * 1000L) / sampleRate) + 12L)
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

    private fun synthTone(startHz: Double, endHz: Double, durationMs: Int, gain: Double): ShortArray {
        val count = (sampleRate * durationMs) / 1000
        val out = ShortArray(count)
        var phase = 0.0
        for (i in 0 until count) {
            val t = i.toDouble() / count
            val freq = startHz + (endHz - startHz) * t
            phase += 2.0 * PI * freq / sampleRate
            val env = sin(PI * t) * exp(-2.4 * t)
            val sample = (sin(phase) * env * gain * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            out[i] = sample.toShort()
        }
        return out
    }

    private fun synthClick(durationMs: Int, gain: Double): ShortArray {
        val count = (sampleRate * durationMs) / 1000
        val out = ShortArray(count)
        for (i in 0 until count) {
            val t = i.toDouble() / count
            val env = exp(-8.5 * t)
            val s = (sin(2.0 * PI * 1450.0 * i / sampleRate) * 0.55 + sin(2.0 * PI * 380.0 * i / sampleRate) * 0.45)
            out[i] = (s * env * gain * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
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
            out[i] = (s * env * gain * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }
        return out
    }
}
