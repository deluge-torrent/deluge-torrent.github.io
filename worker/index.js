import { connect } from "cloudflare:sockets";

const PORT_TEST_TIMEOUT_MS = 5000;

/**
 * Attempt a TCP connection to `hostname:port` and resolve true if the
 * handshake completes within `timeoutMs`, false otherwise.
 *
 * @param {string} hostname
 * @param {number} port
 * @param {ExecutionContext} ctx
 * @param {number} [timeoutMs]
 * @returns {Promise<boolean>}
 */
async function testTcpPort(hostname, port, ctx, timeoutMs = PORT_TEST_TIMEOUT_MS) {
  let socket;
  let timerId;
  try {
    socket = connect({ hostname, port }, { secureTransport: "off" });
    // Prevent an unhandled rejection if the timeout wins before socket.opened settles.
    socket.opened.catch(() => {});

    const timeout = new Promise((_, reject) => {
      timerId = setTimeout(() => reject(new Error("timeout")), timeoutMs);
    });

    await Promise.race([socket.opened, timeout]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timerId);
    if (socket) {
      ctx.waitUntil(socket.close().catch(() => {}));
    }
  }
}

/**
 * Parse and validate a TCP port query parameter.
 *
 * @param {string | null} rawPort
 * @returns {number | null}
 */
function parsePort(rawPort) {
  if (rawPort === null || !/^\d+$/.test(rawPort)) {
    return null;
  }
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return null;
  }
  return port;
}

export default {
  /**
   * @param {Request} request
   * @param {{ ASSETS: Fetcher }} env
   * @param {ExecutionContext} ctx
   * @returns {Promise<Response>}
   */
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/test_port.php" || url.pathname === "/test-port.php") {
      const port = parsePort(url.searchParams.get("port"));
      const host = request.headers.get("CF-Connecting-IP");
      const headers = {
        "Cache-Control": "no-store",
        "Content-Type":
          url.pathname === "/test-port.php"
            ? "text/html; charset=utf-8"
            : "text/plain; charset=utf-8",
      };

      // Match the original PHP scripts, which return an empty 200 if port is missing/non-numeric.
      if (port === null || !host) {
        return new Response("", { status: 200, headers });
      }

      const open = await testTcpPort(host, port, ctx);
      console.log(
        JSON.stringify({
          event: "port_test",
          path: url.pathname,
          port,
          open,
        }),
      );

      if (url.pathname === "/test-port.php") {
        const body = open
          ? `TCP port ${port} open on ${host}<br><br>Yay! :-)`
          : `TCP port ${port} closed on ${host}\n`;
        return new Response(body, { status: 200, headers });
      }

      return new Response(open ? "1" : "0", { status: 200, headers });
    }

    return env.ASSETS.fetch(request);
  },
};
