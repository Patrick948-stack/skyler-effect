// Renders every page of a PDF to PNG and writes each page's text (build-wall.py decides which pages are shows).
// Uses Apple's built-in PDFKit, so nothing needs installing on a Mac.
//
// Usage: swift tools/render-pages.swift <file.pdf> <out-dir> <width-px> [<width-px> ...]
// Output per page N:  <out-dir>/p<NN>-w<width>.png  and  <out-dir>/p<NN>.txt

import AppKit
import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count >= 4, let doc = PDFDocument(url: URL(fileURLWithPath: args[1])) else {
    FileHandle.standardError.write("usage: swift render-pages.swift <file.pdf> <out-dir> <width> [<width> ...]\n".data(using: .utf8)!)
    exit(1)
}
let outDir = URL(fileURLWithPath: args[2])
try? FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
let widths = args[3...].compactMap { Int($0) }

print("pages: \(doc.pageCount)")
for i in 0..<doc.pageCount {
    guard let page = doc.page(at: i) else { continue }
    let n = String(format: "%02d", i + 1)
    let box = page.bounds(for: .mediaBox)

    for w in widths {
        let scale = CGFloat(w) / box.width
        let pw = Int((box.width * scale).rounded()), ph = Int((box.height * scale).rounded())
        guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pw, pixelsHigh: ph,
                                         bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                                         colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0),
              let ctx = NSGraphicsContext(bitmapImageRep: rep)?.cgContext else { continue }
        ctx.setFillColor(NSColor.white.cgColor)
        ctx.fill(CGRect(x: 0, y: 0, width: pw, height: ph))
        ctx.interpolationQuality = .high
        ctx.scaleBy(x: scale, y: scale)
        ctx.translateBy(x: -box.minX, y: -box.minY)
        page.draw(with: .mediaBox, to: ctx)
        if let png = rep.representation(using: .png, properties: [:]) {
            try png.write(to: outDir.appendingPathComponent("p\(n)-w\(w).png"))
        }
    }
    let text = page.string ?? ""
    try text.write(to: outDir.appendingPathComponent("p\(n).txt"), atomically: true, encoding: .utf8)
    print("page \(n) done")
}
