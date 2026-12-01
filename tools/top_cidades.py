import json, sys
src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src, encoding="utf-8"))
rows = [{"id": m["id"], "nome": m["nome"], "populacao": m["populacao"]} for m in d]
rows.sort(key=lambda r: -r["populacao"])
top = rows[:30]
ids = {r["id"] for r in top}
for nome in ["Içara", "Forquilhinha", "Araranguá"]:
    hit = [r for r in rows if r["nome"] == nome]
    if not hit:
        print("NAO ENCONTRADO:", nome, file=sys.stderr); continue
    if hit[0]["id"] not in ids:
        top.append(hit[0]); ids.add(hit[0]["id"])
json.dump(top, open(dst, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
for i, r in enumerate(top, 1): print(i, r["id"], r["nome"], r["populacao"])
print("total", len(top))
