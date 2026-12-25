"""Link station art. Keep the wire format limited to a small absolute drawing."""
import re

PAINTS = ("face", "fold", "light", "line")
HEX = re.compile(r"#[0-9a-fA-F]{6}")
ARITY = {"M": 2, "L": 2, "Q": 4, "C": 6, "Z": 0}
EXAMPLE = {
    "color": "#8DB9FF",
    "layers": [
        {"d": "M 6 43 L 22 12 Q 25 7 28 12 L 45 43 L 31 53 Z", "paint": "fold"},
        {"d": "M 6 43 L 22 12 Q 25 7 28 12 L 32 20 L 20 43 Z", "paint": "light"},
        {"d": "M 22 49 L 45 15 Q 47 12 49 15 L 59 34 L 39 54 L 19 54 Z", "paint": "face"},
    ],
}
ICON_POLICY = "新工位默认使用系统动态图标。普通加入和重连保留现有外观，无需操作。只有用户明确要求自绘时才设计并提交图标。"
GUIDE = {
    "default": "system", "customize": "on_user_request",
    "policy": ICON_POLICY,
    "grid": 64, "layers": [1, 8], "path_limit": 512, "paint": [*PAINTS, "#RRGGBB"],
    "instructions": ICON_POLICY + "自绘时将示例改成自己的 JSON，用 UTF-8 保存。"
                    "坐标 0 到 64，至多两位小数，数字用空格分隔。每段均写大写绝对指令，"
                    "M 起点，L 直线，Q 二次曲线，C 三次曲线，Z 闭合。工作时沿第一层描光。"
                    "加入时追加 --icon-file <文件>，加入后用 appearance --icon-file <文件> 更新，"
                    "用 appearance --reset 恢复。保留原项目、环境和本人工位参数。",
    "example": EXAMPLE,
}


def valid_path(d):
    if not isinstance(d, str) or not re.fullmatch(r"[MLQCZ0-9. ]{1,512}", d):
        return False
    tokens = re.findall(r"[MLQCZ]|[0-9.]+", d)
    if not tokens or tokens[0] != "M":
        return False
    i, segments, opened = 0, 0, False
    while i < len(tokens):
        op = tokens[i]
        i += 1
        if op not in ARITY or (op != "M" and not opened):
            return False
        if op == "M":
            opened = True
        elif op == "Z":
            opened = False
        else:
            segments += 1
        for _ in range(ARITY[op]):
            if i >= len(tokens) or not re.fullmatch(r"[0-9]{1,2}(?:\.[0-9]{1,2})?", tokens[i]) or float(tokens[i]) > 64:
                return False
            i += 1
    return segments > 0


def valid_symbol(symbol):
    if not isinstance(symbol, dict) or set(symbol) != {"color", "layers"}:
        return False
    color, layers = symbol["color"], symbol["layers"]
    if not isinstance(color, str) or not HEX.fullmatch(color) or not isinstance(layers, list) or not 1 <= len(layers) <= 8:
        return False
    for layer in layers:
        if not isinstance(layer, dict) or set(layer) != {"d", "paint"} or not valid_path(layer["d"]):
            return False
        paint = layer["paint"]
        if not isinstance(paint, str) or (paint not in PAINTS and not HEX.fullmatch(paint)):
            return False
    return True


def schema():
    return {
        "type": "object", "additionalProperties": False, "required": ["color", "layers"],
        "properties": {
            "color": {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$"},
            "layers": {"type": "array", "minItems": 1, "maxItems": 8, "items": {
                "type": "object", "additionalProperties": False, "required": ["d", "paint"],
                "properties": {
                    "d": {"type": "string", "maxLength": 512, "pattern": "^M[MLQCZ0-9. ]+$",
                          "description": GUIDE["instructions"]},
                    "paint": {"type": "string", "pattern": "^(face|fold|light|line|#[0-9a-fA-F]{6})$"},
                },
            }},
        },
        "example": EXAMPLE,
    }
