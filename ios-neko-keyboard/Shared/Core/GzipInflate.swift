import Compression
import Foundation

/// Lightweight, zero-dependency RFC 1952 Gzip decompressor using Apple's Compression framework.
enum GzipInflate {
    static func gunzip(_ data: Data) -> Data? {
        guard data.count >= 18 else { return nil }
        // Verify Gzip magic bytes (1F 8B) and deflate method (08)
        guard data[data.startIndex] == 0x1F,
              data[data.startIndex + 1] == 0x8B,
              data[data.startIndex + 2] == 0x08 else {
            // If already plain UTF-8 text/JSON, return as-is safely
            return data
        }

        let flags = data[data.startIndex + 3]
        var offset = data.startIndex + 10

        func skipCString() -> Bool {
            while offset < data.endIndex {
                let b = data[offset]
                offset += 1
                if b == 0 { return true }
            }
            return false
        }

        if (flags & 0x04) != 0 { // FEXTRA
            guard offset + 2 <= data.endIndex else { return nil }
            let xlen = Int(data[offset]) | (Int(data[offset + 1]) << 8)
            offset += 2 + xlen
        }
        if (flags & 0x08) != 0 { // FNAME
            guard skipCString() else { return nil }
        }
        if (flags & 0x10) != 0 { // FCOMMENT
            guard skipCString() else { return nil }
        }
        if (flags & 0x02) != 0 { // FHCRC
            offset += 2
        }

        let trailerEnd = data.endIndex - 8
        guard offset < trailerEnd else { return nil }

        let rawDeflate = data[offset..<trailerEnd]
        return rawDeflate.withUnsafeBytes { (srcPtr: UnsafeRawBufferPointer) -> Data? in
            guard let baseAddress = srcPtr.bindMemory(to: UInt8.self).baseAddress else { return nil }
            let dstCapacity = max(65_536, min(rawDeflate.count * 10, 16 * 1024 * 1024))
            var stream = UnsafeMutablePointer<compression_stream>.allocate(capacity: 1).pointee
            var status = compression_stream_init(&stream, COMPRESSION_STREAM_DECODE, COMPRESSION_ZLIB)
            guard status != COMPRESSION_STATUS_ERROR else { return nil }
            defer { compression_stream_destroy(&stream) }

            stream.src_ptr = baseAddress
            stream.src_size = rawDeflate.count

            let chunkSize = 65_536
            let dstBuffer = UnsafeMutablePointer<UInt8>.allocate(capacity: chunkSize)
            defer { dstBuffer.deallocate() }

            var output = Data()
            output.reserveCapacity(dstCapacity)

            repeat {
                stream.dst_ptr = dstBuffer
                stream.dst_size = chunkSize
                status = compression_stream_process(&stream, 0)
                switch status {
                case COMPRESSION_STATUS_OK, COMPRESSION_STATUS_END:
                    let produced = chunkSize - stream.dst_size
                    if produced > 0 { output.append(dstBuffer, count: produced) }
                default:
                    return nil
                }
            } while status == COMPRESSION_STATUS_OK

            return output
        }
    }
}
