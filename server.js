// Production entry point. adapter-node assumes HTTPS unless told otherwise,
// which breaks sign-in and forms on a first run at http://host:3000. Behind a
// TLS proxy, the proxy's X-Forwarded-Proto wins; without one, the real scheme
// of the connection is used.
import http from 'node:http';

// Read by the handler when it loads, so set before importing it.
process.env.PROTOCOL_HEADER ||= 'x-forwarded-proto';
const { handler } = await import('./build/handler.js');

const server = http.createServer((req, res) => {
	if (!req.headers['x-forwarded-proto']) {
		req.headers['x-forwarded-proto'] = req.socket.encrypted ? 'https' : 'http';
	}
	handler(req, res, () => {
		res.statusCode = 404;
		res.end('Not found');
	});
});

const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';
server.listen(port, host, () => console.log(`Memoria listening on http://${host}:${port}`));

const stop = () => {
	server.close(() => process.exit(0));
	setTimeout(() => process.exit(0), 10_000).unref();
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
