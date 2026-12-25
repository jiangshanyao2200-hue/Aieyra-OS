"""Build review sheets and an evidence index from completed settings runs."""
import argparse
import csv
import json
from pathlib import Path
import shutil

from PIL import Image, ImageDraw, ImageFont, ImageOps


def tested(panel, item, results):
    page, group, i = panel["page"], item["group"], item["id"]
    if "account" in results and i in ("aieyra-login","aieyra-logout","aieyra-sync"):
        return "account"
    if "options" in results:
        if i in ("background-random","look-theme-remove") or item["label"].startswith("随机时间") or item["label"]=="实景预览":
            return "options"
        if page in ("providers","prompts") and "glass-select" in item["classes"].split():
            return "options"
    if "branches" in results:
        if page == "profile" and item["type"] == "number":
            return "branches"
        if page == "connection" and item["label"] in ("供应商", "Aieyra API"):
            return "branches"
        if page == "requests" and (i in ("request-prev","request-next") or item["label"].startswith("第 ")):
            return "branches"
        if page == "prompts" and (i in ("prompt-rebase","dynamic-rebase","dynamic-scope","dynamic-entry","dynamic-history","dynamic-remove","dynamic-restore") or item["label"]=="查看已保存的协约"):
            return "branches"
    if page == "appearance" and "appearance" in results:
        if i.startswith("look-tab-") or i in ("look-save", "look-reset"):
            return "appearance"
        if group or item["tag"] == "select" or item["label"].split("：")[0] in ("状态", "思考", "扩散", "工作", "名字", "内圈"):
            return "appearance"
    if page == "profile":
        if "media" in results and i in ("background-clear","background-choose","background-custom","avatar-user-source","avatar-eyra-source"):
            return "media"
        if "actions" in results and (i in ("display-name","eyra-display-name","save-profile","background-blur","background-opacity","chat-blur","chat-opacity") or item["label"] in ("冷白","红","绿","蓝","紫")):
            return "actions"
    if page == "requests" and "actions" in results and (item["label"] in ("3天","7天","全部","Aieyra OS","账号全部") or i in ("request-prev","request-next","request-reload")):
        return "actions"
    if page == "prompts" and "actions" in results and (i in ("fixed-tab","dynamic-tab","prompt-editor","save-prompt","restore-prompt","dynamic-text","dynamic-entry","dynamic-reload","dynamic-save") or item["tag"]=="summary" and item["label"]=="条目与版本"):
        return "actions"
    if page == "providers" and "models" in results and i in ("provider-preset","provider-name","provider-url","api-key","provider-add-submit"):
        return "models"
    if page in ("aieyra","providers","connection") and "actions" in results and (item["label"]=="保存" or item["label"].startswith("清空")):
        return "actions"
    return ""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("runs", nargs="+", type=Path)
    args = parser.parse_args()
    out = args.output.resolve()
    out.mkdir(parents=True, exist_ok=True)
    results = {}
    for run in args.runs:
        source, = run.glob("aieyra-foreground-*/settings-controls/matrix.json")
        data = json.loads(source.read_text(encoding="utf-8"))
        if not data["passed"]:
            raise RuntimeError(str(source))
        kind = ("windows" if data["part"] == "inventory" else data["part"]) if data["capture"] == "window" else data["part"]
        dst = out / kind
        dst.mkdir(exist_ok=True)
        for file in source.parent.iterdir():
            if file.name == "matrix.json" or file.suffix == ".png":
                shutil.copy2(file, dst / file.name)
        results[kind] = data
    windows = results["windows"]["panels"]
    if "connection-inventory" in results:
        patch = results["connection-inventory"]
        assert patch["capture"]=="window" and len(patch["panels"])==4 and all(p["page"]=="connection" for p in patch["panels"])
        by_form={p["form"]:p for p in patch["panels"]}
        for i,p in enumerate(windows):
            if p["page"]!="connection":
                continue
            new=by_form[p["form"]]
            windows[i]=new
            shutil.copy2(out/"connection-inventory"/new["shot"],out/"windows"/new["shot"])
        (out/"windows/matrix.json").write_text(json.dumps(results["windows"],ensure_ascii=False,indent=2),encoding="utf-8")
    forms = list(dict.fromkeys(p["form"] for p in windows))
    states = list(dict.fromkeys((p["page"],p["secondary"]) for p in windows))
    assert len(states) == 11 and len(forms) == 4 and len(windows) == 44
    sheets = out / "sheets"
    sheets.mkdir(exist_ok=True)
    font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 20)
    for page, secondary in states:
        key = secondary or page
        sheet = Image.new("RGB", (1664, 1024), "#202326")
        draw = ImageDraw.Draw(sheet)
        for idx, form in enumerate(forms):
            row, = [p for p in windows if (p["page"],p["secondary"],p["form"]) == (page,secondary,form)]
            file = out / "windows" / row["shot"]
            with Image.open(file) as full:
                pic = ImageOps.contain(full.convert("RGB"), (820,462))
            x,y = (idx%2)*832, (idx//2)*512
            sheet.paste(pic,(x+6+(820-pic.width)//2,y+40))
            draw.text((x+8,y+5),form+"  "+key,fill="#f3f3f3",font=font)
        sheet.save(sheets/(key+".jpg"),quality=92)
    report = {"screenshots":len(windows),"sheets":[s or p for p,s in states],
              "actions":{k:len(r["actions"]) for k,r in results.items() if r["actions"]},
              "capture":results["windows"]["capture"],"forms":forms}
    with (out/"二级操作.csv").open("w",newline="",encoding="utf-8-sig") as file:
        writer=csv.writer(file)
        writer.writerow(["窗口","场景","操作","原件中的操作序号","操作原件","截图"])
        for kind,data in results.items():
            for index,action in enumerate(data["actions"]):
                result=action.get("result")
                shot=result.get("shot") if isinstance(result,dict) else None
                if shot and not (out/kind/shot).is_file():
                    raise FileNotFoundError(shot)
                label=action.get("control") or action.get("target") or action.get("operation") or action.get("tab") or action.get("name") or action.get("group")
                if not label:
                    raise ValueError(f"Missing label in {kind} action {index+1}")
                writer.writerow([action["form"],kind,label,
                                 index+1,kind+"/matrix.json",kind+"/"+shot if shot else ""])
    (out/"summary.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    with (out/"控件矩阵.csv").open("w",newline="",encoding="utf-8-sig") as file:
        writer=csv.writer(file)
        writer.writerow(["窗口","页面","二级状态","控件","字段","类型","名称","是否显示","是否可用","可复核结果","操作原件","系统截图"])
        for panel in windows:
            for item in panel["controls"]:
                link=tested(panel,item,results)
                status="已实测" if link else "未逐项操作" if item["visible"] else "条件性控件待核"
                if link=="account" and item["id"] in ("aieyra-logout","aieyra-sync"):
                    status="本地账号样本已实测"
                if item["id"] in ("request-prev","request-next") and link=="actions":
                    status="空页禁用已验，翻页待验"
                writer.writerow([panel["form"],panel["page"],panel["secondary"],item["id"],item["group"],item["type"] or item["tag"],
                                 item["label"],item["visible"],item["enabled"],status,link+"/matrix.json" if link else "","windows/"+panel["shot"]])
    print(json.dumps(report,ensure_ascii=True))


if __name__ == "__main__":
    main()
