import net from "node:net";
const preferred = Number(process.argv[2]);
function probe(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(null));
    server.listen(port, "127.0.0.1", () => {
      const p = server.address().port;
      server.close(() => resolve(p));
    });
  });
}
console.log((await probe(preferred)) ?? (await probe(0)));
