from PIL import Image, ImageDraw, ImageFont, ImageFilter
import os, glob

OUT = r'C:\Users\gu214\Deepseek\3d-mart-simulator\store-assets'
os.makedirs(OUT, exist_ok=True)
FONT_BD = r'C:\Windows\Fonts\malgunbd.ttf'
FONT_RG = r'C:\Windows\Fonts\malgun.ttf'
if not os.path.exists(FONT_BD):
    FONT_BD = r'C:\Windows\Fonts\arialbd.ttf'
    FONT_RG = r'C:\Windows\Fonts\arial.ttf'

def font(size, bold=True):
    return ImageFont.truetype(FONT_BD if bold else FONT_RG, size)

def gradient(w, h, c1, c2):
    img = Image.new('RGB', (w, h), c1)
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img

def rounded_icon(size, title, sub, c1, c2):
    img = gradient(size, size, c1, c2).convert('RGBA')
    d = ImageDraw.Draw(img)
    # decorative circles
    d.ellipse((size*0.55, -size*0.2, size*1.25, size*0.5), fill=(255,255,255,28))
    d.ellipse((-size*0.25, size*0.6, size*0.45, size*1.3), fill=(255,255,255,22))
    d.rounded_rectangle((size*0.12, size*0.30, size*0.88, size*0.78), radius=size*0.08, fill=(15,23,42,235))
    d.rounded_rectangle((size*0.16, size*0.24, size*0.84, size*0.36), radius=size*0.04, fill=(255,255,255,240))
    f1 = font(int(size*0.17))
    f2 = font(int(size*0.075), False)
    tw = d.textlength(title, font=f1)
    d.text(((size-tw)/2, size*0.42), title, font=f1, fill=(255,255,255))
    tw2 = d.textlength(sub, font=f2)
    d.text(((size-tw2)/2, size*0.62), sub, font=f2, fill=(125,211,252))
    # rounded mask
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size, size), radius=size*0.22, fill=255)
    out = Image.new('RGBA', (size, size), (0,0,0,0))
    out.paste(img, (0,0), mask)
    return out

def feature(title, sub, screenshot, c1, c2, outname, crop_box=None):
    W, H = 1024, 500
    img = gradient(W, H, c1, c2).convert('RGBA')
    d = ImageDraw.Draw(img)
    d.ellipse((650, -160, 1200, 380), fill=(255,255,255,22))
    d.ellipse((-160, 300, 360, 760), fill=(255,255,255,16))
    d.text((64, 96), title, font=font(74), fill=(255,255,255))
    d.text((68, 200), sub, font=font(28, False), fill=(226,232,240))
    d.rounded_rectangle((64, 270, 500, 274), radius=2, fill=(125,211,252))
    d.text((68, 306), 'dltnch@gmail.com', font=font(20, False), fill=(148,163,184))
    if screenshot and os.path.exists(screenshot):
        shot = Image.open(screenshot).convert('RGB')
        if crop_box:
            shot = shot.crop(crop_box)
        # fit right panel
        maxw, maxh = 520, 430
        shot.thumbnail((maxw, maxh), Image.LANCZOS)
        # rounded corners
        mask = Image.new('L', shot.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, shot.size[0], shot.size[1]), radius=26, fill=255)
        x = W - shot.size[0] - 28
        y = (H - shot.size[1]) // 2
        img.paste(shot, (x, y), mask)
        # shadow-ish border
        d.rounded_rectangle((x-3, y-3, x+shot.size[0]+3, y+shot.size[1]+3), radius=28, outline=(255,255,255,90), width=3)
    img.convert('RGB').save(os.path.join(OUT, outname), quality=95)

# 3D Mart icon & feature
icon = rounded_icon(512, '3D MART', 'SIMULATOR', (37, 99, 235), (56, 189, 248))
icon.save(os.path.join(OUT, 'mart-icon-512.png'))
feature('3D 마트 시뮬레이터', '진열대를 채우고 계산대를 지키는 7일 운영 시뮬레이션',
        r'C:\Users\gu214\Deepseek\3d-mart-simulator\game_start.png', (15, 23, 42), (30, 64, 175), 'mart-feature-1024x500.png',
        crop_box=(0, 0, 1280, 800))

# Gongmo Note icon & feature
icon2 = rounded_icon(512, '공모주', 'NOTE', (15, 23, 42), (37, 99, 235))
icon2.save(os.path.join(OUT, 'gongmo-icon-512.png'))
shot = glob.glob(r'C:\Users\gu214\OneDrive\바탕 화면\청약노트\결과물\실행_1.7.0\1.7.0_01_*.png')[0]
feature('공모주노트', '공모주 청약 일정과 마감 알림을 한눈에',
        shot, (15, 23, 42), (37, 99, 235), 'gongmo-feature-1024x500.png')
print('done', os.listdir(OUT))
