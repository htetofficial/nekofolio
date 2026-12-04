package com.nekofolio.connect

import android.graphics.Bitmap
import android.graphics.Color
import android.util.Base64
import com.google.zxing.BarcodeFormat
import com.google.zxing.qrcode.QRCodeWriter
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Exact Neko Connect v2 Cryptography + MQTT-over-WSS Engine.
 * Speaks bit-for-bit identically with macOS, Windows, Linux, and Web PWA peers.
 */
object ConnectCrypto {
    private val rng = SecureRandom()

    fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { "%02x".format(it) }
    }

    fun deriveRoomKey(roomCode: String): SecretKeySpec {
        val factory = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val spec = PBEKeySpec(
            "neko-connect:$roomCode".toCharArray(),
            "neko-connect-v2-e2e-salt".toByteArray(Charsets.UTF_8),
            60_000,
            256
        )
        return SecretKeySpec(factory.generateSecret(spec).encoded, "AES")
    }

    fun encryptEnvelope(key: SecretKeySpec, obj: JSONObject): String {
        val iv = ByteArray(12).also { rng.nextBytes(it) }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv))
        val ct = cipher.doFinal(obj.toString().toByteArray(Charsets.UTF_8))
        return JSONObject()
            .put("v", 2)
            .put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            .put("ct", Base64.encodeToString(ct, Base64.NO_WRAP))
            .toString()
    }

    fun decryptEnvelope(key: SecretKeySpec, raw: String): JSONObject? {
        return try {
            val env = JSONObject(raw)
            if (env.optInt("v", 0) != 2) return null
            val iv = Base64.decode(env.getString("iv"), Base64.DEFAULT)
            val ct = Base64.decode(env.getString("ct"), Base64.DEFAULT)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
            val plain = cipher.doFinal(ct)
            JSONObject(String(plain, Charsets.UTF_8))
        } catch (_: Exception) {
            null
        }
    }

    fun generateQrBitmap(content: String, sizePx: Int = 560): Bitmap {
        val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx)
        val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        for (x in 0 until sizePx) {
            for (y in 0 until sizePx) {
                bmp.setPixel(x, y, if (matrix.get(x, y)) Color.BLACK else Color.WHITE)
            }
        }
        return bmp
    }
}

class AndroidMqttWssClient(
    private val brokerUrl: String,
    private val clientId: String,
    private val onConnected: () -> Unit,
    private val onMessage: (topic: String, payload: ByteArray) -> Unit,
    private val onClosed: (String) -> Unit
) {
    private val client = OkHttpClient.Builder()
        .pingInterval(25, TimeUnit.SECONDS)
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private var ws: WebSocket? = null
    private val rxBuf = ByteArrayOutputStream()
    private var pktId = 1
    @Volatile var connected = false
        private set

    fun start() {
        val req = Request.Builder()
            .url(brokerUrl)
            .addHeader("Sec-WebSocket-Protocol", "mqtt")
            .build()
        ws = client.newWebSocket(req, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                sendConnectPacket(webSocket)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                synchronized(rxBuf) {
                    rxBuf.write(bytes.toByteArray())
                    drainPackets()
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                connected = false
                onClosed(t.message ?: "Connection failed")
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                connected = false
                onClosed(reason)
            }
        })
    }

    fun subscribe(topic: String) {
        val w = ws ?: return
        val tb = topic.toByteArray(Charsets.UTF_8)
        val id = pktId++
        val remLen = 2 + 2 + tb.size + 1
        val out = ByteArrayOutputStream()
        out.write(0x82)
        writeVarLen(out, remLen)
        out.write((id shr 8) and 0xFF)
        out.write(id and 0xFF)
        out.write((tb.size shr 8) and 0xFF)
        out.write(tb.size and 0xFF)
        out.write(tb)
        out.write(0x00)
        w.send(out.toByteArray().toByteString())
    }

    fun publish(topic: String, text: String) {
        val w = ws ?: return
        val tb = topic.toByteArray(Charsets.UTF_8)
        val pb = text.toByteArray(Charsets.UTF_8)
        val remLen = 2 + tb.size + pb.size
        val out = ByteArrayOutputStream()
        out.write(0x30)
        writeVarLen(out, remLen)
        out.write((tb.size shr 8) and 0xFF)
        out.write(tb.size and 0xFF)
        out.write(tb)
        out.write(pb)
        w.send(out.toByteArray().toByteString())
    }

    fun close() {
        connected = false
        try { ws?.close(1000, "bye") } catch (_: Exception) {}
        ws = null
    }

    private fun sendConnectPacket(w: WebSocket) {
        val cid = clientId.toByteArray(Charsets.UTF_8)
        val vh = byteArrayOf(0x00, 0x04, 0x4d, 0x51, 0x54, 0x54, 0x04, 0x02, 0x00, 45)
        val remLen = vh.size + 2 + cid.size
        val out = ByteArrayOutputStream()
        out.write(0x10)
        writeVarLen(out, remLen)
        out.write(vh)
        out.write((cid.size shr 8) and 0xFF)
        out.write(cid.size and 0xFF)
        out.write(cid)
        w.send(out.toByteArray().toByteString())
    }

    private fun writeVarLen(out: ByteArrayOutputStream, len: Int) {
        var x = len
        do {
            var b = x % 128
            x /= 128
            if (x > 0) b = b or 0x80
            out.write(b)
        } while (x > 0)
    }

    private fun drainPackets() {
        var arr = rxBuf.toByteArray()
        var consumed = 0
        while (arr.size - consumed >= 2) {
            val header = arr[consumed].toInt() and 0xFF
            val type = (header shr 4) and 0x0F
            var idx = consumed + 1
            var mult = 1
            var remLen = 0
            var more = true
            var needMore = false
            while (more) {
                if (idx >= arr.size) {
                    needMore = true
                    break
                }
                val byte = arr[idx++].toInt() and 0xFF
                remLen += (byte and 0x7F) * mult
                mult *= 128
                more = (byte and 0x80) != 0
            }
            if (needMore || arr.size - idx < remLen) break

            if (type == 2) {
                connected = true
                onConnected()
            } else if (type == 3 && remLen >= 2) {
                val tLen = ((arr[idx].toInt() and 0xFF) shl 8) or (arr[idx + 1].toInt() and 0xFF)
                val topic = String(arr, idx + 2, tLen, Charsets.UTF_8)
                val qos = (header shr 1) and 0x03
                val payloadStart = idx + 2 + tLen + (if (qos > 0) 2 else 0)
                val payloadLen = (idx + remLen) - payloadStart
                if (payloadLen >= 0) {
                    val payload = arr.copyOfRange(payloadStart, payloadStart + payloadLen)
                    onMessage(topic, payload)
                }
            }
            consumed = idx + remLen
        }
        if (consumed > 0) {
            val remaining = arr.copyOfRange(consumed, arr.size)
            rxBuf.reset()
            rxBuf.write(remaining)
        }
    }
}
