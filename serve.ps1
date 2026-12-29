param([int]$Port = 8765)
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

$LanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $LanIp) { $LanIp = "127.0.0.1" }

Add-Type -TypeDefinition @"
using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;

public class CapyHttpServer {
    private TcpListener _listener;
    private string _root;
    private string _lanIp;
    private int _port;
    private ConcurrentDictionary<string, RoomData> _rooms = new ConcurrentDictionary<string, RoomData>();

    private class RoomData {
        public int seed;
        public int trackLength = 1200;
        public string p1Json = "null";
        public string p2Json = "null";
        public object sync = new object();
    }

    public CapyHttpServer(string root, string lanIp, int port) {
        _root = root;
        _lanIp = lanIp;
        _port = port;
        _listener = new TcpListener(IPAddress.Any, port);
    }

    public void RunForever() {
        _listener.Start();
        while (true) {
            TcpClient client = _listener.AcceptTcpClient();
            ThreadPool.QueueUserWorkItem(HandleClient, client);
        }
    }

    private void HandleClient(object obj) {
        TcpClient client = (TcpClient)obj;
        try {
            client.NoDelay = true;
            client.ReceiveTimeout = 3000;
            client.SendTimeout = 3000;
            using (NetworkStream stream = client.GetStream()) {
                byte[] buf = new byte[16384];
                int total = 0;
                int headerEnd = -1;
                while (total < buf.Length) {
                    int r = stream.Read(buf, total, buf.Length - total);
                    if (r <= 0) return;
                    total += r;
                    headerEnd = FindHeaderEnd(buf, total);
                    if (headerEnd >= 0) break;
                }
                if (headerEnd < 0) return;

                string headerText = Encoding.ASCII.GetString(buf, 0, headerEnd);
                string[] lines = headerText.Split(new string[] { "\r\n" }, StringSplitOptions.None);
                if (lines.Length == 0) return;

                string[] reqParts = lines[0].Split(' ');
                if (reqParts.Length < 2) return;
                string method = reqParts[0];
                string rawUrl = reqParts[1];

                int contentLen = 0;
                foreach (string ln in lines) {
                    if (ln.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) {
                        int.TryParse(ln.Substring(15).Trim(), out contentLen);
                    }
                }

                int bodyStart = headerEnd + 4;
                int bodyHave = total - bodyStart;
                byte[] bodyBytes = new byte[Math.Max(0, contentLen)];
                if (contentLen > 0) {
                    int copyFirst = Math.Min(bodyHave, contentLen);
                    if (copyFirst > 0) Array.Copy(buf, bodyStart, bodyBytes, 0, copyFirst);
                    int rem = contentLen - copyFirst;
                    int offset = copyFirst;
                    while (rem > 0) {
                        int r = stream.Read(bodyBytes, offset, rem);
                        if (r <= 0) break;
                        offset += r;
                        rem -= r;
                    }
                }

                string pathPart = rawUrl;
                string queryPart = "";
                int qIdx = rawUrl.IndexOf('?');
                if (qIdx >= 0) {
                    pathPart = rawUrl.Substring(0, qIdx);
                    queryPart = rawUrl.Substring(qIdx + 1);
                }

                if (pathPart == "/api/info") {
                    string json = "{\"lanIp\":\"" + _lanIp + "\",\"port\":" + _port + "}";
                    WriteResponse(stream, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json));
                    return;
                }

                if (pathPart == "/api/room") {
                    string roomId = "DEFAULT";
                    Match m = Regex.Match(queryPart, @"id=([A-Za-z0-9_-]+)");
                    if (m.Success) roomId = m.Groups[1].Value.ToUpperInvariant();

                    RoomData room = _rooms.GetOrAdd(roomId, id => new RoomData {
                        seed = new Random(Guid.NewGuid().GetHashCode()).Next(10000, 99999)
                    });

                    if (method == "POST" && bodyBytes.Length > 0) {
                        string bodyStr = Encoding.UTF8.GetString(bodyBytes);
                        lock (room.sync) {
                            Match tl = Regex.Match(bodyStr, @"""trackLength""\s*:\s*(\d+)");
                            if (tl.Success) int.TryParse(tl.Groups[1].Value, out room.trackLength);

                            int stIdx = bodyStr.IndexOf("\"state\":");
                            string stateJson = stIdx >= 0 ? ExtractJsonObject(bodyStr, stIdx + 8) : "null";
                            if (bodyStr.Contains("\"role\":\"p1\"")) {
                                if (stateJson != null) room.p1Json = stateJson;
                            } else if (bodyStr.Contains("\"role\":\"p2\"")) {
                                if (stateJson != null) room.p2Json = stateJson;
                            }
                        }
                    }

                    string outJson;
                    lock (room.sync) {
                        outJson = "{\"seed\":" + room.seed + ",\"trackLength\":" + room.trackLength +
                                  ",\"p1\":" + room.p1Json + ",\"p2\":" + room.p2Json + "}";
                    }
                    WriteResponse(stream, "200 OK", "application/json; charset=utf-8", Encoding.UTF8.GetBytes(outJson));
                    return;
                }

                string rel = Uri.UnescapeDataString(pathPart).TrimStart('/');
                if (string.IsNullOrEmpty(rel)) rel = "index.html";
                rel = rel.Replace('/', Path.DirectorySeparatorChar);
                string fullPath = Path.GetFullPath(Path.Combine(_root, rel));

                if (!fullPath.StartsWith(Path.GetFullPath(_root), StringComparison.OrdinalIgnoreCase) || !File.Exists(fullPath)) {
                    WriteResponse(stream, "404 Not Found", "text/plain; charset=utf-8", Encoding.UTF8.GetBytes("404 Not Found"));
                    return;
                }

                string ext = Path.GetExtension(fullPath).ToLowerInvariant();
                string mime = "application/octet-stream";
                if (ext == ".html") mime = "text/html; charset=utf-8";
                else if (ext == ".css") mime = "text/css; charset=utf-8";
                else if (ext == ".js") mime = "application/javascript; charset=utf-8";
                else if (ext == ".json") mime = "application/json; charset=utf-8";
                else if (ext == ".png") mime = "image/png";
                else if (ext == ".svg") mime = "image/svg+xml";

                byte[] fileBytes = File.ReadAllBytes(fullPath);
                WriteResponse(stream, "200 OK", mime, fileBytes);
            }
        } catch {
        } finally {
            try { client.Close(); } catch {}
        }
    }

    private static int FindHeaderEnd(byte[] buf, int len) {
        for (int i = 0; i <= len - 4; i++) {
            if (buf[i] == 13 && buf[i+1] == 10 && buf[i+2] == 13 && buf[i+3] == 10) return i;
        }
        return -1;
    }

    private static string ExtractJsonObject(string s, int startIdx) {
        int firstBrace = s.IndexOf('{', startIdx);
        if (firstBrace < 0) return null;
        int depth = 0;
        bool inStr = false;
        for (int i = firstBrace; i < s.Length; i++) {
            char c = s[i];
            if (c == '"' && (i == 0 || s[i-1] != '\\')) inStr = !inStr;
            if (!inStr) {
                if (c == '{') depth++;
                else if (c == '}') {
                    depth--;
                    if (depth == 0) return s.Substring(firstBrace, i - firstBrace + 1);
                }
            }
        }
        return null;
    }

    private static void WriteResponse(NetworkStream stream, string status, string mime, byte[] body) {
        string hdr = "HTTP/1.1 " + status + "\r\n" +
                     "Content-Type: " + mime + "\r\n" +
                     "Access-Control-Allow-Origin: *\r\n" +
                     "Cache-Control: no-cache\r\n" +
                     "Content-Length: " + body.Length + "\r\n" +
                     "Connection: close\r\n\r\n";
        byte[] hdrBytes = Encoding.ASCII.GetBytes(hdr);
        stream.Write(hdrBytes, 0, hdrBytes.Length);
        stream.Write(body, 0, body.Length);
        stream.Flush();
    }
}
"@

Write-Output "======================================================"
Write-Output " Capybara Rapid Race Multi-Threaded Server Started!"
Write-Output " Local Link : http://127.0.0.1:$Port"
Write-Output " LAN Share  : http://${LanIp}:$Port"
Write-Output "======================================================"

$Server = New-Object CapyHttpServer($Root, $LanIp, $Port)
$Server.RunForever()
