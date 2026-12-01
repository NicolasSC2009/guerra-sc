import json, sys
cid_path, bandeiras_path, out_path, commit = sys.argv[1:5]
REPO = "https://github.com/StrategicProjects/flags-brasil"
cid = json.load(open(cid_path, encoding="utf-8"))
bd = {str(e["codigo"]): e for e in json.load(open(bandeiras_path, encoding="utf-8"))}
REJECT = {
    "4207304": "Arquivo do repositorio (Commons 'Bandeira do municipio de Imbituba (SC).png') e o brasao municipal, nao a bandeira. Descartado.",
    "4202909": "Arquivo do repositorio (Commons 'Flag of Brusque city (Santa Catarina).svg') mostra o brasao municipal sobre fundo branco, nao a bandeira. Descartado.",
}
out = []
for c in cid:
    e = bd.get(c["id"])
    base = {"cidade": c["nome"], "id": c["id"], "repositorio": REPO, "commit": commit}
    if c["id"] in REJECT:
        base.update({"status": "nao encontrada", "observacoes": REJECT[c["id"]]})
        out.append(base); continue
    if not e:
        base.update({"status": "nao encontrada", "observacoes": "Sem entrada em dados/bandeiras.json."})
        out.append(base); continue
    f = e.get("fonte", {})
    lic = f.get("licenca") or "nao declarada"
    obs = []
    if lic.startswith("CC BY-SA"):
        obs.append("EXIGE ATRIBUICAO E COMPARTILHAMENTO IGUAL (CC BY-SA 4.0): creditar autor e licenca; obras derivadas sob a mesma licenca.")
    if f.get("autor") and f.get("autor") != "não informado":
        obs.append(f"Autor declarado no repositorio: {f['autor']}.")
    else:
        obs.append("Autor nao informado no repositorio.")
    if "vetorizado" in e.get("extra", {}):
        pass
    if "Florian" in c["nome"]:
        obs.append("Nota do autor do SVG: 'nao 100% exato', pois nao foi encontrada informacao suficiente sobre a bandeira. Confirmar com a prefeitura antes de uso oficial.")
    if c["id"] == "4205456":
        obs.append("SVG vetorizado por Eloir a partir da prefeitura; proporcao 2:1, PNG com barras de transparencia.")
    if c["id"] == "4205407":
        pass
    if f.get("origem") == "Wikimedia Commons" and lic == "Public domain":
        obs.append("Licenca 'Public domain' conforme repositorio; nao conferida na pagina do Commons (dominio bloqueado pelo proxy).")
    arq = e.get("arquivo", "")
    base.update({
        "status": "encontrada",
        "arquivo_original": f"data/flags/original/{c['id']}.{arq.rsplit('.',1)[-1]}",
        "arquivo_png": f"data/flags/{c['id']}.png",
        "arquivo_origem_repo": arq,
        "url_origem": f.get("pagina"),
        "arquivo_commons": f.get("arquivo"),
        "autor": f.get("autor"),
        "licenca": lic,
        "licenca_url": f.get("licenca_url") or None,
        "observacoes": " ".join(obs),
    })
    out.append(base)
json.dump(out, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("encontradas", sum(1 for o in out if o["status"]=="encontrada"), "nao encontradas", sum(1 for o in out if o["status"]!="encontrada"))
