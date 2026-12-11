import Foundation
import WebKit

final class LocalAssetSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "sakuragym"
    static let baseURLString = "sakuragym://localhost/"

    private let webRootURL: URL?

    override init() {
        self.webRootURL = Bundle.main.url(forResource: "web", withExtension: nil)?.standardizedFileURL
        super.init()
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        let rawPath = url.path

        if rawPath.hasPrefix("/api/") || rawPath == "/api" {
            let payload: [String: Any] = [
                "ok": false,
                "aiConfigured": false,
                "error": "Trợ lý AI Mèo Mochi cần máy chủ backend. Ứng dụng đang chạy chế độ lưu trực tiếp trên iPhone."
            ]
            let data = (try? JSONSerialization.data(withJSONObject: payload)) ?? Data("{}".utf8)
            sendResponse(
                task: urlSchemeTask,
                url: url,
                statusCode: 503,
                mimeType: "application/json; charset=utf-8",
                data: data
            )
            return
        }

        guard let webRootURL else {
            let data = Data("Missing bundled web resources.".utf8)
            sendResponse(
                task: urlSchemeTask,
                url: url,
                statusCode: 500,
                mimeType: "text/plain; charset=utf-8",
                data: data
            )
            return
        }

        let trimmedPath = rawPath.hasPrefix("/") ? String(rawPath.dropFirst()) : rawPath
        let relativePath = trimmedPath.isEmpty ? "index.html" : trimmedPath

        if let fileURL = resolvedFileURL(relativePath: relativePath, inside: webRootURL),
           let data = try? Data(contentsOf: fileURL) {
            sendResponse(
                task: urlSchemeTask,
                url: url,
                statusCode: 200,
                mimeType: mimeType(for: fileURL.pathExtension),
                data: data
            )
            return
        }

        let ext = (relativePath as NSString).pathExtension
        if ext.isEmpty {
            let indexURL = webRootURL.appendingPathComponent("index.html").standardizedFileURL
            if let data = try? Data(contentsOf: indexURL) {
                sendResponse(
                    task: urlSchemeTask,
                    url: url,
                    statusCode: 200,
                    mimeType: "text/html; charset=utf-8",
                    data: data
                )
                return
            }
        }

        sendResponse(
            task: urlSchemeTask,
            url: url,
            statusCode: 404,
            mimeType: "text/plain; charset=utf-8",
            data: Data("Not Found".utf8)
        )
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        // Responses are fulfilled synchronously in webView(_:start:).
    }

    private func resolvedFileURL(relativePath: String, inside rootURL: URL) -> URL? {
        let candidate = rootURL.appendingPathComponent(relativePath).standardizedFileURL
        let rootPath = rootURL.path.hasSuffix("/") ? rootURL.path : rootURL.path + "/"
        guard candidate.path.hasPrefix(rootPath) else {
            return nil
        }

        var isDirectory: ObjCBool = false
        guard FileManager.default.fileExists(atPath: candidate.path, isDirectory: &isDirectory) else {
            return nil
        }
        if isDirectory.boolValue {
            let nestedIndex = candidate.appendingPathComponent("index.html").standardizedFileURL
            guard nestedIndex.path.hasPrefix(rootPath),
                  FileManager.default.fileExists(atPath: nestedIndex.path) else {
                return nil
            }
            return nestedIndex
        }
        return candidate
    }

    private func sendResponse(
        task: WKURLSchemeTask,
        url: URL,
        statusCode: Int,
        mimeType: String,
        data: Data
    ) {
        let headers: [String: String] = [
            "Content-Type": mimeType,
            "Content-Length": "\(data.count)",
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "no-cache"
        ]

        if let response = HTTPURLResponse(
            url: url,
            statusCode: statusCode,
            httpVersion: "HTTP/1.1",
            headerFields: headers
        ) {
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } else {
            task.didFailWithError(URLError(.unknown))
        }
    }

    private func mimeType(for fileExtension: String) -> String {
        switch fileExtension.lowercased() {
        case "html", "htm":
            return "text/html; charset=utf-8"
        case "js", "mjs":
            return "application/javascript; charset=utf-8"
        case "css":
            return "text/css; charset=utf-8"
        case "json", "webmanifest":
            return "application/json; charset=utf-8"
        case "svg":
            return "image/svg+xml"
        case "png":
            return "image/png"
        case "jpg", "jpeg":
            return "image/jpeg"
        case "webp":
            return "image/webp"
        case "gif":
            return "image/gif"
        case "ico":
            return "image/x-icon"
        case "woff2":
            return "font/woff2"
        case "woff":
            return "font/woff"
        case "ttf":
            return "font/ttf"
        case "mp3":
            return "audio/mpeg"
        case "wav":
            return "audio/wav"
        default:
            return "application/octet-stream"
        }
    }
}
