# Compara a matriz de perfis (perfis.e2e.ts) da main atual SEM redesign x integração.
#   python comparar-perfis.py <pasta-mainref> <pasta-integ>
# Saída: por perfil x rota — acesso, ocorrências de "R$" e de "R$ 0,00", e (admin/financeiro) números que só aparecem de um lado.
import json, os, re, sys
from collections import Counter

A, B = sys.argv[1], sys.argv[2]
NUM = re.compile(r"-?\d{1,3}(?:\.\d{3})*(?:,\d+)?%?|-?\d+(?:,\d+)?%?")
NEG = "Você não tem permissão para acessar esta área."


def ler(d, f):
    p = os.path.join(d, f)
    if not os.path.exists(p):
        return None
    return json.load(open(p, encoding="utf-8"))["texto"].replace(" ", " ")


linhas = []
for f in sorted(set(os.listdir(A)) | set(os.listdir(B))):
    if not f.endswith(".json"):
        continue
    perfil, rota = f[:-5].split("__")
    ta, tb = ler(A, f), ler(B, f)
    if ta is None or tb is None:
        linhas.append((perfil, rota, "AUSENTE", "", "", ""))
        continue
    acc = ("negado" if NEG in ta else "ok") + "/" + ("negado" if NEG in tb else "ok")
    rs = f"{ta.count('R$')}/{tb.count('R$')}"
    zero = f"{ta.count('R$ 0,00')}/{tb.count('R$ 0,00')}"
    extra = ""
    if perfil in ("admin", "financeiro"):
        ca, cb = Counter(NUM.findall(ta)), Counter(NUM.findall(tb))
        so_a = sorted((ca - cb).elements())
        so_b = sorted((cb - ca).elements())
        extra = f"só main: {so_a[:40]} | só integ: {so_b[:40]}"
    linhas.append((perfil, rota, acc, rs, zero, extra))

print("perfil | rota | acesso main/integ | ocorrências R$ main/integ | 'R$ 0,00' main/integ | números (admin/financeiro)")
for l in linhas:
    print(" | ".join(l))
