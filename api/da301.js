/**
 * NexusBI -> DA301 De 05 API Adapter Serverless Proxy (Vercel Node.js 18+/20+, zero dependencies)
 * - Routes /api/da301/<subpath> -> ${DA301_API_BASE_URL}/api/v1/<subpath>
 * - Injects X-API-Key server-side from process.env.DE05_API_KEY (never exposed to browser)
 * - Supports JSON, multipart/form-data CSV upload (bodyParser: false), and binary artifact download
 */

const zlib = require("zlib");

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handler(req, res) {
  const baseUrl = (process.env.DA301_API_BASE_URL || "").trim().replace(/\/+$/, "");
  const apiKey = (process.env.DE05_API_KEY || "").trim();

  if (!baseUrl) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        status: "ERROR",
        error_code: "DA301_NOT_CONFIGURED",
        message: "Chưa cấu hình biến môi trường DA301_API_BASE_URL trên máy chủ NexusBI.",
      })
    );
    return;
  }

  let subpath = "";
  if (req.query && req.query.path) {
    subpath = Array.isArray(req.query.path) ? req.query.path.join("/") : String(req.query.path);
  } else if (req.url) {
    const urlObj = new URL(req.url, "http://localhost");
    subpath = urlObj.pathname.replace(/^\/api\/da301\/?/, "");
  }

  subpath = subpath.replace(/^\/+/, "");
  if (!subpath || subpath.includes("..") || subpath.includes("\\")) {
    res.statusCode = 400;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        status: "ERROR",
        error_code: "INVALID_SUBPATH",
        message: "Đường dẫn API DA301 không hợp lệ.",
      })
    );
    return;
  }

  const extraParams = new URLSearchParams();
  if (req.url) {
    const parsedReqUrl = new URL(req.url, "http://localhost");
    for (const [k, v] of parsedReqUrl.searchParams.entries()) {
      if (k !== "path") extraParams.append(k, v);
    }
  }
  const qsOut = extraParams.toString();
  const targetUrl = `${baseUrl}/api/v1/${subpath}${qsOut ? `?${qsOut}` : ""}`;
  const method = (req.method || "GET").toUpperCase();
  const headers = {};
  if (apiKey) {
    headers["X-API-Key"] = apiKey;
  }
  if (req.headers["content-type"]) {
    headers["Content-Type"] = req.headers["content-type"];
  }
  if (req.headers["accept"]) {
    headers["Accept"] = req.headers["accept"];
  }
  if (req.headers["x-upload-encoding"]) {
    headers["X-Upload-Encoding"] = req.headers["x-upload-encoding"];
  }
  if (req.headers["x-upload-filename"]) {
    headers["X-Upload-Filename"] = req.headers["x-upload-filename"];
  }

  try {
    const fetchOpts = { method, headers };
    if (method !== "GET" && method !== "HEAD") {
      const bodyBuf = await readRawBody(req);
      if (bodyBuf.length > 0) {
        fetchOpts.body = bodyBuf;
      }
    }

    const upstream = await fetch(targetUrl, fetchOpts);
    const respBuf = Buffer.from(await upstream.arrayBuffer());

    res.statusCode = upstream.status;
    const ct = upstream.headers.get("content-type");
    if (ct) res.setHeader("Content-Type", ct);
    const cd = upstream.headers.get("content-disposition");
    if (cd) res.setHeader("Content-Disposition", cd);
    res.setHeader("Cache-Control", "no-store");

    // Compress large text/CSV responses (> 3.5 MB) to stay safely under Vercel's 4.5 MB response limit
    const acceptEnc = String(req.headers["accept-encoding"] || "");
    if (respBuf.length > 3500000 && acceptEnc.includes("gzip")) {
      const gz = zlib.gzipSync(respBuf);
      res.setHeader("Content-Encoding", "gzip");
      res.end(gz);
    } else {
      res.end(respBuf);
    }
  } catch (err) {
    res.statusCode = 502;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(
      JSON.stringify({
        status: "ERROR",
        error_code: "DA301_UPSTREAM_UNREACHABLE",
        message: "Không thể kết nối tới dịch vụ xử lý DA301 Agent. Vui lòng kiểm tra trạng thái dịch vụ.",
      })
    );
  }
}

module.exports = handler;
module.exports.config = {
  api: {
    bodyParser: false,
  },
};
