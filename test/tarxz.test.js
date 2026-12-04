const assert = require("node:assert/strict");
const { mkdtemp, readFile, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const test = require("node:test");
const decompressTarxz = require("@hola.org/decompress-tarxz");
const decompressBzip2 = require("decompress-bzip2");
const decompressTar = require("decompress-tar");
const decompressTarbz2 = require("decompress-tarbz2");
const decompressTargz = require("decompress-targz");
const decompressUnzip = require("decompress-unzip");

const archive = Buffer.from(
  "/Td6WFoAAATm1rRGAgAhARYAAAB0L+Wj4Cf/AHBdADcbyLBT1zzEzho+SWMMK/0erY2l91MQZIMuqoynQeUcrlt/PEsHW1Ou3z2TtRViJGL+KPObkKUZg9IMQd8x2PZYKx4osQV/lqs8RNAR7xUrlsQuZvqXmIKXXhhBCSMNPsSNfQ6WEDo7qxNBNiV94AAAlDsPhs3RJlMAAYwBgFAAAEWxohaxxGf7AgAAAAAEWVo=",
  "base64"
);

test("extracts a node binary from a tar.xz archive", async () => {
  const { default: decompress } = await import("@xhmikosr/decompress");
  const files = await decompress(archive, {
    plugins: [decompressTarxz()],
    filter: (file) => file.path.endsWith("/bin/node"),
  });
  assert.equal(files.length, 1);
  assert.equal(files[0].path, "node-v-test/bin/node");
  assert.equal(files[0].data.toString(), "test binary\n");
  assert.equal(files[0].mode & 0o777, 0o755);
});

test("ignores non-XZ input", async () => {
  assert.deepEqual(await decompressTarxz()(Buffer.from("not an archive")), []);
});

test("extracts supported archive formats to disk", async (t) => {
  const { default: decompress } = await import("@xhmikosr/decompress");
  const directory = await mkdtemp(path.join(tmpdir(), "download-node-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const fixtures = [
    [archive, "node"],
    [Buffer.from("H4sIAAAAAAACA+3RMQrCQBAF0K09RS4QsosunidiijQrJKvg7d3YCNYiiO81f2aaKX65nKf+1tdprcNpLkNpe/iw2BxzfmbznjGmw2ve7inlfQxdDF9wXeu4tPfhP23Fd634cbnvAgAAAAAAAAAAAD/jATmfBOMAKAAA", "base64"), "node"],
    [Buffer.from("QlpoOTFBWSZTWV435zEAAHf9gMqQAQBAAu6AAAR2IZ8gCAggAHUNEjQaA0HpNNqekElEHqBo0AA0fa2j0IGnQhE3MWI2UUoEOCTzyVz+4to5DGCCOIOj3sZmjyhBMlFA8UCi6eAUcBmKrVP6JJB+LuSKcKEgvG/OYg==", "base64"), "node"],
    [Buffer.from("UEsDBBQAAAAIAHJyhF0BRUrrDgAAAAwAAAAUAAAAbm9kZS12LXRlc3Qvbm9kZS5leGUrSS0uUUjKzEssquQCAFBLAQIUAxQAAAAIAHJyhF0BRUrrDgAAAAwAAAAUAAAAAAAAAAAAAACAAQAAAABub2RlLXYtdGVzdC9ub2RlLmV4ZVBLBQYAAAAAAQABAEIAAABAAAAAAAA=", "base64"), "node.exe"],
  ];

  for (const [index, [input, name]] of fixtures.entries()) {
    const output = path.join(directory, String(index));
    await decompress(input, output, {
      plugins: [decompressBzip2(), decompressTar(), decompressTarbz2(), decompressTargz(), decompressTarxz(), decompressUnzip()],
      filter: (file) => typeof file.path === "string" && (path.basename(file.path) === "node.exe" || (path.basename(file.path) === "node" && path.basename(path.dirname(file.path)) === "bin")),
      map: (file) => {
        file.path = path.join(file.path.split(path.sep)[0], path.basename(file.path));
        return file;
      },
    });
    assert.equal(await readFile(path.join(output, "node-v-test", name), "utf8"), "test binary\n");
  }
});

test("rejects hardlinks that target files outside the output directory", async (t) => {
  const { default: decompress } = await import("@xhmikosr/decompress");
  const directory = await mkdtemp(path.join(tmpdir(), "download-node-test-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const entry = { type: "link", path: "node", linkname: "../outside", mode: 0o644, mtime: new Date() };
  await assert.rejects(decompress(Buffer.alloc(0), directory, { plugins: [async () => [entry]] }), /outside the output directory/);
});
