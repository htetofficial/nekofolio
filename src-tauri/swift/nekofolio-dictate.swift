import AVFoundation
import Foundation
import Speech

// NekoFolio Native macOS Speech-to-Text Helper (AVAudioEngine + SFSpeechRecognizer)
// Emits newline-delimited JSON events to stdout:
//   {"type":"ready","locale":"en-US","onDevice":true}
//   {"type":"level","rms":0.34}
//   {"type":"partial","text":"..."}
//   {"type":"final","text":"..."}
//   {"type":"error","code":"...","message":"..."}

func emit(_ obj: [String: Any]) {
    if let data = try? JSONSerialization.data(withJSONObject: obj, options: []),
       let str = String(data: data, encoding: .utf8) {
        print(str)
        fflush(stdout)
    }
}

let args = CommandLine.arguments
if args.contains("--list-locales") {
    let list: [[String: Any]] = SFSpeechRecognizer.supportedLocales()
        .sorted { $0.identifier < $1.identifier }
        .map { loc in
            let r = SFSpeechRecognizer(locale: loc)
            return [
                "id": loc.identifier,
                "onDevice": r?.supportsOnDeviceRecognition ?? false,
                "available": r?.isAvailable ?? false,
            ]
        }
    emit(["type": "locales", "locales": list])
    exit(0)
}

var requestedLocale = "en-US"
var preferOffline = true

var i = 1
while i < args.count {
    if args[i] == "--locale", i + 1 < args.count {
        requestedLocale = args[i + 1]
        i += 2
    } else if args[i] == "--offline", i + 1 < args.count {
        preferOffline = (args[i + 1].lowercased() != "false" && args[i + 1] != "0")
        i += 2
    } else {
        i += 1
    }
}

final class NativeDictator {
    private let localeId: String
    private let preferOffline: Bool
    private let audioEngine = AVAudioEngine()
    private var recognizer: SFSpeechRecognizer?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var lastPartialText = ""
    private var lastCommittedLength = 0
    private var lastLevelEmit = Date.distantPast
    private var silenceTimer: DispatchSourceTimer?
    private var rolloverTimer: DispatchSourceTimer?
    private var isStopping = false
    private let queue = DispatchQueue(label: "com.nekofolio.dictate")

    init(localeId: String, preferOffline: Bool) {
        self.localeId = localeId
        self.preferOffline = preferOffline
    }

    func start() {
        guard let rec = SFSpeechRecognizer(locale: Locale(identifier: localeId)) else {
            emit([
                "type": "error",
                "code": "unsupported_locale",
                "message": "macOS Speech Recognition does not support locale '\(localeId)' natively.",
            ])
            exit(2)
        }
        self.recognizer = rec

        SFSpeechRecognizer.requestAuthorization { [weak self] authStatus in
            guard let self = self else { return }
            switch authStatus {
            case .authorized:
                self.requestMicAndStart()
            case .denied:
                emit([
                    "type": "error",
                    "code": "speech_denied",
                    "message": "Speech Recognition permission denied. Enable NekoFolio in System Settings → Privacy & Security → Speech Recognition.",
                ])
                exit(3)
            case .restricted:
                emit([
                    "type": "error",
                    "code": "speech_restricted",
                    "message": "Speech Recognition is restricted on this Mac.",
                ])
                exit(3)
            case .notDetermined:
                emit([
                    "type": "error",
                    "code": "speech_not_determined",
                    "message": "Speech Recognition permission was not granted.",
                ])
                exit(3)
            @unknown default:
                emit(["type": "error", "code": "speech_unknown", "message": "Unknown speech authorization status."])
                exit(3)
            }
        }
    }

    private func requestMicAndStart() {
        switch AVCaptureDevice.authorizationStatus(for: .audio) {
        case .authorized:
            self.beginAudioSession()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .audio) { [weak self] granted in
                guard let self = self else { return }
                if granted {
                    self.beginAudioSession()
                } else {
                    emit([
                        "type": "error",
                        "code": "mic_denied",
                        "message": "Microphone permission denied. Enable NekoFolio in System Settings → Privacy & Security → Microphone.",
                    ])
                    exit(4)
                }
            }
        default:
            emit([
                "type": "error",
                "code": "mic_denied",
                "message": "Microphone permission denied. Enable NekoFolio in System Settings → Privacy & Security → Microphone.",
            ])
            exit(4)
        }
    }

    private func beginAudioSession() {
        guard let rec = recognizer else { return }
        if !rec.isAvailable {
            emit([
                "type": "error",
                "code": "recognizer_unavailable",
                "message": "Speech recognizer is temporarily unavailable for '\(localeId)'.",
            ])
            exit(5)
        }

        let inputNode = audioEngine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        guard format.sampleRate > 0 && format.channelCount > 0 else {
            emit([
                "type": "error",
                "code": "no_mic",
                "message": "No active microphone input device was detected.",
            ])
            exit(6)
        }

        inputNode.removeTap(onBus: 0)
        inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let self = self else { return }
            self.request?.append(buffer)

            let now = Date()
            if now.timeIntervalSince(self.lastLevelEmit) >= 0.08 {
                self.lastLevelEmit = now
                var rms: Float = 0.0
                if let ch = buffer.floatChannelData?[0] {
                    let count = Int(buffer.frameLength)
                    if count > 0 {
                        var sum: Float = 0
                        for idx in 0..<count {
                            let s = ch[idx]
                            sum += s * s
                        }
                        rms = min(1.0, sqrt(sum / Float(count)) * 5.5)
                    }
                }
                emit(["type": "level", "rms": Double(rms)])
            }
        }

        do {
            audioEngine.prepare()
            try audioEngine.start()
        } catch {
            emit([
                "type": "error",
                "code": "audio_start_failed",
                "message": "Could not start microphone capture: \(error.localizedDescription)",
            ])
            exit(7)
        }

        let onDevice = preferOffline && rec.supportsOnDeviceRecognition
        emit(["type": "ready", "locale": localeId, "onDevice": onDevice])
        startRecognitionTask()
    }

    private func startRecognitionTask() {
        guard let rec = recognizer, !isStopping else { return }
        task?.cancel()
        task = nil
        request?.endAudio()
        request = nil
        lastPartialText = ""
        lastCommittedLength = 0

        let req = SFSpeechAudioBufferRecognitionRequest()
        req.shouldReportPartialResults = true
        if #available(macOS 13.0, *) {
            req.addsPunctuation = true
        }
        if preferOffline && rec.supportsOnDeviceRecognition {
            req.requiresOnDeviceRecognition = true
        }
        self.request = req

        scheduleRolloverTimer()

        task = rec.recognitionTask(with: req) { [weak self] result, error in
            guard let self = self else { return }
            self.queue.async {
                if let res = result {
                    let full = res.bestTranscription.formattedString
                    if full.count >= self.lastCommittedLength {
                        let startIdx = full.index(full.startIndex, offsetBy: self.lastCommittedLength)
                        let delta = String(full[startIdx...]).trimmingCharacters(in: .whitespacesAndNewlines)
                        if !delta.isEmpty {
                            self.lastPartialText = delta
                            emit(["type": "partial", "text": delta])
                            self.resetSilenceCommitTimer()
                        }
                    }
                    if res.isFinal {
                        self.flushPendingFinal()
                        if !self.isStopping {
                            self.startRecognitionTask()
                        }
                    }
                }

                if let err = error {
                    let ns = err as NSError
                    // Ignore expected cancellation when rolling over or stopping
                    if self.isStopping || ns.code == 216 || ns.code == 203 || ns.code == 1110 {
                        if !self.isStopping && ns.code == 1110 {
                            // No speech detected yet — restart cleanly
                            self.startRecognitionTask()
                        }
                        return
                    }
                    self.flushPendingFinal()
                    emit(["type": "error", "code": "recognition_error", "message": err.localizedDescription])
                    if !self.isStopping {
                        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) {
                            self.startRecognitionTask()
                        }
                    }
                }
            }
        }
    }

    private func resetSilenceCommitTimer() {
        silenceTimer?.cancel()
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + 1.55)
        timer.setEventHandler { [weak self] in
            guard let self = self, !self.isStopping else { return }
            self.flushPendingFinal()
            self.startRecognitionTask()
        }
        timer.resume()
        silenceTimer = timer
    }

    private func scheduleRolloverTimer() {
        rolloverTimer?.cancel()
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + 50.0)
        timer.setEventHandler { [weak self] in
            guard let self = self, !self.isStopping else { return }
            self.flushPendingFinal()
            self.startRecognitionTask()
        }
        timer.resume()
        rolloverTimer = timer
    }

    private func flushPendingFinal() {
        silenceTimer?.cancel()
        silenceTimer = nil
        let pending = lastPartialText.trimmingCharacters(in: .whitespacesAndNewlines)
        if !pending.isEmpty {
            emit(["type": "final", "text": pending])
            lastCommittedLength += pending.count
            lastPartialText = ""
        }
    }

    func stopAndExit() {
        queue.async {
            if self.isStopping { return }
            self.isStopping = true
            self.silenceTimer?.cancel()
            self.rolloverTimer?.cancel()
            self.flushPendingFinal()
            self.request?.endAudio()
            self.task?.cancel()
            self.audioEngine.inputNode.removeTap(onBus: 0)
            self.audioEngine.stop()
            emit(["type": "stopped"])
            exit(0)
        }
    }
}

let dictator = NativeDictator(localeId: requestedLocale, preferOffline: preferOffline)

signal(SIGINT, SIG_IGN)
signal(SIGTERM, SIG_IGN)
let sigIntSrc = DispatchSource.makeSignalSource(signal: SIGINT, queue: .main)
sigIntSrc.setEventHandler { dictator.stopAndExit() }
sigIntSrc.resume()

let sigTermSrc = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
sigTermSrc.setEventHandler { dictator.stopAndExit() }
sigTermSrc.resume()

dictator.start()
RunLoop.main.run()
