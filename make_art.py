# -*- coding: utf-8 -*-
"""生成 Q07 管理助手 App 图标与启动页：纯图形 + 系统字体精确渲染中文，杜绝 tofu 方框"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "resources")
os.makedirs(OUT, exist_ok=True)

DEEP = (10, 30, 78)       # 顶部深蓝
BRIGHT = (37, 99, 235)    # 底部主蓝 #2563EB
INK = (14, 52, 128)       # 卡片上的字色
ARIAL_BLACK = r"C:\Windows\Fonts\ariblk.ttf"
MSYH_BD = r"C:\Windows\Fonts\msyhbd.ttc"


def v_grad(w, h, c1, c2):
    im = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1) if h > 1 else 0
        d.line([(0, y), (w, y)], fill=(
            int(c1[0] + (c2[0] - c1[0]) * t),
            int(c1[1] + (c2[1] - c1[1]) * t),
            int(c1[2] + (c2[2] - c1[2]) * t),
        ))
    return im


def glow(w, h, cx, cy, r, color=(90, 150, 255), alpha=90):
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - r, cy - r * 0.9, cx + r, cy + r * 0.9], fill=color + (alpha,))
    return layer.filter(ImageFilter.GaussianBlur(max(40, int(r * 0.55))))


def make_logo(card_w, tilt=-7):
    """白卡 + Q7，返回按内容自适应的透明画布（含柔和投影，不会被裁）"""
    cw = int(card_w)
    ch = int(cw * 1.24)
    pad = int(cw * 0.30)                 # 旋转 + 投影余量（够大，阴影不会在画布边缘被截断）
    cvs = Image.new("RGBA", (cw + pad * 2, ch + pad * 2), (0, 0, 0, 0))
    d = ImageDraw.Draw(cvs)
    rad = int(cw * 0.135)
    bx, by = pad, pad
    d.rounded_rectangle([bx, by, bx + cw, by + ch], radius=rad, fill=(255, 255, 255, 255))

    fsize = int(cw * 0.38)
    font = ImageFont.truetype(ARIAL_BLACK, fsize)
    txt = "Q07"
    bb = d.textbbox((0, 0), txt, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    tx = bx + (cw - tw) / 2 - bb[0] + cw * 0.018
    ty = by + (ch - th) / 2 - bb[1] - ch * 0.02
    d.text((tx, ty), txt, font=font, fill=INK + (255,))
    lw = int(cw * 0.34)
    lh = max(3, int(cw * 0.025))
    ly = ty + bb[1] + th + ch * 0.07
    d.rounded_rectangle([bx + (cw - lw) / 2, ly, bx + (cw + lw) / 2, ly + lh],
                        radius=lh / 2, fill=(37, 99, 235, 255))

    # 扁平风格：只在卡片正下方加一层很淡的柔和落影
    sh = Image.new("RGBA", cvs.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rounded_rectangle([bx + cw * 0.02, by + ch * 0.03, bx + cw * 1.02, by + ch * 1.02],
                         radius=rad, fill=(3, 12, 40, 70))
    sh = sh.filter(ImageFilter.GaussianBlur(max(4, int(cw * 0.035))))

    out = Image.new("RGBA", cvs.size, (0, 0, 0, 0))
    # 不叠投影，保持纯扁平
    out.alpha_composite(cvs)
    return out.rotate(tilt, resample=Image.BICUBIC, expand=True)


def icon_1024():
    S = 1024
    bg = v_grad(S, S, (16, 44, 108), (46, 112, 236)).convert("RGBA")
    logo = make_logo(int(S * 0.50), tilt=0)
    bg.alpha_composite(logo, ((S - logo.size[0]) // 2, (S - logo.size[1]) // 2))
    out = bg.convert("RGB")
    out.save(os.path.join(OUT, "icon.png"), "PNG")
    return out


def splash_1242():
    W, H = 1242, 2688
    bg = v_grad(W, H, DEEP, BRIGHT).convert("RGBA")
    bg.alpha_composite(glow(W, H, W // 2, int(H * 0.42), int(W * 0.40), alpha=65))

    logo = make_logo(int(W * 0.29), tilt=0)
    cx, cy = W // 2, int(H * 0.42)
    bg.alpha_composite(logo, (cx - logo.size[0] // 2, cy - logo.size[1] // 2))

    d = ImageDraw.Draw(bg)
    font = ImageFont.truetype(MSYH_BD, 78)
    txt = "管理助手"
    gap = 16
    widths = [d.textlength(c_, font=font) for c_ in txt]
    total = sum(widths) + gap * (len(txt) - 1)
    x = cx - total / 2
    ty = cy + logo.size[1] // 2 + 18
    for c_, w_ in zip(txt, widths):
        d.text((x, ty), c_, font=font, fill=(255, 255, 255, 230))
        x += w_ + gap
    out = bg.convert("RGB")
    out.save(os.path.join(OUT, "splash.png"), "PNG")
    return out


if __name__ == "__main__":
    i = icon_1024()
    s = splash_1242()
    print("icon:", i.size, os.path.getsize(os.path.join(OUT, "icon.png")))
    print("splash:", s.size, os.path.getsize(os.path.join(OUT, "splash.png")))
