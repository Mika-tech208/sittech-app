// Fotos SINTÉTICAS para o armazenamento EM MEMÓRIA do gateway local (54323): para cada produto com imagem_path
// no banco isolado, grava um PNG gerado aqui (quadro com tom e listras — nenhuma foto real). Rodar depois de subir o gateway.
//   node e2e-previsao/fotos-sinteticas.mjs
import zlib from "node:zlib";
import fs from "node:fs";

const GW = process.env.E2E_GATEWAY || "http://127.0.0.1:54323";
const env = fs.readFileSync("C:/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local", "utf8");
const senha = env.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE=")).slice(16);

function crc32(b) { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; }
function chunk(tipo, dados) { const l = Buffer.alloc(4); l.writeUInt32BE(dados.length); const td = Buffer.concat([Buffer.from(tipo), dados]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function png(semente) {
  const W = 160, H = 160, cru = Buffer.alloc((W * 3 + 1) * H);
  const base = [180 + (semente * 37) % 60, 150 + (semente * 53) % 70, 90 + (semente * 29) % 80];
  for (let y = 0; y < H; y++) {
    cru[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) {
      const dentro = Math.abs(x - 80) < 18 + (semente % 3) * 6 && y > 24 && y < 136; // "peça" no centro
      const listra = dentro && (y % 14 < 4);
      const cor = dentro ? (listra ? [120, 96, 40] : base) : [232, 232, 226];
      cru.set(cor, y * (W * 3 + 1) + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(cru)), chunk("IEND", Buffer.alloc(0))]);
}

const tok = await (await fetch(`${GW}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin1@e2e.invalid", password: senha }) })).json();
const prods = await (await fetch(`${GW}/rest/v1/produtos?select=id,imagem_path&imagem_path=not.is.null`, { headers: { authorization: `Bearer ${tok.access_token}`, apikey: "local" } })).json();
let i = 0;
for (const p of prods) {
  const r = await fetch(`${GW}/storage/v1/object/produtos-imagens/${p.imagem_path}`, { method: "POST", headers: { "content-type": "image/png" }, body: png(i++) });
  if (!r.ok) throw new Error(`falha ${p.imagem_path}: ${r.status}`);
}
console.log(`fotos sintéticas gravadas: ${prods.length}`);
