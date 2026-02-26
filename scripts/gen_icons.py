#!/usr/bin/env python3
"""Generate PWA icons for Taipan!"""

import struct, zlib, os

def create_icon_png(size, outpath):
    bg = (10, 10, 10)
    fg = (51, 255, 51)
    border_color = (13, 77, 13)
    pixels = []
    border = 2 if size < 256 else 4

    for y in range(size):
        row = []
        ny = y / size
        for x in range(size):
            nx = x / size
            if x < border or x >= size - border or y < border or y >= size - border:
                pixel = border_color
            elif 0.15 <= ny <= 0.25 and 0.2 <= nx <= 0.55:
                pixel = fg
            elif 0.25 <= ny <= 0.7 and 0.33 <= nx <= 0.42:
                pixel = fg
            elif 0.15 <= ny <= 0.55 and 0.6 <= nx <= 0.69:
                pixel = fg
            elif 0.62 <= ny <= 0.7 and 0.6 <= nx <= 0.69:
                pixel = fg
            else:
                pixel = bg
            row.append(pixel)
        pixels.append(row)

    def chunk(ctype, data):
        c = ctype + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)

    header = b'\x89PNG\r\n\x1a\n'
    ihdr = chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0))
    raw = b''
    for row in pixels:
        raw += b'\x00'
        for r, g, b in row:
            raw += struct.pack('BBB', r, g, b)
    idat = chunk(b'IDAT', zlib.compress(raw, 9))
    iend = chunk(b'IEND', b'')

    with open(outpath, 'wb') as f:
        f.write(header + ihdr + idat + iend)
    print(f"  {outpath} ({size}x{size})")

if __name__ == '__main__':
    base = os.path.join(os.path.dirname(__file__), '..', 'icons')
    os.makedirs(base, exist_ok=True)
    print("Generating icons:")
    create_icon_png(192, os.path.join(base, 'icon-192.png'))
    create_icon_png(512, os.path.join(base, 'icon-512.png'))
    create_icon_png(180, os.path.join(base, 'apple-touch-icon.png'))
    print("Done.")
