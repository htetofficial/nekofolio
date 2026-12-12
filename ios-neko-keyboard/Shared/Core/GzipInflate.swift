import Foundation

/// Lightweight RFC 1952 Gzip decompressor using Apple Foundation's native zlib stream decoder.
enum GzipInflate {
    static func gunzip(_ data: Data) -> Data? {
        guard data.count >= 18 else { return nil }
        // If not gzip magic bytes (1F 8B 08), return plain data as-is
        guard data[data.startIndex] == 0x1F,
              data[data.startIndex + 1] == 0x8B,
              data[data.startIndex + 2] == 0x08 else {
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

        let rawDeflate = Data(data[offset..<trailerEnd])
        return try? (rawDeflate as NSData).decompressed(using: .zlib) as Data
    }
}
