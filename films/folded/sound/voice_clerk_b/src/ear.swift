// ear: Apple's built-in offline sound classifier. usage: ear [-w windowSeconds] [-n top] files...
import Foundation
import SoundAnalysis
import CoreMedia
class Obs: NSObject, SNResultsObserving {
    var rows: [(Double, [(String, Double)])] = []; let top: Int
    init(_ t: Int) { top = t }
    func request(_ r: SNRequest, didProduce res: SNResult) {
        guard let c = res as? SNClassificationResult else { return }
        rows.append((c.timeRange.start.seconds, c.classifications.prefix(top).map { ($0.identifier, $0.confidence) }))
    }
    func request(_ r: SNRequest, didFailWithError e: Error) { print("  error: \(e.localizedDescription)") }
}
var args = Array(CommandLine.arguments.dropFirst()); var win = 3.0, top = 4
while let f = args.first, f == "-w" || f == "-n" { if f == "-w" { win = Double(args[1])! } else { top = Int(args[1])! }; args.removeFirst(2) }
for f in args {
    print("== \(f)")
    let an = try SNAudioFileAnalyzer(url: URL(fileURLWithPath: f)); let rq = try SNClassifySoundRequest(classifierIdentifier: .version1)
    rq.windowDuration = CMTime(seconds: win, preferredTimescale: 48000); rq.overlapFactor = 0.5
    let o = Obs(top); try an.add(rq, withObserver: o); an.analyze()
    for (t, c) in o.rows { print(String(format: "  %5.1fs  ", t) + c.map { String(format: "%@ %.2f", $0.0, $0.1) }.joined(separator: ", ")) }
}
