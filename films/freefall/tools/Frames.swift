// A windowless WebGL drawing surface for local Three.js animation. A JS bundle
// goes in; one image per requested time comes back through the WebKit bridge.
import AppKit
import WebKit

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

@main @MainActor
struct Frames {
    static func main() async {
        _ = NSApplication.shared
        let args = CommandLine.arguments
        guard args.count == 4 else { fail("usage: Frames bundle.js request.json output-directory") }
        let url = URL(fileURLWithPath: args[3], isDirectory: true)
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let surface = WKWebView(frame: NSRect(x: 0, y: 0, width: 360, height: 640), configuration: config)
        do {
            let code = try String(contentsOfFile: args[1], encoding: .utf8)
            let job = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: args[2]))) as! [String: Any]
            let frames = job["frames"] as! [Int]
            let format = job["format"] as! String
            let prefix = "data:image/\(format == "png" ? "png" : "jpeg");base64,"
            let result = try await surface.callAsyncJavaScript(
                code + "\nreturn await FF.initFilm(job);",
                arguments: ["job":job], in: nil, contentWorld: .page)
            print(result ?? "ready")
            let start = Date()
            for (i, frame) in frames.enumerated() {
                let result = try await surface.callAsyncJavaScript(
                    "return window.drawFrame(frame);",
                    arguments: ["frame":frame], in: nil, contentWorld: .page)
                guard let data = result as? String, data.hasPrefix(prefix),
                    let bytes = Data(base64Encoded: String(data.dropFirst(prefix.count))), bytes.count > 100
                else { fail("frame \(frame): invalid \(format) image") }
                try bytes.write(to: url.appendingPathComponent(String(format: "f%05d.", frame) + format), options: .atomic)
                if (i+1) % 90 == 0 || i+1 == frames.count {
                    let rate = Double(i+1) / Date().timeIntervalSince(start)
                    print(String(format:"%d/%d (%.1f fps)", i+1, frames.count, rate))
                    fflush(stdout)
                }
            }
        } catch {
            fail("\((error as NSError).userInfo)")
        }
    }
}
