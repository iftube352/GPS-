# -*- coding: utf-8 -*-
"""
GPS Chambai v1.6.0 — Complete Bilingual (English + Urdu) User Manual & App Blueprint PDF Generator
Generates pure-vector A4 PDF using Cairo + Pango + HarfBuzz (Noto Sans, Noto Naskh Arabic, Noto Nastaliq Urdu, JetBrains Mono).
Outputs to:
  - /GPS_Chambai_Complete_Manual_User_Guide.pdf
  - /My Download/GPS_Chambai_Complete_Manual_User_Guide.pdf
"""

import os
import sys
import ctypes
import shutil
import importlib.util
from datetime import datetime, timezone

# Load shared libraries for PangoCairo vector PDF rendering
cairo = ctypes.CDLL("libcairo.so.2")
pango = ctypes.CDLL("libpango-1.0.so.0")
pangocairo = ctypes.CDLL("libpangocairo-1.0.so.0")
gobject = ctypes.CDLL("libgobject-2.0.so.0")

# Declare strict argtypes/restypes
cairo.cairo_pdf_surface_create.argtypes = [ctypes.c_char_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_pdf_surface_create.restype = ctypes.c_void_p
cairo.cairo_create.argtypes = [ctypes.c_void_p]
cairo.cairo_create.restype = ctypes.c_void_p
cairo.cairo_destroy.argtypes = [ctypes.c_void_p]
cairo.cairo_surface_destroy.argtypes = [ctypes.c_void_p]
cairo.cairo_show_page.argtypes = [ctypes.c_void_p]
cairo.cairo_save.argtypes = [ctypes.c_void_p]
cairo.cairo_restore.argtypes = [ctypes.c_void_p]
cairo.cairo_paint.argtypes = [ctypes.c_void_p]
cairo.cairo_surface_finish.argtypes = [ctypes.c_void_p]
cairo.cairo_translate.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_scale.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_image_surface_create.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int]
cairo.cairo_image_surface_create.restype = ctypes.c_void_p
cairo.cairo_surface_set_mime_data.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_char_p, ctypes.c_ulong, ctypes.c_void_p, ctypes.c_void_p]
cairo.cairo_surface_set_mime_data.restype = ctypes.c_int
cairo.cairo_set_source_surface.argtypes = [ctypes.c_void_p, ctypes.c_void_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_set_source_rgb.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_set_source_rgba.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_set_line_width.argtypes = [ctypes.c_void_p, ctypes.c_double]
cairo.cairo_move_to.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_line_to.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double]
cairo.cairo_rectangle.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_arc.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_new_sub_path.argtypes = [ctypes.c_void_p]
cairo.cairo_close_path.argtypes = [ctypes.c_void_p]
cairo.cairo_fill.argtypes = [ctypes.c_void_p]
cairo.cairo_fill_preserve.argtypes = [ctypes.c_void_p]
cairo.cairo_stroke.argtypes = [ctypes.c_void_p]
cairo.cairo_pattern_create_linear.argtypes = [ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_pattern_create_linear.restype = ctypes.c_void_p
cairo.cairo_pattern_add_color_stop_rgb.argtypes = [ctypes.c_void_p, ctypes.c_double, ctypes.c_double, ctypes.c_double, ctypes.c_double]
cairo.cairo_set_source.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
cairo.cairo_pattern_destroy.argtypes = [ctypes.c_void_p]

pangocairo.pango_cairo_create_layout.argtypes = [ctypes.c_void_p]
pangocairo.pango_cairo_create_layout.restype = ctypes.c_void_p
pangocairo.pango_cairo_show_layout.argtypes = [ctypes.c_void_p, ctypes.c_void_p]

pango.pango_font_description_from_string.argtypes = [ctypes.c_char_p]
pango.pango_font_description_from_string.restype = ctypes.c_void_p
pango.pango_font_description_free.argtypes = [ctypes.c_void_p]
pango.pango_layout_set_font_description.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
pango.pango_layout_set_text.argtypes = [ctypes.c_void_p, ctypes.c_char_p, ctypes.c_int]
pango.pango_layout_set_width.argtypes = [ctypes.c_void_p, ctypes.c_int]
pango.pango_layout_set_alignment.argtypes = [ctypes.c_void_p, ctypes.c_int]
pango.pango_layout_set_wrap.argtypes = [ctypes.c_void_p, ctypes.c_int]
pango.pango_layout_set_spacing.argtypes = [ctypes.c_void_p, ctypes.c_int]
pango.pango_layout_set_auto_dir.argtypes = [ctypes.c_void_p, ctypes.c_int]
pango.pango_layout_get_pixel_size.argtypes = [ctypes.c_void_p, ctypes.POINTER(ctypes.c_int), ctypes.POINTER(ctypes.c_int)]
gobject.g_object_unref.argtypes = [ctypes.c_void_p]

PANGO_SCALE = 1024
ALIGN_LEFT = 0
ALIGN_CENTER = 1
ALIGN_RIGHT = 2
WRAP_WORD_CHAR = 2

PAGE_W = 595.28  # A4 Portrait width in pt
PAGE_H = 841.89  # A4 Portrait height in pt
MARGIN = 28.0
CONTENT_W = PAGE_W - 2 * MARGIN


def hex_to_rgb(hex_str: str):
    h = hex_str.lstrip("#")
    if len(h) == 3:
        h = "".join(c * 2 for c in h)
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


class PdfCanvas:
    def __init__(self, output_path: str):
        self.output_path = output_path
        self.surface = cairo.cairo_pdf_surface_create(output_path.encode("utf-8"), PAGE_W, PAGE_H)
        self.cr = cairo.cairo_create(self.surface)
        self.page_num = 1
        self._font_cache = {}
        self._jpeg_buffers = []

    def _get_font(self, font_desc: str):
        if font_desc not in self._font_cache:
            self._font_cache[font_desc] = pango.pango_font_description_from_string(font_desc.encode("utf-8"))
        return self._font_cache[font_desc]

    def set_rgb(self, hex_color: str, alpha: float = 1.0):
        r, g, b = hex_to_rgb(hex_color)
        if alpha >= 0.999:
            cairo.cairo_set_source_rgb(self.cr, r, g, b)
        else:
            cairo.cairo_set_source_rgba(self.cr, r, g, b, alpha)

    def rounded_rect_path(self, x: float, y: float, w: float, h: float, r: float):
        import math
        r = min(r, w / 2.0, h / 2.0)
        cairo.cairo_new_sub_path(self.cr)
        cairo.cairo_arc(self.cr, x + w - r, y + r, r, -math.pi / 2.0, 0.0)
        cairo.cairo_arc(self.cr, x + w - r, y + h - r, r, 0.0, math.pi / 2.0)
        cairo.cairo_arc(self.cr, x + r, y + h - r, r, math.pi / 2.0, math.pi)
        cairo.cairo_arc(self.cr, x + r, y + r, r, math.pi, 3.0 * math.pi / 2.0)
        cairo.cairo_close_path(self.cr)

    def fill_rounded_rect(self, x: float, y: float, w: float, h: float, r: float, fill_hex: str, stroke_hex: str = None, stroke_w: float = 0.8, alpha: float = 1.0):
        self.rounded_rect_path(x, y, w, h, r)
        self.set_rgb(fill_hex, alpha)
        if stroke_hex:
            cairo.cairo_fill_preserve(self.cr)
            self.set_rgb(stroke_hex)
            cairo.cairo_set_line_width(self.cr, stroke_w)
            cairo.cairo_stroke(self.cr)
        else:
            cairo.cairo_fill(self.cr)

    def gradient_rounded_rect(self, x: float, y: float, w: float, h: float, r: float, hex1: str, hex2: str):
        pat = cairo.cairo_pattern_create_linear(x, y, x + w, y + h)
        r1, g1, b1 = hex_to_rgb(hex1)
        r2, g2, b2 = hex_to_rgb(hex2)
        cairo.cairo_pattern_add_color_stop_rgb(pat, 0.0, r1, g1, b1)
        cairo.cairo_pattern_add_color_stop_rgb(pat, 1.0, r2, g2, b2)
        self.rounded_rect_path(x, y, w, h, r)
        cairo.cairo_set_source(self.cr, pat)
        cairo.cairo_fill(self.cr)
        cairo.cairo_pattern_destroy(pat)

    def line(self, x1: float, y1: float, x2: float, y2: float, color_hex: str = "#CBD5E1", lw: float = 0.7):
        self.set_rgb(color_hex)
        cairo.cairo_set_line_width(self.cr, lw)
        cairo.cairo_move_to(self.cr, x1, y1)
        cairo.cairo_line_to(self.cr, x2, y2)
        cairo.cairo_stroke(self.cr)

    def measure_text(self, text: str, font_desc: str, width: float = None, spacing_pt: float = 1.5, align: int = ALIGN_LEFT):
        layout = pangocairo.pango_cairo_create_layout(self.cr)
        pango.pango_layout_set_font_description(layout, self._get_font(font_desc))
        pango.pango_layout_set_auto_dir(layout, 1)
        pango.pango_layout_set_wrap(layout, WRAP_WORD_CHAR)
        pango.pango_layout_set_alignment(layout, align)
        pango.pango_layout_set_spacing(layout, int(spacing_pt * PANGO_SCALE))
        if width is not None:
            pango.pango_layout_set_width(layout, int(width * PANGO_SCALE))
        pango.pango_layout_set_text(layout, text.encode("utf-8"), -1)
        w, h = ctypes.c_int(), ctypes.c_int()
        pango.pango_layout_get_pixel_size(layout, ctypes.byref(w), ctypes.byref(h))
        gobject.g_object_unref(layout)
        return w.value, h.value

    def draw_text(self, text: str, x: float, y: float, font_desc: str = "Noto Sans 9", color_hex: str = "#0F172A", width: float = None, align: int = ALIGN_LEFT, spacing_pt: float = 1.5):
        layout = pangocairo.pango_cairo_create_layout(self.cr)
        pango.pango_layout_set_font_description(layout, self._get_font(font_desc))
        pango.pango_layout_set_auto_dir(layout, 1)
        pango.pango_layout_set_wrap(layout, WRAP_WORD_CHAR)
        pango.pango_layout_set_alignment(layout, align)
        pango.pango_layout_set_spacing(layout, int(spacing_pt * PANGO_SCALE))
        if width is not None:
            pango.pango_layout_set_width(layout, int(width * PANGO_SCALE))
        pango.pango_layout_set_text(layout, text.encode("utf-8"), -1)
        w, h = ctypes.c_int(), ctypes.c_int()
        pango.pango_layout_get_pixel_size(layout, ctypes.byref(w), ctypes.byref(h))
        self.set_rgb(color_hex)
        cairo.cairo_move_to(self.cr, x, y)
        pangocairo.pango_cairo_show_layout(self.cr, layout)
        gobject.g_object_unref(layout)
        return w.value, h.value

    def draw_badge(self, text: str, x: float, y: float, bg_hex: str, fg_hex: str = "#FFFFFF", font_desc: str = "Noto Sans Bold 7.5", pad_x: float = 6.0, pad_y: float = 2.5):
        tw, th = self.measure_text(text, font_desc)
        bw = tw + pad_x * 2
        bh = th + pad_y * 2
        self.fill_rounded_rect(x, y, bw, bh, 4.0, bg_hex)
        self.draw_text(text, x + pad_x, y + pad_y, font_desc, fg_hex)
        return bw, bh

    def draw_jpeg_screenshot(self, jpg_path: str, img_w_px: int, img_h_px: int, x: float, y: float, target_w: float, target_h: float):
        if not os.path.exists(jpg_path):
            return
        with open(jpg_path, "rb") as fp:
            jpg_bytes = fp.read()
        c_buf = ctypes.create_string_buffer(jpg_bytes, len(jpg_bytes))
        self._jpeg_buffers.append(c_buf)
        img_surf = cairo.cairo_image_surface_create(1, int(img_w_px), int(img_h_px))  # CAIRO_FORMAT_RGB24 = 1
        cairo.cairo_surface_set_mime_data(img_surf, b"image/jpeg", c_buf, len(jpg_bytes), None, None)
        sx = target_w / float(img_w_px)
        sy = target_h / float(img_h_px)
        cairo.cairo_save(self.cr)
        cairo.cairo_translate(self.cr, float(x), float(y))
        cairo.cairo_scale(self.cr, sx, sy)
        cairo.cairo_set_source_surface(self.cr, img_surf, 0.0, 0.0)
        cairo.cairo_paint(self.cr)
        cairo.cairo_restore(self.cr)
        cairo.cairo_surface_destroy(img_surf)

    def start_new_page(self, header_title: str = "", header_urdu: str = "", accent_hex: str = "#046C4E"):
        cairo.cairo_show_page(self.cr)
        self.page_num += 1
        self.draw_running_chrome(header_title, header_urdu, accent_hex)

    def draw_running_chrome(self, header_title: str, header_urdu: str, accent_hex: str):
        # Top running strip with strict non-overlapping single-line left/right columns
        self.fill_rounded_rect(MARGIN, 10.0, CONTENT_W, 22.0, 4.0, "#F1F5F9", "#E2E8F0", 0.6)
        self.fill_rounded_rect(MARGIN, 10.0, 5.0, 22.0, 2.0, accent_hex)
        full_left = f"GPS CHAMBAI v1.6.0 • {header_title}"
        if len(full_left) > 54:
            full_left = full_left[:51] + "..."
        self.draw_text(full_left, MARGIN + 10.0, 15.0, "Noto Sans Bold 7.0", "#334155", width=325.0)
        if header_urdu:
            short_ur = header_urdu if len(header_urdu) <= 36 else header_urdu[:33] + "..."
            self.draw_text(short_ur, MARGIN + 338.0, 12.5, "Noto Naskh Arabic Bold 7.6", accent_hex, width=CONTENT_W - 346.0, align=ALIGN_RIGHT)
        # Bottom footer
        self.line(MARGIN, PAGE_H - 28.0, PAGE_W - MARGIN, PAGE_H - 28.0, "#E2E8F0", 0.6)
        self.draw_text("GPS Chambai Management Manual • Govt. Primary School Chambai Kohat (EMIS: 16454)", MARGIN, PAGE_H - 23.0, "Noto Sans 7.2", "#64748B")
        self.draw_text(f"Page {self.page_num}", PAGE_W - MARGIN - 65.0, PAGE_H - 23.0, "Noto Sans Bold 7.5", "#0F172A", width=65.0, align=ALIGN_RIGHT)

    def close(self):
        for fd in self._font_cache.values():
            pango.pango_font_description_free(fd)
        self._font_cache.clear()
        cairo.cairo_show_page(self.cr)
        cairo.cairo_destroy(self.cr)
        cairo.cairo_surface_finish(self.surface)
        cairo.cairo_surface_destroy(self.surface)
        self._jpeg_buffers.clear()


def draw_module_page(pdf: PdfCanvas, mod: dict):
    """
    Draws a complete dedicated page for a single application module with dynamic measured heights
    so Screen A (Data Entry) and Screen B (Print/Export) never clip or overlap.
    """
    pdf.start_new_page(f"{mod['num']}: {mod['en']}", mod["ur"], mod["c1"])

    y = 37.0
    # 1. Module Hero Banner (dynamically measured height so wrapped EN/UR titles never collide with subtitle)
    _, h_t_en = pdf.measure_text(mod["en"], "Noto Sans Bold 11.5", width=265.0)
    _, h_t_ur = pdf.measure_text(mod["ur"], "Noto Naskh Arabic Bold 9.8", width=CONTENT_W - 285.0, align=ALIGN_RIGHT)
    title_block_h = max(h_t_en, h_t_ur)
    _, h_sub = pdf.measure_text(mod["subtitle"], "Noto Sans 7.0", width=CONTENT_W - 20.0)
    sub_y = y + 26.0 + title_block_h + 3.0
    hero_h = max(68.0, 26.0 + title_block_h + 3.0 + h_sub + 7.0)

    pdf.gradient_rounded_rect(MARGIN, y, CONTENT_W, hero_h, 9.0, mod["c1"], mod["c2"])
    pdf.fill_rounded_rect(MARGIN + 10.0, y + 7.0, 74.0, 15.0, 4.0, "#FFFFFF", alpha=0.22)
    pdf.draw_text(mod["num"].upper(), MARGIN + 10.0, y + 9.5, "Noto Sans Bold 7.3", "#FFFFFF", width=74.0, align=ALIGN_CENTER)
    pdf.draw_text(f"Route: '{mod['route']}'", MARGIN + 92.0, y + 9.5, "JetBrains Mono SemiBold 7.2", "#FEF08A")
    pdf.draw_text(f"HEX: {mod['c1']} -> {mod['c2']}", MARGIN + 285.0, y + 9.5, "JetBrains Mono SemiBold 7.2", "#E2E8F0", width=CONTENT_W - 295.0, align=ALIGN_RIGHT)

    pdf.draw_text(mod["en"], MARGIN + 10.0, y + 25.0, "Noto Sans Bold 11.5", "#FFFFFF", width=265.0)
    pdf.draw_text(mod["ur"], MARGIN + 278.0, y + 22.5, "Noto Naskh Arabic Bold 9.8", "#FFFFFF", width=CONTENT_W - 288.0, align=ALIGN_RIGHT)
    pdf.draw_text(mod["subtitle"], MARGIN + 10.0, sub_y, "Noto Sans 7.0", "#F8FAFC", width=CONTENT_W - 20.0)

    y += hero_h + 5.0

    # 2. Source Files & LocalStorage Key Strip (dynamic height)
    src_line = f"Source: {mod['files']}"
    key_line = f"Storage / Folder: {mod['storage']}"
    _, h_src = pdf.measure_text(src_line, "JetBrains Mono SemiBold 6.6", width=CONTENT_W - 16.0)
    _, h_key = pdf.measure_text(key_line, "JetBrains Mono SemiBold 6.6", width=CONTENT_W - 16.0)
    meta_h = 8.0 + h_src + h_key
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, meta_h, 5.0, "#F8FAFC", "#CBD5E1", 0.6)
    pdf.draw_text(src_line, MARGIN + 8.0, y + 3.5, "JetBrains Mono SemiBold 6.6", "#0F172A", width=CONTENT_W - 16.0)
    pdf.draw_text(key_line, MARGIN + 8.0, y + 4.5 + h_src, "JetBrains Mono SemiBold 6.6", "#047857", width=CONTENT_W - 16.0)
    y += meta_h + 5.0

    # 3. Module Description & Urdu Summary
    _, h_en = pdf.measure_text(mod["overview_en"], "Noto Sans 7.6", width=CONTENT_W - 16.0, spacing_pt=1.3)
    _, h_ur = pdf.measure_text(mod["overview_ur"], "Noto Naskh Arabic 8.0", width=CONTENT_W - 16.0, spacing_pt=1.3)
    box_h = 19.0 + h_en + h_ur + 8.0
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, box_h, 6.0, "#FFFFFF", "#CBD5E1", 0.7)
    pdf.draw_text("MODULE PURPOSE & NAVIGATION STRUCTURE (ماڈیول کا تعارف اور ترتیب)", MARGIN + 8.0, y + 4.5, "Noto Sans Bold 7.5", mod["c1"])
    pdf.draw_text(mod["overview_en"], MARGIN + 8.0, y + 17.5, "Noto Sans 7.6", "#1E293B", width=CONTENT_W - 16.0, spacing_pt=1.3)
    pdf.draw_text(mod["overview_ur"], MARGIN + 8.0, y + 20.5 + h_en, "Noto Naskh Arabic 8.0", "#0F172A", width=CONTENT_W - 16.0, align=ALIGN_RIGHT, spacing_pt=1.3)
    y += box_h + 5.0

    # 4. Data Schema / Components Row
    _, h_schema = pdf.measure_text(mod["schema"], "JetBrains Mono SemiBold 6.7", width=CONTENT_W - 16.0, spacing_pt=1.5)
    s_h = 18.0 + h_schema + 6.0
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, s_h, 6.0, "#F1F5F9", "#94A3B8", 0.6)
    pdf.draw_text("DATA MODEL & TYPESCRIPT FIELDS (ڈیٹا ماڈل / فیلڈز)", MARGIN + 8.0, y + 4.0, "Noto Sans Bold 7.3", "#334155")
    pdf.draw_text(mod["schema"], MARGIN + 8.0, y + 16.5, "JetBrains Mono SemiBold 6.7", "#0F172A", width=CONTENT_W - 16.0, spacing_pt=1.5)
    y += s_h + 6.0

    # 5. Side-by-Side Dedicated Screens (Dynamic Item Wrapping)
    footer_top = PAGE_H - 35.0
    _, h_notes = pdf.measure_text(mod["blueprint_notes"], "Noto Naskh Arabic 7.3", width=CONTENT_W - 16.0, spacing_pt=1.2)
    notes_h = max(44.0, 20.0 + h_notes + 6.0)
    screens_h = max(210.0, footer_top - y - notes_h - 6.0)
    col_gap = 10.0
    col_w = (CONTENT_W - col_gap) / 2.0

    # LEFT SCREEN BOX: DATA ENTRY MENU
    lx = MARGIN
    pdf.fill_rounded_rect(lx, y, col_w, screens_h, 8.0, "#FFFFFF", mod["c1"], 1.0)
    pdf.gradient_rounded_rect(lx, y, col_w, 27.0, 7.0, mod["c1"], mod["c2"])
    pdf.draw_text("SCREEN A: DATA ENTRY MENU", lx + 8.0, y + 3.5, "Noto Sans Bold 7.5", "#FFFFFF")
    pdf.draw_text("انٹری کرنے والا مینیو", lx + 8.0, y + 13.5, "Noto Naskh Arabic Bold 7.6", "#FEF08A", width=col_w - 16.0, align=ALIGN_RIGHT)

    ey = y + 32.0
    _, h_etitle = pdf.measure_text(f"Menu: {mod['entry_title']}", "Noto Sans Bold 7.0", width=col_w - 22.0)
    et_box_h = max(16.0, h_etitle + 6.0)
    pdf.fill_rounded_rect(lx + 7.0, ey, col_w - 14.0, et_box_h, 4.0, "#EEF2FF", "#C7D2FE", 0.5)
    pdf.draw_text(f"Menu: {mod['entry_title']}", lx + 11.0, ey + 3.0, "Noto Sans Bold 7.0", "#312E81", width=col_w - 22.0)
    ey += et_box_h + 5.0

    _, h_ea = pdf.measure_text(mod["entry_actions"], "Noto Sans Bold 6.1", width=col_w - 20.0, align=ALIGN_CENTER)
    ea_bar_h = max(19.0, h_ea + 7.0)
    _, h_pa = pdf.measure_text(mod["print_actions"], "Noto Sans Bold 6.1", width=col_w - 20.0, align=ALIGN_CENTER)
    pa_bar_h = max(19.0, h_pa + 7.0)

    max_entry_y = y + screens_h - ea_bar_h - 10.0
    for idx, field in enumerate(mod["entry_fields"]):
        txt_f = f"{idx+1}. {field}"
        _, fh = pdf.measure_text(txt_f, "Noto Naskh Arabic 6.9", width=col_w - 22.0, spacing_pt=1.0)
        box_fh = fh + 5.0
        if ey + box_fh > max_entry_y:
            break
        pdf.fill_rounded_rect(lx + 7.0, ey, col_w - 14.0, box_fh, 3.5, "#F8FAFC", "#CBD5E1", 0.5)
        pdf.draw_text(txt_f, lx + 11.0, ey + 2.5, "Noto Naskh Arabic 6.9", "#0F172A", width=col_w - 22.0, spacing_pt=1.0)
        ey += box_fh + 3.5

    # Bottom action bar inside Screen A
    pdf.fill_rounded_rect(lx + 7.0, y + screens_h - ea_bar_h - 5.0, col_w - 14.0, ea_bar_h, 4.0, "#ECFDF5", "#10B981", 0.7)
    pdf.draw_text(mod["entry_actions"], lx + 10.0, y + screens_h - ea_bar_h - 1.5, "Noto Sans Bold 6.1", "#065F46", width=col_w - 20.0, align=ALIGN_CENTER)

    # RIGHT SCREEN BOX: PRINT / EXPORT SCREEN
    rx = MARGIN + col_w + col_gap
    pdf.fill_rounded_rect(rx, y, col_w, screens_h, 8.0, "#FFFFFF", "#0F172A", 1.0)
    pdf.gradient_rounded_rect(rx, y, col_w, 27.0, 7.0, "#0F172A", "#334155")
    pdf.draw_text("SCREEN B: PRINT & EXPORT SCREEN", rx + 8.0, y + 3.5, "Noto Sans Bold 7.5", "#FFFFFF")
    pdf.draw_text("پرنٹ / پی ڈی ایف سکرین", rx + 8.0, y + 13.5, "Noto Naskh Arabic Bold 7.6", "#A7F3D0", width=col_w - 16.0, align=ALIGN_RIGHT)

    py = y + 32.0
    _, h_ptitle = pdf.measure_text(f"EMIS: 16454 • {mod['print_title']}", "Noto Sans Bold 6.7", width=col_w - 22.0)
    pt_box_h = 24.0 + h_ptitle
    pdf.fill_rounded_rect(rx + 8.0, py, col_w - 16.0, pt_box_h, 4.0, "#F8FAFC", "#64748B", 0.7)
    pdf.draw_text("GOVT. PRIMARY SCHOOL CHAMBAI KOHAT", rx + 10.0, py + 3.0, "Noto Sans Bold 6.5", "#046C4E", width=col_w - 20.0, align=ALIGN_CENTER)
    pdf.draw_text(f"EMIS: 16454 • {mod['print_title']}", rx + 11.0, py + 12.0, "Noto Sans Bold 6.7", "#0F172A", width=col_w - 22.0, align=ALIGN_CENTER)
    pdf.draw_text("Jameel Noori Nastaleeq RTL + A4 Layout", rx + 10.0, py + 13.5 + h_ptitle, "Noto Sans 6.0", "#64748B", width=col_w - 20.0, align=ALIGN_CENTER)
    py += pt_box_h + 5.0

    sig_y = y + screens_h - pa_bar_h - 25.0
    max_print_y = sig_y - 4.0
    for item in mod["print_sections"]:
        txt_p = f"▪ {item}"
        _, ph = pdf.measure_text(txt_p, "Noto Naskh Arabic 6.9", width=col_w - 24.0, spacing_pt=1.0)
        box_ph = ph + 5.0
        if py + box_ph > max_print_y:
            break
        pdf.fill_rounded_rect(rx + 8.0, py, col_w - 16.0, box_ph, 3.5, "#FFFBEB", "#F59E0B", 0.5)
        pdf.draw_text(txt_p, rx + 12.0, py + 2.5, "Noto Naskh Arabic 6.9", "#1E293B", width=col_w - 24.0, spacing_pt=1.0)
        py += box_ph + 3.5

    # Signature block box
    pdf.line(rx + 12.0, sig_y + 8.0, rx + 95.0, sig_y + 8.0, "#475569", 0.6)
    pdf.line(rx + col_w - 108.0, sig_y + 8.0, rx + col_w - 12.0, sig_y + 8.0, "#475569", 0.6)
    pdf.draw_text("Class Teacher / Incharge", rx + 12.0, sig_y + 9.5, "Noto Sans 6.0", "#475569")
    pdf.draw_text("Head Teacher & Stamp", rx + col_w - 108.0, sig_y + 9.5, "Noto Sans 6.0", "#475569", width=96.0, align=ALIGN_RIGHT)

    # Bottom export buttons bar inside Screen B
    pdf.fill_rounded_rect(rx + 7.0, y + screens_h - pa_bar_h - 5.0, col_w - 14.0, pa_bar_h, 4.0, "#EFF6FF", "#2563EB", 0.7)
    pdf.draw_text(mod["print_actions"], rx + 10.0, y + screens_h - pa_bar_h - 1.5, "Noto Sans Bold 6.1", "#1E3A8A", width=col_w - 20.0, align=ALIGN_CENTER)

    # 6. Bottom Developer Blueprint Notes Box
    ny = y + screens_h + 6.0
    pdf.fill_rounded_rect(MARGIN, ny, CONTENT_W, notes_h, 6.0, "#F0FDF4", "#16A34A", 0.7)
    pdf.draw_text("RECREATION BLUEPRINT & INTERACTIVE FEATURES (نیا ایپ سیم بنانے کے لیے مکمل ہدایات):", MARGIN + 8.0, ny + 4.0, "Noto Naskh Arabic Bold 7.5", "#166534")
    pdf.draw_text(mod["blueprint_notes"], MARGIN + 8.0, ny + 17.5, "Noto Naskh Arabic 7.3", "#0F172A", width=CONTENT_W - 16.0, spacing_pt=1.2)


def load_screenshots_manifest():
    import json
    mpath = "/tmp/gps_screenshots/manifest.json"
    if not os.path.exists(mpath):
        return []
    with open(mpath, "r", encoding="utf-8") as fp:
        return json.load(fp)


def get_shots_for_module(all_shots: list, route: str):
    if route == "other_exam_1":
        return [s for s in all_shots if s["moduleId"] in ("other_exam_1", "other_exam_2")]
    if route == "search":
        return [s for s in all_shots if s["moduleId"] in ("search", "notifications")]
    return [s for s in all_shots if s["moduleId"] == route]


def draw_screenshot_gallery_pages(pdf: PdfCanvas, section_title: str, section_ur: str, accent_c1: str, accent_c2: str, shots: list):
    if not shots:
        return
    # Group up to 4 shots per A4 page for crystal-clear readability of filling forms & buttons (or 2 if total == 2)
    chunks = [shots[i:i + 4] for i in range(0, len(shots), 4)]
    for page_idx, chunk in enumerate(chunks):
        part_suffix = f" (Part {page_idx + 1}/{len(chunks)})" if len(chunks) > 1 else ""
        pdf.start_new_page(f"{section_title} — Live Screenshots{part_suffix}", f"{section_ur} — اصل سکرین شاٹس", accent_c1)

        y = 37.0
        banner_en = f"{section_title.upper()} — REAL SCREENSHOTS & FILLING MENUS{part_suffix}"
        banner_ur = "ماڈیول، اندرونی ٹیبز اور تمام فلنگ مینیوز کے اصل سکرین شاٹس"
        _, h_bl = pdf.measure_text(banner_en, "Noto Sans Bold 8.3", width=325.0, spacing_pt=1.0)
        _, h_br = pdf.measure_text(banner_ur, "Noto Naskh Arabic Bold 8.0", width=CONTENT_W - 345.0, align=ALIGN_RIGHT, spacing_pt=1.0)
        banner_h = max(30.0, max(h_bl, h_br) + 10.0)
        pdf.gradient_rounded_rect(MARGIN, y, CONTENT_W, banner_h, 6.0, accent_c1, accent_c2)
        pdf.draw_text(banner_en, MARGIN + 10.0, y + 4.5, "Noto Sans Bold 8.3", "#FFFFFF", width=325.0, spacing_pt=1.0)
        pdf.draw_text(banner_ur, MARGIN + 335.0, y + 5.0, "Noto Naskh Arabic Bold 8.0", "#FEF08A", width=CONTENT_W - 345.0, align=ALIGN_RIGHT, spacing_pt=1.0)
        y += banner_h + 7.0

        usable_h = PAGE_H - 36.0 - y
        n = len(chunk)
        if n <= 2:
            cols = 2
            rows = 1
        else:
            cols = 2
            rows = 2

        gap_x = 12.0
        gap_y = 10.0
        cell_w = (CONTENT_W - gap_x) / 2.0
        cell_h = usable_h if rows == 1 else (usable_h - gap_y) / 2.0

        for idx, s in enumerate(chunk):
            col_i = idx % cols
            row_i = idx // cols
            cx = MARGIN + col_i * (cell_w + gap_x)
            cy = y + row_i * (cell_h + gap_y)

            pdf.fill_rounded_rect(cx, cy, cell_w, cell_h, 7.0, "#F8FAFC", accent_c1, 0.9)
            shot_no = page_idx * 4 + idx + 1
            badge_txt = "FILLING MODAL" if ("modal" in s["filename"].lower() or "builder" in s["filename"].lower()) else ("PRINT / VIEW" if ("preview" in s["filename"].lower() or "viewer" in s["filename"].lower() or "007" in s["filename"].lower() or "dmc" in s["filename"].lower() or "award" in s["filename"].lower()) else f"SCREEN {shot_no}")
            badge_bg = "#D97706" if badge_txt == "FILLING MODAL" else ("#0284C7" if badge_txt == "PRINT / VIEW" else accent_c1)
            btw, _ = pdf.measure_text(badge_txt, "Noto Sans Bold 5.8")
            bw_est = btw + 8.0
            path_txt = f"Path: {s['clickPath']}"
            if len(path_txt) > 36:
                path_txt = path_txt[:33] + "..."
            _, h_path = pdf.measure_text(path_txt, "JetBrains Mono SemiBold 5.5", width=cell_w - bw_est - 16.0, spacing_pt=0.8)
            title_rel_y = max(18.0, 5.0 + h_path + 3.0)
            short_title = s["title"] if len(s["title"]) <= 66 else s["title"][:63] + "..."
            _, h_title = pdf.measure_text(short_title, "Noto Sans Bold 6.8", width=cell_w - 12.0, spacing_pt=1.0)
            header_h = max(44.0, title_rel_y + h_title + 5.0)

            pdf.fill_rounded_rect(cx, cy, cell_w, header_h, 6.0, "#0F172A")
            bw, _ = pdf.draw_badge(badge_txt, cx + 6.0, cy + 5.0, badge_bg, "#FFFFFF", "Noto Sans Bold 5.8", 4.0, 1.5)
            pdf.draw_text(path_txt, cx + 10.0 + bw, cy + 5.5, "JetBrains Mono SemiBold 5.5", "#A7F3D0", width=cell_w - bw - 16.0, spacing_pt=0.8)
            pdf.draw_text(short_title, cx + 6.0, cy + title_rel_y, "Noto Sans Bold 6.8", "#FFFFFF", width=cell_w - 12.0, spacing_pt=1.0)

            # Screenshot placement centered preserving 430:840 aspect ratio
            area_x = cx + 8.0
            area_y = cy + header_h + 6.0
            area_w = cell_w - 16.0
            area_h = cell_h - header_h - 12.0
            img_w_px = float(s.get("width", 860))
            img_h_px = float(s.get("height", 1680))
            scale = min(area_w / img_w_px, area_h / img_h_px)
            draw_w = img_w_px * scale
            draw_h = img_h_px * scale
            dx = area_x + (area_w - draw_w) / 2.0
            dy = area_y + (area_h - draw_h) / 2.0

            pdf.fill_rounded_rect(dx - 1.5, dy - 1.5, draw_w + 3.0, draw_h + 3.0, 4.0, "#FFFFFF", "#94A3B8", 0.8)
            jpg_p = s.get("jpgPath") or s["path"]
            pdf.draw_jpeg_screenshot(jpg_p, int(img_w_px), int(img_h_px), dx, dy, draw_w, draw_h)


def draw_cover_page(pdf: PdfCanvas):
    # Emerald & Gold Official Cover
    pdf.gradient_rounded_rect(0, 0, PAGE_W, PAGE_H, 0, "#064E3B", "#046C4E")
    pdf.fill_rounded_rect(18, 18, PAGE_W - 36, PAGE_H - 36, 16, "#FFFFFF", "#F59E0B", 2.0)

    # Top Header Ribbon
    pdf.gradient_rounded_rect(36, 34, PAGE_W - 72, 126, 14, "#046C4E", "#065F46")
    pdf.draw_text("GOVERNMENT PRIMARY SCHOOL CHAMBAI KOHAT", 46, 48, "Noto Sans Bold 13", "#FDE68A", width=PAGE_W - 92, align=ALIGN_CENTER)
    pdf.draw_text("گورنمنٹ پرائمری سکول چمبئی کوہاٹ — محکمہ ابتدائی و ثانوی تعلیم خیبر پختونخوا", 46, 70, "NotoNastaliqUrdu 10.5", "#FFFFFF", width=PAGE_W - 92, align=ALIGN_CENTER)
    pdf.draw_text("EMIS CODE: 16454  •  CIRCLE: JARMA  •  DISTRICT: KOHAT (KP)", 46, 120, "JetBrains Mono SemiBold 8.8", "#A7F3D0", width=PAGE_W - 92, align=ALIGN_CENTER)
    pdf.draw_text("Android Package: pk.edu.gpschambai.schoolapp  •  Version 1.6.0 (Build 016)", 46, 138, "JetBrains Mono SemiBold 7.8", "#E2E8F0", width=PAGE_W - 92, align=ALIGN_CENTER)

    # Main Title Block (dynamically spaced)
    title_str = "GPS CHAMBAI\nMANAGEMENT MANUAL"
    _, h_mtitle = pdf.measure_text(title_str, "Noto Sans Bold 21", width=PAGE_W - 92, align=ALIGN_CENTER, spacing_pt=2.0)
    pdf.draw_text(title_str, 46, 172, "Noto Sans Bold 21", "#0F172A", width=PAGE_W - 92, align=ALIGN_CENTER, spacing_pt=2.0)
    sub_y1 = 172 + h_mtitle + 6.0
    sub_en = "COMPREHENSIVE USER GUIDE, LIVE SCREENSHOTS & 100% APP REPLICATION BLUEPRINT"
    sub_ur = "تمام 26 ماڈیولز، اندرونی ٹیبز، بٹنوں سے کھلنے والے فلنگ مینیوز اور پرنٹ سکرینز کے 88 اصل سکرین شاٹس + 65 پرامپٹس"
    _, h_sub1 = pdf.measure_text(sub_en, "Noto Sans Bold 9.0", width=PAGE_W - 92, align=ALIGN_CENTER, spacing_pt=1.2)
    pdf.draw_text(sub_en, 46, sub_y1, "Noto Sans Bold 9.0", "#334155", width=PAGE_W - 92, align=ALIGN_CENTER, spacing_pt=1.2)
    sub_ur_y = sub_y1 + h_sub1 + 5.0
    _, h_sub_ur = pdf.measure_text(sub_ur, "Noto Naskh Arabic Bold 8.8", width=PAGE_W - 84, align=ALIGN_CENTER, spacing_pt=1.3)
    pdf.draw_text(sub_ur, 42, sub_ur_y, "Noto Naskh Arabic Bold 8.8", "#046C4E", width=PAGE_W - 84, align=ALIGN_CENTER, spacing_pt=1.3)

    # Highlight Feature Matrix Cards (2x3)
    highlights = [
        ("#A812FF", "88 Real Live App Screenshots", "ہر ماڈیول، ٹیب اور فلنگ مینیو کے اصل سکرین شاٹس"),
        ("#00B050", "All Entry & Filling Modals", "بٹنوں سے کھلنے والے تمام انٹری فارمز کی تصاویر"),
        ("#0284C7", "Print & PDF Preview Screens", "ہر ماڈیول کی پرنٹ، پی ڈی ایف اور ورڈ سکرینز"),
        ("#FF8A00", "Exact Colors & Schemas", "تمام ہیکس کلرز، آئیکونز اور ڈیٹا بیس فیلڈز"),
        ("#E11D48", "Offline Android APK Specs", "کیپیسیٹر، گریڈل اور ویب ویو آرکیٹیکچر"),
        ("#0F172A", "All 65 Build Prompts Included", "ایپ بنانے والے تمام 65 اصل پرامپٹس آخر میں شامل"),
    ]
    cw = (PAGE_W - 96 - 12) / 2.0
    cy = max(312.0, sub_ur_y + h_sub_ur + 12.0)
    for i, (hc, t_en, t_ur) in enumerate(highlights):
        cx = 48.0 + (i % 2) * (cw + 12.0)
        ry = cy + (i // 2) * 63.0
        pdf.fill_rounded_rect(cx, ry, cw, 56.0, 10.0, "#F8FAFC", hc, 1.4)
        pdf.fill_rounded_rect(cx, ry, 8.0, 56.0, 4.0, hc)
        pdf.draw_text(t_en, cx + 16.0, ry + 8.5, "Noto Sans Bold 9.4", "#0F172A", width=cw - 24.0)
        pdf.draw_text(t_ur, cx + 16.0, ry + 27.5, "Noto Naskh Arabic Bold 8.0", hc, width=cw - 24.0, align=ALIGN_RIGHT)

    # Architecture Box
    ay = cy + 195.0
    arch_h = PAGE_H - 68.0 - ay
    pdf.fill_rounded_rect(48, ay, PAGE_W - 96, arch_h, 10, "#ECFDF5", "#059669", 1.2)
    pdf.draw_text("ALL-IN-ONE TECHNOLOGY & DESIGN SPECIFICATION", 60, ay + 10, "Noto Sans Bold 9.3", "#065F46")
    specs = (
        "• Visual Proof Included: 88 High-DPI Live Screenshots captured directly from the running v1.6.0 App\n"
        "• Frontend Framework    : React 19.2 + TypeScript + Vite 8 + Tailwind CSS v4\n"
        "• Native Android Shell  : Capacitor Config + Kotlin MainActivity + WebViewAssetLoader + Room SQLite\n"
        "• Printing & Documents  : A4 HTML Print Engine + jsPDF + html2canvas + Word (.doc) + Excel (.xls) + JPG\n"
        "• Storage Architecture  : 38 Persistent LocalStorage Keys + 21 Internal Subfolders (GPS Chambai/...) + SAF\n"
        "• Typography Engine     : Jameel Noori Nastaleeq (Urdu RTL) + Inter / Plus Jakarta Sans (English LTR)\n"
        "• Appendix Included     : All 65 Chronological Prompts (0001 to 0065) at the end of this Manual"
    )
    pdf.draw_text(specs, 60, ay + 28, "JetBrains Mono SemiBold 6.8", "#0F172A", width=PAGE_W - 120, spacing_pt=1.8)

    # Bottom Seal
    pdf.draw_text(f"Generated On: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}  •  100% Visual & Technical App Replication Edition", 46, PAGE_H - 54, "Noto Sans Bold 7.8", "#64748B", width=PAGE_W - 92, align=ALIGN_CENTER)


def draw_toc_and_architecture_page(pdf: PdfCanvas, modules: list, module_start_pages: list, prompts_start_page: int, total_shots: int, total_prompts: int):
    pdf.start_new_page("Table of Contents & System Architecture", "فہرست مضامین اور مکمل نظام", "#046C4E")
    y = 37.0
    pdf.gradient_rounded_rect(MARGIN, y, CONTENT_W, 38.0, 7.0, "#0F172A", "#1E293B")
    pdf.draw_text(f"COMPLETE MODULE, SCREENSHOT ({total_shots}) & PROMPT ({total_prompts}) INDEX", MARGIN + 10.0, y + 6.0, "Noto Sans Bold 10.6", "#FFFFFF")
    pdf.draw_text("ایپ کے تمام 26 ماڈیولز، 88 اصل سکرین شاٹس، کلر کوڈز اور مکمل پرامپٹس کی فہرست", MARGIN + 10.0, y + 20.0, "Noto Naskh Arabic 8.1", "#A7F3D0")
    y += 44.0

    # TOC Two-Column Table with exact calculated start page numbers
    toc_rows = [
        ("Pg 01", "Cover Page — GPS Chambai Management Manual"),
        ("Pg 02", "TOC, Tech Stack & Class HEX Matrix"),
        ("Pg 03–04", "Global Shell + Folders & PrintPreview Shots"),
    ] + [(f"Pg {pg:02d}+", f"{m['num']}: {m['en']} ({m['route']})") for m, pg in zip(modules, module_start_pages)] + [
        (f"Pg {prompts_start_page:02d}+", f"Appendix: All {total_prompts} Development Prompts"),
    ]

    col_w = (CONTENT_W - 10.0) / 2.0
    half = (len(toc_rows) + 1) // 2
    for idx, (pg_lbl, title_lbl) in enumerate(toc_rows):
        col = 0 if idx < half else 1
        row_i = idx if idx < half else idx - half
        tx = MARGIN + col * (col_w + 10.0)
        ty = y + row_i * 18.0
        bg = "#F8FAFC" if row_i % 2 == 0 else "#FFFFFF"
        pdf.fill_rounded_rect(tx, ty, col_w, 16.0, 3.0, bg, "#E2E8F0", 0.5)
        pdf.draw_badge(pg_lbl, tx + 3.0, ty + 2.0, "#046C4E", "#FFFFFF", "JetBrains Mono SemiBold 6.1", 3.5, 1.5)
        short_lbl = title_lbl if len(title_lbl) <= 38 else title_lbl[:35] + "..."
        pdf.draw_text(short_lbl, tx + 49.0, ty + 3.4, "Noto Sans 6.7", "#0F172A", width=col_w - 52.0)

    y += half * 18.0 + 8.0

    # Exact Class HEX Color Swatches (Image 004)
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, 88.0, 7.0, "#FFFFFF", "#CBD5E1", 0.8)
    pdf.draw_text("EXACT CLASS HEX COLOR MATRIX (IMAGE 004 — CONSISTENT ACROSS ALL MODULES)", MARGIN + 10.0, y + 6.0, "Noto Sans Bold 8.3", "#0F172A")
    classes_meta = [
        ("01 • KG / Kachi (ECE)", "کچی — ای سی ای", "#00B050", "5 Subjects (No Qaida/Nazra)"),
        ("02 • Class 1 (Awal)", "اول اعلی", "#00B0F0", "8 Subjects (incl. Nazra & GK)"),
        ("03 • Class 2 (Doem)", "جماعت دوئم", "#FFC000", "8 Subjects (incl. Nazra & GK)"),
        ("04 • Class 3 (Soem)", "جماعت سوئم", "#FF3399", "8 Subjects (incl. Nazra & GK)"),
        ("05 • Class 4 (Chaharum)", "جماعت چہارم", "#CC00CC", "9 Subjects (Science + SST)"),
        ("06 • Class 5 (Panjam)", "جماعت پنجم", "#FF0000", "9 Subjects (Science + SST)"),
    ]
    sw = (CONTENT_W - 20.0 - 16.0) / 3.0
    for i, (cn, cu, hx, sub) in enumerate(classes_meta):
        sx = MARGIN + 10.0 + (i % 3) * (sw + 8.0)
        sy = y + 22.0 + (i // 3) * 30.0
        pdf.fill_rounded_rect(sx, sy, sw, 26.0, 5.0, hx)
        pdf.draw_text(f"{cn} ({hx})", sx + 6.0, sy + 4.0, "Noto Sans Bold 6.9", "#FFFFFF")
        pdf.draw_text(sub, sx + 6.0, sy + 14.5, "Noto Sans 6.2", "#F8FAFC")

    y += 94.0

    # Complete Storage Keys Reference
    rem_h = PAGE_H - 34.0 - y
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, rem_h, 7.0, "#0F172A")
    pdf.draw_text("PERSISTENT LOCALSTORAGE ARCHITECTURE (ALL 38 DATABASE KEYS IN src/services/storage.ts)", MARGIN + 10.0, y + 7.0, "Noto Sans Bold 8.0", "#34D399")
    keys_txt = (
        "gps_chambai_classes            gps_chambai_books              gps_chambai_old_books          gps_chambai_kp_subjects\n"
        "gps_chambai_videos             gps_chambai_students           gps_chambai_attendance         gps_chambai_results\n"
        "gps_chambai_daily_diaries      gps_chambai_lesson_plans       gps_chambai_timetable          gps_chambai_timetable_grid\n"
        "gps_chambai_settings           gps_chambai_language           gps_chambai_staff              gps_chambai_gallery\n"
        "gps_chambai_ptc_info           gps_chambai_ptc_members        gps_chambai_ptc_transactions   gps_chambai_office_docs\n"
        "gps_chambai_books_demand       gps_chambai_basic_facilities   gps_chambai_daily_enrolment    gps_chambai_monthly_enrolment\n"
        "gps_chambai_class_enrolment    gps_chambai_certificates       gps_chambai_struck_off         gps_chambai_exam_papers\n"
        "gps_chambai_customization      gps_chambai_notifications      gps_chambai_teacher_attendance gps_chambai_official_teachers\n"
        "gps_chambai_hirs_cv            gps_chambai_school_about       gps_chambai_signatures_stamp   gps_chambai_whatsapp_settings\n"
        "gps_chambai_ptc_categorized_fund                              gps_chambai_attendance_monthly_stats\n\n"
        "Android APK Config: pk.edu.gpschambai.schoolapp • compileSdk 35 • minSdk 24 • versionCode 16 (v1.6.0)\n"
        "Bridge: https://appassets.androidplatform.net/index.html + onShowFileChooser + AndroidBridge.printHtml"
    )
    pdf.draw_text(keys_txt, MARGIN + 10.0, y + 22.0, "JetBrains Mono SemiBold 6.4", "#E2E8F0", width=CONTENT_W - 20.0, spacing_pt=2.0)


def draw_global_shell_page(pdf: PdfCanvas):
    pdf.start_new_page("Global Shell: Header, Nav & Folders", "ہیڈر، نیویگیشن بار اور سٹوریج سسٹم", "#057A55")
    y = 37.0

    # Section 1: Header Bar (dynamic height so 3 lines never clip)
    b1_text = (
        "• Left Controls: Dynamic Back Arrow (returns to 'other' for submodules or 'home') + 'GPS Chambai Folder' Explorer button.\n"
        "• Right Controls: Responsive Viewport Switcher Toggle — Mobile (420px) | Tablet (820px) | Laptop / Full Desktop.\n"
        "• Quick Sub-Bar: Appears on non-home screens with 'Back to Previous Menu' + 'Home Screen' history stack."
    )
    _, h_b1 = pdf.measure_text(b1_text, "Noto Sans 7.0", width=CONTENT_W - 20.0, spacing_pt=1.2)
    b1_h = 24.0 + h_b1 + 6.0
    pdf.gradient_rounded_rect(MARGIN, y, CONTENT_W, b1_h, 8.0, "#046C4E", "#057A55")
    pdf.draw_text("1. GLOBAL TOP GREEN HEADER BAR (src/components/common/Header.tsx)", MARGIN + 10.0, y + 6.0, "Noto Sans Bold 8.6", "#FEF08A")
    pdf.draw_text(b1_text, MARGIN + 10.0, y + 20.0, "Noto Sans 7.0", "#FFFFFF", width=CONTENT_W - 20.0, spacing_pt=1.2)
    y += b1_h + 6.0

    # Section 2: Bottom 5-Item Navigation Dock
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, 138.0, 8.0, "#FFFFFF", "#94A3B8", 0.8)
    pdf.draw_text("2. FLOATING 5-ITEM BOTTOM NAVIGATION DOCK (BottomNav.tsx — Image 002)", MARGIN + 10.0, y + 6.0, "Noto Sans Bold 8.5", "#0F172A")
    pdf.draw_text("نیویگیشن بار کا ڈیزائن، رنگ اور ترتیب", MARGIN + 10.0, y + 17.0, "Noto Naskh Arabic 8.0", "#046C4E", width=CONTENT_W - 20.0, align=ALIGN_RIGHT)

    # Pastel gradient dock mockup
    pdf.fill_rounded_rect(MARGIN + 14.0, y + 36.0, CONTENT_W - 28.0, 56.0, 18.0, "#F6E3DF", "#CBD5E1", 1.0)
    navs = [
        ("1. Home", "ہوم", "#16A34A", "route: 'home'"),
        ("2. Search", "تلاش", "#0284C7", "route: 'search'"),
        ("3. Others", "دیگر", "#F59E0B", "route: 'other'"),
        ("4. Alerts", "اطلاعات", "#EC4899", "notifications"),
        ("5. Profile", "پروفائل", "#9333EA", "route: 'profile'"),
    ]
    nw = (CONTENT_W - 44.0) / 5.0
    for i, (ne, nu, nc, nr) in enumerate(navs):
        nx = MARGIN + 22.0 + i * nw
        pdf.fill_rounded_rect(nx + nw / 2.0 - 5.0, y + 30.0, 10.0, 10.0, 5.0, nc, "#FFFFFF", 1.2)
        pdf.draw_text(ne, nx, y + 42.0, "Noto Sans Bold 7.8", nc, width=nw, align=ALIGN_CENTER)
        pdf.draw_text(nu, nx, y + 55.0, "Noto Naskh Arabic Bold 7.3", nc, width=nw, align=ALIGN_CENTER)
        pdf.draw_text(nr, nx, y + 71.0, "JetBrains Mono SemiBold 6.0", "#475569", width=nw, align=ALIGN_CENTER)

    pdf.draw_text(
        "• Gradient: linear-gradient(90deg, #F6E3DF 0%, #FDD9F5 24%, #CBE3FB 48%, #CCF7E5 74%, #FBF0D9 100%).\n"
        "• Features: Active circular dot indicator above selected tab, live red unread notification badge (9+), smooth touch animation.",
        MARGIN + 12.0, y + 98.0, "Noto Sans 7.0", "#334155", width=CONTENT_W - 24.0, spacing_pt=1.4
    )
    y += 144.0

    # Section 3: Internal Storage Folder Hierarchy (GPS Chambai/) with generous 27pt pills
    s3_h = 316.0
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, s3_h, 8.0, "#F8FAFC", "#047857", 0.9)
    pdf.draw_text("3. INTERNAL STORAGE EXPLORER & FOLDER HIERARCHY (GpsChambaiFolderModal.tsx)", MARGIN + 10.0, y + 7.0, "Noto Sans Bold 8.4", "#065F46")
    pdf.draw_text("ایپ لانچ ہوتے ہی اندرونی سٹوریج میں خودکار بننے والے 21 فولڈرز", MARGIN + 10.0, y + 19.0, "Noto Naskh Arabic 8.0", "#047857", width=CONTENT_W - 20.0, align=ALIGN_RIGHT)

    folders = [
        "GPS Chambai/Admission", "GPS Chambai/Students Photos (KG-5)", "GPS Chambai/Teachers Photos",
        "GPS Chambai/PTC Fund", "GPS Chambai/Staff Data", "GPS Chambai/Gallery",
        "GPS Chambai/Videos", "GPS Chambai/Books & Guides", "GPS Chambai/Office Data",
        "GPS Chambai/Class", "GPS Chambai/Examination", "GPS Chambai/Results",
        "GPS Chambai/Certificate Issue", "GPS Chambai/Lesson Plans", "GPS Chambai/Daily Attendance",
        "GPS Chambai/SSR", "GPS Chambai/AI Teaching Suite", "GPS Chambai/Backup & Restore",
        "GPS Chambai/My HIRS & ServiceBook", "GPS Chambai/Signatures & Stamp", "GPS Chambai/My Download",
    ]
    fw = (CONTENT_W - 32.0) / 3.0
    for i, fld in enumerate(folders):
        fx = MARGIN + 10.0 + (i % 3) * (fw + 6.0)
        fy = y + 36.0 + (i // 3) * 32.0
        pdf.fill_rounded_rect(fx, fy, fw, 27.0, 4.0, "#FFFFFF", "#CBD5E1", 0.6)
        pdf.draw_text(fld, fx + 5.0, fy + 4.5, "JetBrains Mono SemiBold 5.9", "#0F172A", width=fw - 10.0)

    pdf.draw_text(
        "Explorer Actions: Search exports by filename or module • Preview images & PDFs inline • 1-Click Download to device Downloads • Delete outdated exports • Automatically stores every printed PDF, Word (.doc), Excel (.xls), JPG, and JSON Backup.",
        MARGIN + 10.0, y + 266.0, "Noto Sans 7.1", "#1E293B", width=CONTENT_W - 20.0, spacing_pt=1.5
    )
    y += s3_h + 6.0

    # Section 4: Upload Permissions & Android Bridge
    rem = PAGE_H - 34.0 - y
    pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, rem, 8.0, "#EEF2FF", "#4F46E5", 0.8)
    pdf.draw_text("4. GLOBAL FILE UPLOAD, SAF PERMISSIONS & NATIVE PRINT BRIDGE", MARGIN + 10.0, y + 7.0, "Noto Sans Bold 8.3", "#312E81")
    pdf.draw_text(
        "• Supported Formats: JPG, JPEG, PNG, WEBP, PDF, DOC, DOCX, XLS, XLSX, TXT, MP4, JSON, ZIP.\n"
        "• Android SAF Integration: WebView onShowFileChooser + filePathCallback + onActivityResult patched into classes.dex.\n"
        "• Print Framework: Every Print button opens PrintPreviewModal -> AndroidBridge.printHtml() on APK or window.print()/jsPDF.\n"
        "• Permissions Requested: CAMERA (QR Scanner), READ_MEDIA_IMAGES / READ_EXTERNAL_STORAGE (maxSdk 32), INTERNET.",
        MARGIN + 10.0, y + 21.0, "Noto Sans 7.1", "#1E293B", width=CONTENT_W - 20.0, spacing_pt=1.6
    )


def build_modules_catalog():
    return [
        {
            "num": "Module 01",
            "route": "home",
            "en": "Home Screen Dashboard",
            "ur": "ہوم اسکرین ڈیش بورڈ (8 کمپیکٹ ماڈیول کارڈز)",
            "subtitle": "2x4 Gradient Grid, Compact School Identity Banner, Bottom 4-Button Studio Bar & Drag Reordering",
            "c1": "#046C4E",
            "c2": "#059669",
            "files": "src/components/modules/HomeScreen.tsx, src/components/common/MonochromeIcons.tsx",
            "storage": "gps_chambai_customization | Folder: GPS Chambai/",
            "overview_en": "Compact emerald school identity header displaying School Logo crest, 'GPS Chambai', EMIS 16454, and 8 compact colorful 3D gradient module cards arranged in a strict 2-column x 4-row grid with monochrome vector icons.",
            "overview_ur": "ہوم اسکرین پر اوپر مختصر گرین ہیڈر (سکول لوگو اور نام) اور اس کے نیچے 2 کالم اور 4 قطاروں میں 8 رنگین ماڈیول کارڈز دکھائے جاتے ہیں۔ نیچے سٹوریج، کارڈ منتقل، گرڈ/لسٹ ویو اور کسٹمائز بٹن موجود ہیں۔",
            "schema": "HOME_MODULES Order: 1.Admission(#A812FF) 2.QR Scanner(#00D084) 3.Staff Data(#0A48FF) 4.Gallery(#FF8A00) 5.Videos(#0072FF) 6.Books(#FF2A00) 7.Guides(#059669) 8.Others(#475569)",
            "entry_title": "Home Control & Card Order Editor",
            "entry_fields": [
                "Move Card Toggle: Arrow Up/Down & Drag-Drop reorder",
                "View Mode Toggle: Switch Grid (2x4) <-> List View",
                "Module Manager: Create / Move / Delete Card modal",
                "Card Quick Actions: Long-press / Edit Name EN & UR",
                "Bottom Bar 1: GPS CHAMBAI STORAGE (Open Explorer)",
                "Bottom Bar 2: MOVE CARD (Live Reorder Mode)",
                "Bottom Bar 3: GRID / LIST VIEW (Layout Switch)",
                "Bottom Bar 4: CUSTOMIZE (Open 8-Tab Theme Studio)",
            ],
            "entry_actions": "Tap Card -> Open Module  |  Save Order -> LocalStorage",
            "print_title": "Home Theme & Folder Quick Export",
            "print_sections": [
                "Home Screen serves as navigation root (no table printout)",
                "Shortcut 1: Top Header 'GPS Chambai Folder' Explorer",
                "Opens all 21 module folders to view/download saved PDFs",
                "Shortcut 2: Customization Reset / Export Theme JSON",
                "Shortcut 3: Direct jump to Backup & Restore (JSON/ZIP)",
                "Offline Ready: Precached via Workbox Service Worker",
            ],
            "print_actions": "Open Folder Explorer  |  Export Backup  |  Customize UI",
            "blueprint_notes": "To replicate exact Home Screen: Keep header height compact, enforce 2-column x 4-row grid matching Image 002, use monochrome white icons on gradient cards, and keep bottom 4-button studio bar persistent.",
        },
        {
            "num": "Module 02",
            "route": "admission",
            "en": "Student Admission Register",
            "ur": "طلباء کا داخلہ خارج رجسٹر (ایڈمیشن ماڈیول)",
            "subtitle": "Categories D/G/P/F, Auto-Sequential Adm No, NADRA B-Form, Photo Upload, Print Register & QR ID Cards",
            "c1": "#A812FF",
            "c2": "#7B09E8",
            "files": "src/components/modules/AdmissionModule.tsx, src/components/common/StudentIdCard.tsx",
            "storage": "gps_chambai_students | Folder: GPS Chambai/Admission",
            "overview_en": "Complete Digital General Admission Register supporting new admissions with Category codes (D=Dropout, G=Government, P=Private, F=Fresh), unique Admission No verification, student photo upload, class color coding, and instant Student ID Card generation.",
            "overview_ur": "نئے داخلے کے لیے مکمل رجسٹر جس میں داخلہ کیٹیگری (D، G، P، F)، نادرا ب فارم، والد کا نام، تاریخ پیدائش، موبائل نمبر، طالب علم کی تصویر اپلوڈ، سرچ فلٹر اور پرنٹ ایبل سٹوڈنٹ آئی ڈی کارڈ شامل ہیں۔",
            "schema": "Student { id, admissionNo, rollNo, admissionDate, admissionCategory:'D'|'G'|'P'|'F', name, fatherName, fatherCnic, dob, gender, mobileNo, bFormNo, classId, address, avatarUrl, qrToken, status }",
            "entry_title": "New Student Admission Form Modal",
            "entry_fields": [
                "Admission Category: [D-Dropout | G-Govt | P-Private | F-Fresh]",
                "Admission No (Auto-increment + Uniqueness check) & Roll No",
                "Admission Date (YYYY-MM-DD) & Enrolled Class (KG to Class 5)",
                "Student Full Name (English/Urdu) & Gender (Male/Female)",
                "Father Name & Father CNIC (XXXXX-XXXXXXX-X)",
                "Date of Birth (Auto Age Calculator) & NADRA B-Form No",
                "Parent Mobile / WhatsApp (03XX-XXXXXXX) & Home Address",
                "Student Photo Upload (JPG/JPEG/PNG via Camera/Gallery SAF)",
            ],
            "entry_actions": "Save Student  |  Edit Record  |  View QR ID Card",
            "print_title": "Admission Register & Student ID Card",
            "print_sections": [
                "Print Option 1: Official General Admission Register (A4)",
                "Columns: S.No, Adm#, Date, Cat(D/G/P/F), Name, Father, DOB, B-Form, Class",
                "Filtered by selected Class or Search query automatically",
                "Print Option 2: Official Student QR Identity Card",
                "Shows School Crest, Photo, Adm No, Class HEX Banner, Scannable QR",
                "Auto-saves copy inside GPS Chambai/Admission folder",
            ],
            "print_actions": "Print Admission Register  |  Print Student ID Card  |  PDF",
            "blueprint_notes": "Each student card badge strictly inherits the exact Class HEX color from Image 004 (#00B050 to #FF0000). Selecting category D/G/P/F automatically links with SSR Enrolment Breakdown totals.",
        },
        {
            "num": "Module 03",
            "route": "other_attendance",
            "en": "QR Scanner & Daily Attendance",
            "ur": "کیو آر اسکینر اور روزانہ حاضری (اساتذہ و طلبہ)",
            "subtitle": "3-in-1 Unified Module: Teachers Attendance, Student Roll Call, Live Camera & Manual QR Scanner",
            "c1": "#00D084",
            "c2": "#00B87C",
            "files": "AttendanceSubmodule.tsx, TeacherAttendanceHomeView.tsx, TeacherAttendanceMarkView.tsx, QrScannerSubmodule.tsx",
            "storage": "gps_chambai_attendance, gps_chambai_teacher_attendance | Daily Attendance",
            "overview_en": "Consolidates Staff Attendance, Student Class-wise Roll Call, Monthly Attendance Statistics, and live QR Barcode Camera Scanner into one seamless module with 3 main tabs and WhatsApp parent alert integration.",
            "overview_ur": "اس ماڈیول میں 3 مین ٹیبز ہیں: اساتذہ کی حاضری (حاضر/غیر حاضر/رخصت/آن ڈیوٹی)، طلباء کی روزانہ حاضری، اور کیو آر کوڈ اسکینر جس سے سٹوڈنٹ کارڈ اسکین کر کے حاضری اور والدین کو واٹس ایپ میسج بھیجا جاتا ہے۔",
            "schema": "AttendanceRecord { id, studentId, classId, date, status:'Present'|'Absent'|'Leave'|'Late' } | TeacherAttendanceRecord { id, date, dayName, statusMap, timeIn, notes }",
            "entry_title": "3-Tab Attendance & QR Scan Interface",
            "entry_fields": [
                "Tab 1 (Teachers): Select Date -> Mark Present/Absent/Leave/On-Duty + Time-In",
                "Tab 2 (Students): Select Class (KG–5th) & Date -> Tap P / A / L / Late per student",
                "Tab 2 Monthly Stats: Beginning/End Enrolment, Total Attendance, Daily Average",
                "Tab 3 (QR Scanner): Live Camera Preview + Manual Adm/QR Token Input",
                "Scan Mode Toggle: School Check-In (آمد) <-> Check-Out (رخصت)",
                "WhatsApp Auto-Notify Toggle: Dispatch parent arrival/departure SMS/WA",
                "Prevent Duplicate Check: Guards against same-day duplicate marks",
            ],
            "entry_actions": "Save Attendance  |  Mark All Present  |  Start QR Camera",
            "print_title": "Daily & Monthly Attendance Registers",
            "print_sections": [
                "Print 1: Daily Teacher Attendance Sheet (A4 Portrait)",
                "Columns: S.No, P.No, Teacher Name, Designation, Time-In, Status, Remarks",
                "Print 2: Monthly Teacher Attendance Matrix (A4 Landscape, Days 1–31)",
                "Print 3: Student Class Daily & Monthly Attendance Register",
                "Includes StudentMonthlyAttendanceStats summary box at footer",
                "Dual Signature lines: Class Teacher & Head Teacher",
            ],
            "print_actions": "Print Daily Sheet  |  Print Monthly Register  |  Save PDF",
            "blueprint_notes": "Camera permission is requested natively via AndroidManifest CAMERA + getUserMedia fallback; includes manual ID search if device lacks camera or is offline.",
        },
        {
            "num": "Module 04",
            "route": "staff",
            "en": "Staff Directory & Faculty",
            "ur": "اسٹاف ڈیٹا اور اساتذہ ڈائریکٹری",
            "subtitle": "Head Teacher, PSHT, SPST, PST & Support Staff Records, Personal Numbers, CNIC & Photos",
            "c1": "#0A48FF",
            "c2": "#0066FF",
            "files": "src/components/modules/StaffDirectoryModule.tsx, TeacherStaffDirectoryView.tsx",
            "storage": "gps_chambai_staff, gps_chambai_official_teachers | Staff Data",
            "overview_en": "Manages complete personnel profiles for teaching and non-teaching staff including Personal Number, Father Name, BPS scale, Designation category, Qualification, CNIC, Assigned Class, Joining Date, and Status.",
            "overview_ur": "سکول کے تمام تدریسی و غیر تدریسی عملے کا مکمل ریکارڈ: پرسنل نمبر، نام (انگریزی و اردو)، ولدیت، عہدہ، بی پی ایس، تعلیمی قابلیت، شناختی کارڈ نمبر، تعیناتی کی تاریخ، تصویر اور پرنٹ ایبل سٹاف لسٹ۔",
            "schema": "StaffMember { id, name, urduName, fatherName, designation, bps, department, staffCategory, qualification, personalNo, cnic, contactNo, classTeacherOf, joiningDate, status, photoUrl }",
            "entry_title": "Add / Edit Staff Member Form Modal",
            "entry_fields": [
                "Personal No (P.No) & BPS Scale (e.g. BPS-12, 14, 15, 16)",
                "Full Name (English) & Urdu Name (اردو نام)",
                "Father Name & Validated CNIC (XXXXX-XXXXXXX-X)",
                "Category / Designation: [Head Teacher | PSHT | SPST | PST | Focal Person | Chowkidar]",
                "Department & Assigned Class Teacher (KG to Class 5)",
                "Academic & Professional Qualification (e.g. M.A / B.Ed / M.Ed)",
                "Mobile Contact Number & Date of Joining (YYYY-MM-DD)",
                "Status: [Active | On Leave | Transferred] + Staff Photo Upload (SAF)",
            ],
            "entry_actions": "Save Staff Profile  |  Edit Record  |  Delete with Confirm",
            "print_title": "Official Staff Directory Roster (A4)",
            "print_sections": [
                "Official GPS Chambai Kohat (EMIS: 16454) Header + Total Staff Count",
                "Table Columns: S.No, Photo, Personal No, Name & Father Name",
                "Columns Cont: Designation (BPS), Qualification, CNIC, Contact",
                "Columns Cont: Class Incharge, Joining Date & Current Status",
                "Includes Active / On Leave summary strip at bottom",
                "Prints cleanly via PrintPreviewModal & exports to PDF",
            ],
            "print_actions": "Print Staff Roster  |  Save PDF  |  Export to Folder",
            "blueprint_notes": "Staff list dynamically populates teacher dropdowns inside Time Table, Lesson Plans, Results, Attendance, and Classes modules automatically.",
        },
        {
            "num": "Module 05",
            "route": "gallery",
            "en": "School Photo & Media Gallery",
            "ur": "سکول فوٹو اور ایونٹس گیلری",
            "subtitle": "Categorized Campus & Event Albums, Multi-Format Media Upload, Full-Screen Lightbox & Download",
            "c1": "#FF8A00",
            "c2": "#FF5E00",
            "files": "src/components/modules/GalleryModule.tsx",
            "storage": "gps_chambai_gallery | Folder: GPS Chambai/Gallery",
            "overview_en": "Visual showcase documenting school infrastructure, classrooms, morning assembly, sports day, and prize ceremonies with category filter chips, full-screen lightbox viewer, and direct image/video file upload.",
            "overview_ur": "سکول کی تقریبات، کلاس رومز، کھیلوں، عمارت اور انعامات کی تصاویر اور ویڈیوز محفوظ کرنے کی گیلری۔ کیٹیگری فلٹر، فل سکرین لائٹ باکس ویو اور فوری ڈاؤنلوڈ کی سہولت۔",
            "schema": "GalleryItem { id, title, urduTitle, category, date, year, imageUrl, mediaType:'photo'|'video', videoUrl, description, achievementHighlight, photographerOrSource }",
            "entry_title": "Add Photo / Event Media Modal",
            "entry_fields": [
                "Photo Title (English) & Optional Urdu Title",
                "Category Filter: [Events | Classrooms | Sports | Infrastructure | Achievements]",
                "Event Date (YYYY-MM-DD) & Highlight / Achievement Badge",
                "Media Picker: Pick JPG / JPEG / PNG / WEBP Image (or MP4 Video)",
                "Multiple file support via Android Storage Access Framework",
                "Detailed Caption / Description & Photographer Credit",
            ],
            "entry_actions": "Save to Gallery  |  Open Lightbox  |  Delete Photo",
            "print_title": "Media Export & Printable Photo Catalog",
            "print_sections": [
                "Lightbox Full-Screen Viewer with Title, Date & Caption overlay",
                "Direct 1-Click Download of high-res original photo to device",
                "Auto-copies uploaded media into GPS Chambai/Gallery folder",
                "Printable School Gallery Activity Sheet (Thumbnail Grid)",
                "Supports filtering by Category or Year before export",
            ],
            "print_actions": "Download Image  |  Open Folder Copy  |  Print Sheet",
            "blueprint_notes": "Pre-populated with authentic GPS Chambai campus, classroom, plantation, and assembly photographs bundled under public/assets/aistudio/.",
        },
        {
            "num": "Module 06",
            "route": "videos",
            "en": "Educational Videos Hub",
            "ur": "تعلیمی ویڈیوز لائبریری",
            "subtitle": "YouTube Lecture Integration, Auto-Thumbnail Extraction, Local Video Upload & Embedded Player",
            "c1": "#0072FF",
            "c2": "#0099FF",
            "files": "src/components/modules/VideosModule.tsx",
            "storage": "gps_chambai_videos | Folder: GPS Chambai/Videos",
            "overview_en": "Class-wise educational video portal supporting both YouTube lecture URLs (with automatic Video ID & HD thumbnail extraction) and local MP4/WebM classroom video uploads with an inline player modal.",
            "overview_ur": "طلباء کے لیے کلاس وائز تعلیمی ویڈیوز اور یوٹیوب لیکچرز کا پورٹل۔ یوٹیوب لنک پیسٹ کرنے پر خودکار تھمب نیل بنتا ہے اور موبائل سے لوکل ویڈیو فائل بھی اپلوڈ کی جا سکتی ہے۔",
            "schema": "VideoItem { id, title, youtubeUrl, youtubeId, thumbnailUrl, videoDataUrl, classId, className, subject, duration, description, dateAdded }",
            "entry_title": "Add Educational Video Modal",
            "entry_fields": [
                "Source Type Switch: [YouTube URL] OR [Local Video File (MP4)]",
                "YouTube URL (auto-parses watch?v=, youtu.be/, shorts/, embed/)",
                "Video Title, Duration (e.g. 08:45) & Lesson Description",
                "Target Class Dropdown (Kachi – Class 5) & Subject Tag",
                "Local Video Picker (MP4/WebM/MOV stored persistently)",
            ],
            "entry_actions": "Save Video  |  Play Video Modal  |  Delete Video",
            "print_title": "Video Player & Lecture Index Sheet",
            "print_sections": [
                "Interactive Embedded Video Modal (YouTube iframe + HTML5 <video>)",
                "'Watch Directly in YouTube App' external intent button (ACTION_VIEW)",
                "Class-wise Color Chips matching Image 004 HEX values",
                "Printable Classroom Video Index List (Title, Class, Subject, Link)",
            ],
            "print_actions": "Play Inline  |  Open in YouTube  |  Print Video List",
            "blueprint_notes": "Regex extractor cleanly handles all YouTube URL formats and safely falls back to native external browser/YouTube app intent inside Android APK.",
        },
        {
            "num": "Module 07",
            "route": "books",
            "en": "Curriculum Textbooks Library",
            "ur": "درسی کتب (ٹیکسٹ بکس لائبریری)",
            "subtitle": "KP Textbook Board Curriculum (KG to Class 5), SAF PDF Upload, Interactive PDF Reader & Print Register",
            "c1": "#FF2A00",
            "c2": "#FF0800",
            "files": "src/components/modules/BooksAndGuidesModule.tsx, src/components/modules/PdfViewerModal.tsx",
            "storage": "gps_chambai_books | Folder: GPS Chambai/Books & Guides",
            "overview_en": "Digital textbook shelf organized by KP Primary Classes (KG/Kachi through Class 5) and official 10 subjects. Includes SAF PDF upload/edit, cover previews, inline PDF viewer with zoom/download, and printable book catalog.",
            "overview_ur": "خیبر پختونخوا ٹیکسٹ بک بورڈ کی تمام درسی کتب (کچی تا پنجم) کی ڈیجیٹل لائبریری۔ پی ڈی ایف کتابیں اپلوڈ، ترمیم، فل سکرین پی ڈی ایف ریڈر میں مطالعہ اور کتابوں کی فہرست پرنٹ کرنے کی مکمل سہولت۔",
            "schema": "Book { id, title, classId, className, subject, author, pages, coverColor, pdfFileName, pdfDataUrl, fileSize, dateAdded, type:'book', bookCondition:'New'|'Old' }",
            "entry_title": "Upload / Edit PDF Textbook Modal",
            "entry_fields": [
                "Category Switch: Curriculum Book (درسی کتاب)",
                "Target Class Selector (Kachi–ECE to Class 5 — filters valid subjects)",
                "Subject Dropdown (KP 10 Official Books: Urdu, English, Maths, etc.)",
                "Book Title, Author/Publisher & Total Pages Count",
                "PDF Document Picker (SAF .pdf / .doc / .docx) + Size calculation",
                "Cover Accent Color Picker (Auto-syncs with Class HEX color)",
            ],
            "entry_actions": "Save Textbook  |  Edit Book Info  |  Delete Book",
            "print_title": "PDF Reader & Book Register Printout",
            "print_sections": [
                "Modal: PdfViewerModal with Zoom +/-, Page Count & Fullscreen",
                "Direct Download Original PDF button (works via Relay/AndroidBridge)",
                "Print Book Catalog Button -> Prints Class-wise Book Inventory Table",
                "Columns: S.No, Book Title, Class, Subject, Type, Pages, File Size",
            ],
            "print_actions": "Read PDF  |  Download PDF  |  Print Book Register",
            "blueprint_notes": "Subject mapping follows KP rule: Kachi (ECE) strictly has 5 subjects (Urdu, English, Maths, Pashto, Drawing — no Nazra/GK), while Classes 1–5 include Nazra Quran and Drawing.",
        },
        {
            "num": "Module 08",
            "route": "guides",
            "en": "Teacher Study Guides Library",
            "ur": "اساتذہ رہنما کتب اور گائیڈز",
            "subtitle": "SNC Pedagogical Handbooks, ECE Activity Guides, Lesson Materials & PDF Upload/Reader",
            "c1": "#059669",
            "c2": "#047857",
            "files": "src/components/modules/BooksAndGuidesModule.tsx (guides filter tab), PdfViewerModal.tsx",
            "storage": "gps_chambai_books (type:'guide') | Folder: GPS Chambai/Books & Guides",
            "overview_en": "Dedicated Study Guides & Teacher Handbooks module sharing the Books engine while filtering specifically for Single National Curriculum (SNC) teaching handbooks, ECE guides, and classroom pedagogical PDFs.",
            "overview_ur": "اساتذہ کی رہنمائی کے لیے تدریسی گائیڈز، سنگل نیشنل کریکولم (SNC) ہینڈ بکس اور ای سی ای سرگرمی کتابوں کا علیحدہ ماڈیول۔ اس میں پی ڈی ایف گائیڈ اپلوڈ، سرچ، ریڈر اور پرنٹ شامل ہیں۔",
            "schema": "Book { id, title, classId, subject, author, pages, pdfFileName, pdfDataUrl, type:'guide', category:'Guide', description }",
            "entry_title": "Upload / Edit Teacher Guide Modal",
            "entry_fields": [
                "Type Auto-Locked/Selectable: Teacher Study Guide (رہنما کتاب)",
                "Guide Title & Description / Pedagogical Notes",
                "Grade Level (All Classes / ECE / Class 1–5) & Subject",
                "Author / Directorate (e.g. DCTE Abbottabad / KP E&SED)",
                "PDF / Document Upload Picker (PDF, DOC, DOCX, TXT)",
            ],
            "entry_actions": "Save Guide  |  Edit Guide  |  Search by Subject",
            "print_title": "Teacher Guide PDF Viewer & Catalog Print",
            "print_sections": [
                "Interactive PDF Reader Modal with Print & Download Toolbar",
                "Printable Teacher Guides & Handbooks Summary Table",
                "Shows Guide Title, Class Scope, Directorate/Author, Pages & Format",
                "Saves uploaded files persistently in IndexedDB / LocalStorage",
            ],
            "print_actions": "Open PDF Reader  |  Download Guide  |  Print List",
            "blueprint_notes": "Books and Guides share a unified component interface with separate Home cards (#FF2A00 vs #059669) matching the 8-card Home layout requirement.",
        },
        {
            "num": "Module 09",
            "route": "other",
            "en": "Others Operations Dashboard",
            "ur": "دیگر تعلیمی و دفتری ماڈیولز ڈیش بورڈ",
            "subtitle": "Central Hub Hosting Class, PTC Fund, Certificate, Struck Off, Timetable, Results, Exams, Lesson Plans, Diary, Demand, Office, SSR, AI & Backup",
            "c1": "#475569",
            "c2": "#334155",
            "files": "src/components/modules/OtherModule/OtherDashboard.tsx, ModuleManagerModal.tsx",
            "storage": "gps_chambai_customization (otherCardOrder, moduleLocationMap)",
            "overview_en": "Secondary operational hub accessible via the 8th Home Card or Bottom Nav 'Others' tab. Organizes all 14+ core administrative, exam, financial, and reporting submodules with Grid/List view switching and full card management.",
            "overview_ur": "ہوم اسکرین کے آٹھویں کارڈ یا نیچے موجود نیویگیشن بار کے 'دیگر' بٹن سے کھلنے والا مرکزی ڈیش بورڈ جس میں کلاسز، پی ٹی سی فنڈ، سرٹیفکیٹ، ٹائم ٹیبل، نتائج، امتحانات، لیسن پلان، ڈائری، ایس ایس آر اور بیک اپ شامل ہیں۔",
            "schema": "OTHER_CORE_MODULES: classes, ptc_fund, other_certificate, other_struck_off, other_timetable, other_results, other_exam_1, other_exam_2, other_lesson_plans, other_daily_diary, other_books_demand, other_office_data, ssr, other_ai, other_backup",
            "entry_title": "Dashboard Layout & Module Manager Controls",
            "entry_fields": [
                "Top Toolbar: Grid / List View Mode Toggle Button",
                "Action Bar 1: Create New Custom Module (custom_mod_*)",
                "Action Bar 2: Move Card (Swap Home <-> Others location)",
                "Action Bar 3: Rearrange Mode (Up/Down or Drag-and-Drop)",
                "Action Bar 4: Delete / Restore Hidden Modules",
            ],
            "entry_actions": "Tap Card -> Open Submodule  |  Save Dashboard Order",
            "print_title": "Submodule Launch & Quick Back Navigation",
            "print_sections": [
                "Every submodule inherits the top Back-to-Previous-Menu stack",
                "Zero APK download clutter (removed cleanly per design spec)",
                "Supports custom user-created modules placed directly inside Others",
                "All child modules feature dedicated A4 Print & Folder Export",
            ],
            "print_actions": "Navigate Submodule  |  Create Custom Module  |  Rearrange",
            "blueprint_notes": "Preserves user customizations across restarts via moduleLocationMap and customModules in AppCustomizationSettings.",
        },
        {
            "num": "Module 10",
            "route": "classes",
            "en": "Class Management (KG to Class 5)",
            "ur": "کلاسز مینجمنٹ (کچی تا جماعت پنجم)",
            "subtitle": "Image 003/004 Exact Colored Class Cards + Per-Class Students, Books, Results & Photo Tabs",
            "c1": "#00B050",
            "c2": "#059669",
            "files": "src/components/modules/ClassModule.tsx, src/utils/classColors.ts",
            "storage": "gps_chambai_classes, students, books, results | Folder: GPS Chambai/Class",
            "overview_en": "Displays the 6 official GPS Chambai classes using exact HEX colors from Image 004. Clicking any class opens a 4-tab class workspace showing that class's students, textbooks, exam results, teacher details, and class photo upload.",
            "overview_ur": "اس ماڈیول میں تمام 6 سرکاری کلاسز (کچی تا پنجم) اپنے مخصوص رنگوں کے ساتھ دکھائی جاتی ہیں۔ کسی بھی کلاس پر کلک کرنے سے اس کے طلباء، کتابیں، نتائج اور کلاس کی معلومات کے 4 علیحدہ ٹیبز کھلتے ہیں۔",
            "schema": "OFFICIAL_SIX_CLASSES: c-kachi(#00B050), c-1(#00B0F0), c-2(#FFC000), c-3(#FF3399), c-4(#CC00CC), c-5(#FF0000)",
            "entry_title": "Class Selection & 4-Tab Workspace",
            "entry_fields": [
                "6 Colored Cards: 01 Kachi, 02 Class 1, 03 Class 2, 04 Class 3, 05 Class 4, 06 Class 5",
                "Sub-Tab 1 (Students): Active students list + Quick View/Add redirect",
                "Sub-Tab 2 (Books): Mapped KP Textbooks for that specific grade",
                "Sub-Tab 3 (Results): Class exam results & DMC pass summary",
                "Sub-Tab 4 (Class Info): Assigned Class Teacher & Class Photo Upload",
                "Quick Edit Modal: Update Room No, Section & Class Photo (SAF)",
            ],
            "entry_actions": "Select Class  |  Switch Tab  |  Upload Class Photo",
            "print_title": "Class Comprehensive Summary (Print/PDF/Doc)",
            "print_sections": [
                "Class Colored Banner Header with Total Students, Books & Pass Rate",
                "Full Enrolled Student Roster Table (Adm#, Name, Father, B-Form)",
                "Curriculum Books Checklist for selected grade",
                "Class Examination Result Summary Table",
                "Export 1: Print Preview  |  Export 2: Real PDF  |  Export 3: Word (.doc)",
            ],
            "print_actions": "Print Summary  |  Save PDF  |  Export Word (.doc)",
            "blueprint_notes": "Must preserve exact HEX codes (#00B050, #00B0F0, #FFC000, #FF3399, #CC00CC, #FF0000) across Class cards, Admission badges, Timetable headers, Results cards, and Video tags.",
        },
        {
            "num": "Module 11",
            "route": "ptc_fund",
            "en": "PTC Fund & Council Governance",
            "ur": "پی ٹی سی فنڈ اور کونسل مینجمنٹ",
            "subtitle": "Capitation, Consumable & Petty Repair Grants, Voucher Entry, Bill Uploads, Council Members & Bank Info",
            "c1": "#2563EB",
            "c2": "#1D4ED8",
            "files": "src/components/modules/PtcFundModule.tsx",
            "storage": "gps_chambai_ptc_categorized_fund, ptc_members, ptc_info | PTC Fund",
            "overview_en": "Tracks Parent-Teacher Council (PTC) government grants across KP's 3 official heads (Capitation, Classroom Consumable, Petty Repair), receipt/expense vouchers with uploaded bill images/PDFs, council members roster, and bank details.",
            "overview_ur": "پیرنٹ ٹیچر کونسل (PTC) کے سرکاری فنڈز کی 3 مدات (کیپیٹیشن، کنزیومیبل، پیٹی ریپیئر) کا مکمل کھاتہ، واؤچر انٹری، بلوں کی تصاویر اپلوڈ، کونسل ممبران اور بینک اکاؤنٹ کی تفصیل اور مالیاتی رپورٹس۔",
            "schema": "PtcCategorizedFundData { allFund, categories:{ capitation, consumable, repair }, transactions:[{ id, category, type, date, description, amount, billAttachmentUrl }] } + PtcMember + PtcBankDetails",
            "entry_title": "4 Financial & Council Data Entry Modals",
            "entry_fields": [
                "Modal 1 (Receive All Fund): Financial Year, Grant Name, Total Rs, Ref No, Date",
                "Modal 2 (Divide Grant): Split Total into Capitation / Consumable / Petty Repair",
                "Modal 3 (Add Transaction): Grant Head, Type(Expense/Receipt), Title, Rs, Voucher#, Date",
                "Bill / Receipt Upload: Attach JPG/PNG/PDF voucher scan via SAF",
                "Tab 2 (PTC Council): Established Date, Bank Account, Branch Code, IBAN",
                "Modal 4 (Add PTC Member): Name, Role (Chairperson/Member), CNIC, Mobile, Status",
            ],
            "entry_actions": "Receive Fund  |  Divide Grants  |  Post Voucher",
            "print_title": "Official PTC Cash-Book & Financial Audit Report",
            "print_sections": [
                "School & PTC Council Bank Header (Account#, IBAN, Financial Year)",
                "3-Head Summary Table: Allocated vs Spent vs Remaining Balance (Rs)",
                "Complete Transaction Cash-Book Ledger with Voucher# & Dates",
                "PTC Council Member Signatures Table (Chairperson & Secretary)",
                "Multi-Format Export: Print Preview, Real PDF & Official Word (.doc)",
            ],
            "print_actions": "Print Financial Report  |  Export PDF  |  Export Word (.doc)",
            "blueprint_notes": "Automatically calculates live balance per grant head (`allocated - spent`) and warns before allowing expense exceeding head balance.",
        },
        {
            "num": "Module 12",
            "route": "other_certificate",
            "en": "School Leaving Certificate Issue",
            "ur": "سکول چھوڑنے کا سرٹیفکیٹ (SLC اجراء)",
            "subtitle": "Official KP E&SED School Leaving Certificate (EMIS 16454) with Auto-Student Fill & Dual Seal Print",
            "c1": "#7C3AED",
            "c2": "#6D28D9",
            "files": "src/components/modules/OtherModule/CertificateIssueSubmodule.tsx",
            "storage": "gps_chambai_certificates | Folder: GPS Chambai/Certificate Issue",
            "overview_en": "Generates serial-numbered official School Leaving Certificates (Original or Duplicate) linked directly with the Student Admission Register, recording withdrawal reason/status and producing an authentic A4 printable certificate.",
            "overview_ur": "طلباء کے لیے سرکاری سکول لیونگ سرٹیفکیٹ (اصلی یا مثنیٰ) جاری کرنے کا ماڈیول۔ طالب علم منتخب کرتے ہی داخلہ نمبر، ولدیت، تاریخ پیدائش اور کلاس خود بخود بھر جاتی ہے اور سرٹیفکیٹ A4 پر پرنٹ ہوتا ہے۔",
            "schema": "CertificateIssueRecord { id, studentId, studentName, fatherName, admissionNo, rollNo, classId, className, dob, admissionDate, certificateType:'Original'|'Duplicate', classStatus:'Promoted'|'Fail'|'Migration'|'Death', withdrawalDate, issueDate, remarks }",
            "entry_title": "Issue New Leaving Certificate Modal",
            "entry_fields": [
                "Search & Select Student (Auto-fills Name, Father Name, Adm#, Roll#, DOB)",
                "Certificate Type: [Original (اصلی)] or [Duplicate (مثنیٰ)]",
                "Class Status on Leaving: [Promoted | Fail | Migration | Death]",
                "Withdrawal Date & Certificate Issue Date (YYYY-MM-DD)",
                "Academic Remarks / Conduct (e.g. 'Good Character, Promoted to Next Class')",
                "Option to update Student Register status to 'CertificateIssued'",
            ],
            "entry_actions": "Issue Certificate  |  Edit Record  |  Delete Entry",
            "print_title": "Official A4 School Leaving Certificate (SLC)",
            "print_sections": [
                "KP Govt Emblem + 'SCHOOL LEAVING CERTIFICATE' + EMIS 16454 Serial#",
                "Official Bilingual Text Block with Student & Father Name, DOB (Figures & Words)",
                "Admission Date, Last Class Attended, Withdrawal Date & Promotion Status",
                "Conduct & Dues Clearance Declaration Paragraph",
                "Dual Signature Blocks: Class Teacher & Headmaster + Official Stamp",
            ],
            "print_actions": "Print Official SLC (A4)  |  Save PDF  |  Export Register",
            "blueprint_notes": "Marks generated document as standalone custom A4 certificate (`isStandaloneCustomDocument`) so PrintPreviewModal preserves its decorative border without double headers.",
        },
        {
            "num": "Module 13",
            "route": "other_struck_off",
            "en": "Struck Off & Re-Admission Register",
            "ur": "خارج شدہ طلباء اور دوبارہ داخلہ رجسٹر",
            "subtitle": "Track Struck-Off Withdrawals, Continuous Absence Logs & One-Click Student Re-Admission",
            "c1": "#E11D48",
            "c2": "#BE123C",
            "files": "src/components/modules/OtherModule/StruckOffSubmodule.tsx",
            "storage": "gps_chambai_struck_off, gps_chambai_students",
            "overview_en": "Manages students removed from the active roll due to continuous absence or migration, keeping a permanent historical register while offering a 1-click Re-Admission workflow back into active class rosters.",
            "overview_ur": "مسلسل غیر حاضری یا کسی اور وجہ سے خارج کیے گئے طلباء کا مکمل رجسٹر۔ اس میں خارج کرنے کی تاریخ و وجہ محفوظ رہتی ہے اور صرف ایک کلک پر طالب علم کو دوبارہ فعال (Re-Admit) کیا جا سکتا ہے۔",
            "schema": "StruckOffRecord { id, studentId, studentName, fatherName, admissionNo, rollNo, classId, className, struckOffDate, remarks, isRestored }",
            "entry_title": "Strike Off & Re-Admission Action Modals",
            "entry_fields": [
                "Strike Off Student Selector (Lists Active Students with Class Filter)",
                "Struck Off Date (YYYY-MM-DD)",
                "Reason / Remarks: [Continuous Absence | Migration | Parent Request | Other]",
                "Re-Admission Modal (for Struck-Off rows): Re-Admission Date & Remarks",
                "Syncs Student status automatically between 'Active' <-> 'StruckOff'",
            ],
            "entry_actions": "Strike Off Student  |  1-Click Re-Admit  |  Filter History",
            "print_title": "Struck-Off & Re-Admission Register Print",
            "print_sections": [
                "Official Register Header with Active Struck-Off vs Re-Admitted Totals",
                "Columns: S.No, Adm#, Student Name, Father Name, Class",
                "Columns Cont: Struck-Off Date, Reason/Remarks & Restoration Status",
                "Summary Footer + Head Teacher Verification Signature Block",
            ],
            "print_actions": "Print Struck-Off List  |  Save PDF  |  Backup Sync",
            "blueprint_notes": "Never hard-deletes student academic history; toggling Re-Admit restores the student seamlessly into Class, Attendance, and Results dropdowns.",
        },
        {
            "num": "Module 14",
            "route": "other_timetable",
            "en": "Weekly Class Timetable Matrix",
            "ur": "ہفتہ وار کلاس ٹائم ٹیبل",
            "subtitle": "Editable 7-Day x 7-Period Master Timetable with Teacher/Subject Allocation & Word/PDF Export",
            "c1": "#0284C7",
            "c2": "#0369A1",
            "files": "src/components/modules/OtherModule/TimetableSubmodule.tsx",
            "storage": "gps_chambai_timetable, gps_chambai_timetable_grid",
            "overview_en": "Provides an interactive 7-day (Monday–Sunday) by 7-period timetable grid with class selector, live cell editing, subject & teacher assignment, conflict/collision checks, and landscape printable output.",
            "overview_ur": "پیر تا ہفتہ/اتوار 7 پیریڈز پر مشتمل قابلِ ترمیم ٹائم ٹیبل سسٹم۔ ہر پیریڈ میں مضمون، استاد اور کمرہ درج کیا جا سکتا ہے اور پورا ٹائم ٹیبل A4 لینڈ سکیپ میں پرنٹ یا ورڈ/پی ڈی ایف میں محفوظ ہوتا ہے۔",
            "schema": "TimetableGridRow { day, dayUr, time, period1..period7 } & TimetableSlot { id, classId, dayOfWeek, periodNumber, startTime, endTime, subject, teacherName, room }",
            "entry_title": "Interactive 7-Period Timetable Grid Editor",
            "entry_fields": [
                "Class Selector (KG / Kachi to Class 5 — colored header badge)",
                "Day Rows: Monday, Tuesday, Wednesday, Thursday, Friday, Saturday",
                "Period Columns: Period 1 to Period 7 (Editable Subject + Teacher)",
                "Add Slot Modal: Start Time, End Time, Subject, Assigned Teacher, Room#",
                "Auto Conflict Check: Alerts if Teacher is double-booked in same period",
            ],
            "entry_actions": "Edit Cell Inline  |  Add Period Slot  |  Save Matrix",
            "print_title": "Official Weekly Timetable Sheet (Landscape)",
            "print_sections": [
                "A4 Landscape Header: GPS Chambai Kohat • Class Name & Academic Year",
                "Clean 7-Period Matrix Table with Time Slots (e.g. 08:00–08:40)",
                "Includes Break / Morning Assembly row highlights",
                "Direct Exports: Print Preview, Real PDF & Microsoft Word (.doc)",
            ],
            "print_actions": "Print Timetable  |  Save PDF  |  Export Word (.doc)",
            "blueprint_notes": "Maintains both structured slot records and a fast inline editable grid matrix so teachers can update schedules in seconds.",
        },
        {
            "num": "Module 15",
            "route": "other_results",
            "en": "Examination Results, DMC & Award List",
            "ur": "امتحانی نتائج، ڈی ایم سی (DMC) اور ایوارڈ لسٹ",
            "subtitle": "Marks Entry, Auto Grading, Official DMC Report Card with Crest Seal (Image 031) & Award List (Image 032)",
            "c1": "#D97706",
            "c2": "#B45309",
            "files": "ResultsSubmodule.tsx, AwardListImage032View.tsx, public/assets/aistudio/image_031.svg",
            "storage": "gps_chambai_results | Folder: GPS Chambai/Results",
            "overview_en": "Complete examination management suite offering subject-wise marks entry, automatic percentage/grade/position calculation, an authentic Detailed Marks Certificate (DMC) with official Crest watermark, and Image 032 Award List.",
            "overview_ur": "امتحانی نمبرات کے اندراج، خودکار فیصد، گریڈ اور پوزیشن نکالنے کا مکمل نظام۔ اس میں مہر/کریسٹ والا آفیشل DMC رپورٹ کارڈ اور ایوارڈ لسٹ (Excel، Word، JPG، PDF اور پرنٹ) شامل ہیں۔",
            "schema": "ExamResult { id, studentId, studentName, fatherName, rollNo, classId, examName, subjectMarks:[{ subject, total, obtained }], totalMaxMarks, totalObtainedMarks, percentage, grade, positionInClass, isPassed }",
            "entry_title": "Marks Entry & Award List Editor",
            "entry_fields": [
                "View Switch: [DMC Results Manager] <-> [Official Award List (Image 032)]",
                "Add/Edit Marks Modal: Select Class & Student + Exam Term (1st/2nd Semester)",
                "Dynamic Subject Rows: Urdu, English, Maths, Science/GK, Islamiat, Pashto, Nazra",
                "Auto Calculations: Total Marks, Obtained, Percentage (%), Grade (A+..F), Pass/Fail",
                "Award List Grid: Inline edit all students' marks in one sheet & auto-rank",
            ],
            "entry_actions": "Save Marks  |  Compute Ranks  |  Toggle Award List",
            "print_title": "DMC Report Card & Official Award List",
            "print_sections": [
                "Print 1: Individual Detailed Marks Certificate (DMC) with Image 031 Seal",
                "Shows Student Photo, Adm/Roll No, Marks in Figures & Words (numberToWordsEn)",
                "Print 2: Complete Class Result Gazette / Award List (Image 032 Format)",
                "Multi-Format Exports: Print, PDF, High-Res JPG, Excel (.xls) & Word (.doc)",
            ],
            "print_actions": "Print DMC (JPG/PDF)  |  Print Award List  |  Export Excel",
            "blueprint_notes": "Uses `numberToWordsEn` for official marks-in-words compliance on DMC certificates and embeds `image_031.svg` seal watermark.",
        },
        {
            "num": "Module 16",
            "route": "other_exam_1",
            "en": "1st & 2nd Semester Exam Papers",
            "ur": "فرسٹ اور سیکنڈ سمسٹر امتحانی پرچہ ساز",
            "subtitle": "Bilingual EN/UR Question Paper Generator with 9 Question Categories & Auto Marks Summation",
            "c1": "#0D9488",
            "c2": "#0F766E",
            "files": "src/components/modules/OtherModule/SemesterExamSubmodule.tsx",
            "storage": "gps_chambai_exam_papers | Folder: GPS Chambai/Examination",
            "overview_en": "Dual-route module (`other_exam_1` and `other_exam_2`) allowing teachers to compose bilingual English/Urdu examination question papers across 9 structured categories with automatic total marks calculation.",
            "overview_ur": "پہلے اور دوسرے سمسٹر کے امتحانی پرچے بنانے کا مکمل ٹول۔ اس میں مختصر سوالات، تفصیلی سوالات، الفاظ معنی، واحد جمع، متضاد، مذکر مؤنث، کہانی، درخواست اور مضمون سمیت 9 کیٹیگریز شامل ہیں۔",
            "schema": "SemesterExamPaper { id, semester, classId, className, subject, examDate, timeAllowed, languageMode:'en'|'ur'|'bilingual', isUrduRtl, questions:[{ id, category, text, urduText, marks, subItems }], totalMarks }",
            "entry_title": "Question Paper Builder & Bank Modal",
            "entry_fields": [
                "Paper Header Setup: Semester (1st/2nd), Class, Subject, Date, Time Allowed",
                "Language Mode Switch: [English LTR | Urdu RTL Nastaleeq | Bilingual]",
                "9 Categories: Short Qs, Detailed Qs, Words/Meanings, Singular/Plural,",
                "Antonyms, Masculine/Feminine, Story, Application & Essay Writing",
                "Question Input: Question Text (EN/UR), Marks & Sub-Items list",
                "Live Total Marks Sum + Quick Sample Question Bank Insert",
            ],
            "entry_actions": "Add Question  |  Reorder Questions  |  Save Paper",
            "print_title": "Official A4 Examination Question Paper",
            "print_sections": [
                "Paper Top Box: School Name, Exam Title, Class, Subject, Time, Max Marks",
                "Student Name / Roll Number Blank Fill Line Box",
                "Grouped & Numbered Question Sections with right/left-aligned Marks badges",
                "Proper RTL Nastaleeq formatting for Urdu/Islamiat/Pashto papers",
            ],
            "print_actions": "Print Exam Paper  |  Save PDF  |  Export Word (.doc)",
            "blueprint_notes": "Shared codebase handles both 1st Semester (`other_exam_1`) and 2nd Semester (`other_exam_2`) cleanly via props, preserving separate paper banks.",
        },
        {
            "num": "Module 17",
            "route": "other_lesson_plans",
            "en": "DCTE Teacher Lesson Plans",
            "ur": "اساتذہ کے روزانہ اسباق کی منصوبہ بندی (DCTE)",
            "subtitle": "Official Image 007 Format with SLOs (Knowledge/Skills/Attitude), Aids, 4-Step Table & Homework",
            "c1": "#0891B2",
            "c2": "#0E7490",
            "files": "LessonPlansSubmodule.tsx, LessonPlanImage007View.tsx",
            "storage": "gps_chambai_lesson_plans | Folder: GPS Chambai/Lesson Plans",
            "overview_en": "Teacher lesson planner aligned with Directorate of Curriculum & Teacher Education (DCTE) standards (Image 007), covering SLO domains, teaching aids checklist, 4-stage methodology table, assessment, and reflection.",
            "overview_ur": "محکمہ تعلیم و تربیتِ اساتذہ (DCTE) کے معیار کے عین مطابق لیسن پلان ماڈیول۔ اس میں تدریسی مقاصد (Knowledge, Skills, Attitude)، امدادی اشیاء، 4 مراحل کا تدریسی جدول، جائزہ اور ہوم ورک شامل ہیں۔",
            "schema": "LessonPlan { id, classId, subject, teacherName, date, duration, week, topic, knowledge, skills, attitude, previousKnowledge, teachingAids:{books,charts,whiteboard,multimedia}, introduction, steps:[4], practiceActivity, assessment, conclusion, homework, reflection }",
            "entry_title": "DCTE 12-Section Lesson Plan Form",
            "entry_fields": [
                "Header Info: Class, Subject, Teacher Name, Date, Duration (40 Min), Week",
                "Lesson Topic (EN / Urdu) & Previous Knowledge Check",
                "Teaching Aids Checkboxes: [Books | Charts | Whiteboard | Multimedia | Others]",
                "SLOs Breakdown: 1.Knowledge (Green) | 2.Skills (Blue) | 3.Attitude (Pink)",
                "Set Induction / Introduction + 4-Step Presentation Table (Teacher/Student/Time)",
                "Practice Activity, Assessment Methods, Conclusion, Homework & Reflection",
            ],
            "entry_actions": "Save Lesson Plan  |  Duplicate Template  |  Edit Plan",
            "print_title": "Image 007 Official A4 Lesson Plan Sheet",
            "print_sections": [
                "Official DCTE / GPS Chambai Grid Layout (Image 007 visual structure)",
                "Color-coded SLO badges (Knowledge, Skills, Attitude) + Aids checkboxes",
                "Full 4-Step Instructional Matrix Table with Timing breakdown",
                "Assessment, Homework & Teacher Reflection footer + Print/PDF/Word buttons",
            ],
            "print_actions": "View Image 007 Format  |  Direct Print  |  Save Real PDF",
            "blueprint_notes": "Emits standalone HTML document (`<!DOCTYPE html>`) with Jameel Noori Nastaleeq injected so multi-lingual Urdu/English lesson plans print identically to physical registers.",
        },
        {
            "num": "Module 18",
            "route": "other_daily_diary",
            "en": "Student Daily Diary & Homework",
            "ur": "طلباء کی روزانہ تعلیمی ڈائری اور ہوم ورک",
            "subtitle": "Daily Classwork & Homework Logger by Class/Subject with Urgent Notice Flag & Printable Diary Slips",
            "c1": "#8B5CF6",
            "c2": "#7C3AED",
            "files": "src/components/modules/OtherModule/DailyDiarySubmodule.tsx",
            "storage": "gps_chambai_daily_diaries",
            "overview_en": "Allows class and subject teachers to log daily classroom teaching activities alongside assigned homework, due dates, and special parent instructions with urgent highlights and printable diary distribution slips.",
            "overview_ur": "روزمرہ کلاس ورک اور گھر کے کام (ہوم ورک) کا ریکارڈ رکھنے کے لیے روزانہ ڈائری ماڈیول۔ اساتذہ مضمون کے لحاظ سے کام، تاریخِ واپسی اور والدین کے لیے خصوصی ہدایات درج کر کے پرنٹ یا واٹس ایپ شیئر کر سکتے ہیں۔",
            "schema": "StudentDailyDiaryItem { id, classId, className, date, subject, classworkActivity, homeworkTask, dueDate, teacherName, specialInstructions, urgentNotice, parentNotified }",
            "entry_title": "New Daily Diary Entry Modal",
            "entry_fields": [
                "Class Selector (KG – Class 5) & Diary Date (YYYY-MM-DD)",
                "Subject Name & Assigned Teacher Name",
                "Classwork Taught Today (تدریسی سرگرمی / کلاس ورک)",
                "Assigned Homework Task (گھر کا کام / ہوم ورک)",
                "Submission Due Date & Parent Special Instructions",
                "Urgent Notice Toggle Checkbox + Parent Notification Trigger",
            ],
            "entry_actions": "Save Diary Entry  |  Filter by Date/Class  |  Edit/Delete",
            "print_title": "Printable Daily Homework Diary Slip",
            "print_sections": [
                "Date & Class-Colored Header (GPS Chambai Kohat)",
                "Subject-wise Table: Subject | Classwork | Homework | Due Date",
                "Highlighted Parent Instructions & Urgent Notice Callout Box",
                "Teacher Signature & Parent Checked Signature lines",
            ],
            "print_actions": "Print Daily Diary  |  Save PDF  |  Send Parent Alert",
            "blueprint_notes": "Supports full bilingual RTL Nastaleeq textarea inputs so Urdu & Islamiat homework tasks render cleanly on screen and print slips.",
        },
        {
            "num": "Module 19",
            "route": "other_books_demand",
            "en": "Book Demand & Received Register",
            "ur": "مفت درسی کتب کی طلب اور وصولی رجسٹر",
            "subtitle": "4-Tab Inventory: Received Sheet, New/Old Book Demand Entry, Old Books Stock & KP Official Subjects",
            "c1": "#EA580C",
            "c2": "#C2410C",
            "files": "BooksDemandSubmodule.tsx, src/components/common/AnnualBooksReceivedTable.tsx",
            "storage": "gps_chambai_books_demand, gps_chambai_old_books, gps_chambai_kp_subjects",
            "overview_en": "Upgraded Free Textbooks Management system tracking annual government demand vs received vs distributed quantities, explicitly distinguishing New Books vs Old Reused Stock across all KP curriculum classes.",
            "overview_ur": "سرکاری مفت درسی کتب کی سالانہ ڈیمانڈ، موصول شدہ کتابوں اور پرانی کتابوں کے سٹاک کا مکمل حساب۔ نئی اور پرانی کتابوں کا الگ اندراج، تعداد میں ترمیم و حذف اور سرکاری چالان پرنٹ شامل ہے۔",
            "schema": "BooksDemandItem { id, classId, subject, bookCategory:'New'|'Old', demandedQty, receivedQty, distributedQty, academicYear, challanNo, demandDate, receivingDate } + OldBookStockItem",
            "entry_title": "4-Tab Books Inventory & Entry Modals",
            "entry_fields": [
                "Tab 1 (Received Sheet): Annual Class x Subject Books Matrix Grid",
                "Tab 2 (Demand & Received): Add New Book Entry OR Old Book Entry Modal",
                "Quantity Controls: Demanded Qty | Received Qty | Distributed Qty + Edit/Delete",
                "Challan No, Academic Year (2026-2027) & Receiving Date",
                "Tab 3 (Old Books Stock): Usable Old Books Inventory by Class/Condition",
                "Tab 4 (KP Official Subjects): Manage Official Curriculum Subject Mappings",
            ],
            "entry_actions": "Add New/Old Entry  |  Update Quantities  |  Save Permanent",
            "print_title": "Annual Textbooks Challan & Distribution Report",
            "print_sections": [
                "KP Free Textbooks Distribution Header (EMIS 16454 & Academic Session)",
                "Class-wise Demand vs Received vs Balance/Old Books Breakdown",
                "Clear Visual Badges distinguishing NEW vs OLD Book Quantities",
                "Challan Reference Numbers & Head Teacher Verification Block",
            ],
            "print_actions": "Print Textbooks Challan  |  Save PDF  |  Export Sheet",
            "blueprint_notes": "Cleanly separates New textbook receipts from Old reusable stock so annual government demand calculations are accurate.",
        },
        {
            "num": "Module 20",
            "route": "other_office_data",
            "en": "Office Data, Orders & Settings",
            "ur": "دفتری ریکارڈ، سرکاری آرڈرز اور سکول سیٹنگز",
            "subtitle": "Multi-Format Official Circulars, Orders & Performas Repository (PDF/Word/Excel/Image/TXT) + School Settings",
            "c1": "#4F46E5",
            "c2": "#4338CA",
            "files": "OfficeDataSubmodule.tsx, OfficeSubmodule.tsx, SettingsModule.tsx",
            "storage": "gps_chambai_office_docs, gps_chambai_settings | Folder: GPS Chambai/Office Data",
            "overview_en": "Central digital filing cabinet for DEO/Directorate Notifications, Transfer Orders, Performas, and Circulars with full SAF multi-format upload, dispatch reference search, plus global School Settings configuration.",
            "overview_ur": "ڈی ای او آفس کے نوٹیفیکیشنز، تبادلہ آرڈرز، سرکلرز اور پرفارماز کا ڈیجیٹل ریکارڈ روم۔ اس میں PDF، Word، Excel، Text اور تصاویر اپلوڈ کرنے، سرچ کرنے اور پرنٹ/ڈاؤنلوڈ کی سہولت موجود ہے۔",
            "schema": "OfficeDocument { id, title, urduTitle, category:'Notification'|'Order'|'Performa'|'Circular', refNo, date, issuingAuthority, fileFormat, fileName, fileSize, fileDataUrl, status }",
            "entry_title": "Upload Official Order / Document Modal",
            "entry_fields": [
                "Document Title & Optional Urdu Title",
                "Category: [Notification | Order | Performa | Circular]",
                "Reference / Dispatch No (e.g. DEO-KHT/2026/412) & Issue Date",
                "Issuing Authority (e.g. DEO Male Kohat / E&SED KP)",
                "Multi-Format SAF Upload: PDF, DOC, DOCX, XLS, XLSX, JPG, PNG, TXT",
                "Office Settings Panel: School Name EN/UR, Year, Passing %, Headmaster",
            ],
            "entry_actions": "Upload Document  |  Search by Ref#  |  Edit Status",
            "print_title": "Document Viewer, Dispatch Register & Settings Print",
            "print_sections": [
                "Inline Preview Modal for uploaded Images and PDF documents",
                "1-Click Original File Download (.pdf / .docx / .xlsx / .txt)",
                "Printable Office Correspondence & Dispatch Register Table",
                "Auto-logs every file inside GPS Chambai/Office Data folder",
            ],
            "print_actions": "Preview / Download File  |  Print Office Register  |  Save PDF",
            "blueprint_notes": "Accepts all 9 required document & image MIME types persistently via DataURL/Base64 storage so files survive app restarts offline.",
        },
        {
            "num": "Module 21",
            "route": "ssr",
            "en": "School Status Report (SSR 16-Page)",
            "ur": "سکول سٹیٹس رپورٹ (16 صفحات پر مشتمل سرکاری پرفارما)",
            "subtitle": "Complete Digitized 16-Page KP E&SED Self-Reporting Performa with Real-Time Autosave & Full PDF Export",
            "c1": "#0F766E",
            "c2": "#115E59",
            "files": "SsrModule.tsx, src/services/ssrStorageService.ts, src/services/ssrExportService.ts",
            "storage": "SSR IndexedDB + gps_chambai_basic_facilities, enrolment keys | Folder: SSR",
            "overview_en": "Digitizes every single page of the 16-page KP Elementary & Secondary Education Department School Status Report (SSR) performa, including School Profile, Enrolment D/G/P/F, 13-Month April–March Register, WASH, Buildings, Staff, PTC, and Assets.",
            "overview_ur": "محکمہ تعلیم خیبر پختونخوا کے 16 صفحات پر مشتمل سرکاری سکول سٹیٹس رپورٹ (SSR) پرفارما کا مکمل ڈیجیٹل ورژن۔ اس میں بنیادی سہولیات، داخلہ کیٹیگریز، سالانہ ماہانہ رجسٹر، عملہ، فرنیچر، آٹو سیو اور مکمل 16 صفحاتی PDF ایکسپورٹ شامل ہے۔",
            "schema": "16 Pages State + BasicFacilities { roomsCount, toiletsCount, hasWater, hasElectricity, hasSolarPlant } + MonthlyEnrolmentRow[13] + ClassEnrolmentBreakdown[6]",
            "entry_title": "16-Page Stepper & Editable Performa Forms",
            "entry_fields": [
                "Page Navigator Strip: Direct Jump across Pages 1 to 16 + Progress %",
                "Pages 1–3: Basic School Info, Building Ownership, Classrooms & Furniture",
                "Pages 4–6: Class-wise Enrolment (D/G/P/F) & 13-Row April–March Register",
                "Pages 7–10: Drinking Water, Toilets (WASH), Boundary Wall, Solar & Electricity",
                "Pages 11–13: Sanctioned vs Filled Staff Posts, Qualifications & Training",
                "Pages 14–16: PTC Fund Accounts, Textbooks Received, Sports & Head Declaration",
            ],
            "entry_actions": "Real-Time Autosave  |  Validate Pages  |  Sync with Modules",
            "print_title": "Complete 16-Page Official SSR PDF Document",
            "print_sections": [
                "Generates multi-page A4 Official SSR Performa PDF (SsrExportService.savePdf)",
                "Matches Government KP Education Department layout tables & checkboxes",
                "Includes EMIS 16454 watermark, Circle Jarma & District Kohat stamps",
                "Saves directly to GPS Chambai/SSR folder & downloads to device",
            ],
            "print_actions": "Print All 16 Pages  |  Export Complete SSR PDF  |  Word",
            "blueprint_notes": "Uses dedicated `ssrStorageService` + `ssrExportService` to handle large 16-page structured forms cleanly without blocking the UI thread.",
        },
        {
            "num": "Module 22",
            "route": "other_ai",
            "en": "Smart Teaching Tools (AI Suite)",
            "ur": "سمارٹ تدریسی ٹولز (ورک شیٹس اور کوئز جنریٹر)",
            "subtitle": "Multi-Model Teaching Assistants (ChatGPT, Gemini, DeepSeek, Copilot, Claude, Meta) + Printable Worksheet Builder",
            "c1": "#9333EA",
            "c2": "#7E22CE",
            "files": "src/components/modules/OtherModule/AiPortalSubmodule.tsx",
            "storage": "Folder: GPS Chambai/AI Teaching Suite",
            "overview_en": "Teacher productivity suite featuring Image 035 emblem, 6 one-tap AI model launch portals, ready-to-copy pedagogical prompt templates, and an offline/bilingual Worksheet, Quiz & Parent Letter builder with instant PDF export.",
            "overview_ur": "اساتذہ کی تدریسی معاونت کے لیے سمارٹ ٹولز ماڈیول۔ اس میں 6 مقبول AI پلیٹ فارمز کے فوری لنکس، اردو و انگریزی ورک شیٹس، کوئز، اور والدین کے لیے خطوط تیار کر کے پرنٹ یا PDF میں محفوظ کرنے کی سہولت موجود ہے۔",
            "schema": "Tool Modes: 6 External AI Portals + Template Prompts + Custom Printable Worksheet / Quiz / Notice Composer",
            "entry_title": "Worksheet, Quiz & Prompt Composer",
            "entry_fields": [
                "AI Model Quick Launchers: ChatGPT, Gemini, DeepSeek, Copilot, Claude, Meta AI",
                "Prompt Category Chips: Urdu Lesson, Math Quiz, Science Activity, Parent Notice",
                "Worksheet Editor: Target Class (KG–5th), Subject, Topic & Title",
                "Content Builder: Add Questions / MCQs / Blanks / Urdu RTL Paragraphs",
                "1-Click Copy Prompt Button for seamless paste into any AI portal",
            ],
            "entry_actions": "Generate Template  |  Copy Prompt  |  Open AI Portal",
            "print_title": "Printable Classroom Worksheet & Quiz PDF",
            "print_sections": [
                "Official GPS Chambai Classroom Worksheet Header (Name, Class, Date)",
                "Clean Bilingual Questions & Answer Lines formatted for photocopying",
                "Real A4 PDF Generation (`exportAndSaveRealPdf`) + Browser Print",
                "Automatically archives copy in GPS Chambai/AI Teaching Suite",
            ],
            "print_actions": "Print Worksheet  |  Save Real PDF  |  Save to Folder",
            "blueprint_notes": "External portal buttons use `android.intent.action.VIEW` inside the Android APK so links open smoothly in Chrome or installed AI apps.",
        },
        {
            "num": "Module 23",
            "route": "other_backup",
            "en": "Backup & Restore Center",
            "ur": "مکمل ڈیٹا بیس بیک اپ اور بحالی",
            "subtitle": "Zero Google Drive / Zero Accidental Reset: Timestamped Full JSON Export, Media ZIP & Validated Safe Restore",
            "c1": "#1E293B",
            "c2": "#0F172A",
            "files": "src/components/modules/OtherModule/BackupRestoreSubmodule.tsx",
            "storage": "All 38 LocalStorage Keys | Folder: GPS Chambai/Backup & Restore",
            "overview_en": "Redesigned offline-first safety module exporting the entire school database (students, staff, classes, PTC, books, results, timetable, diaries, SSR, uploaded files) to timestamped JSON (`GPS_Chambai_Backup_YYYY-MM-DD.json`) or full media ZIP with validated confirmation restore.",
            "overview_ur": "پوری ایپلیکیشن کا مکمل ڈیٹا (طلباء، اساتذہ، فنڈز، نتائج، کتابیں، ٹائم ٹیبل اور اپلوڈ شدہ فائلیں) محفوظ طریقے سے تاریخ کے ساتھ JSON یا ZIP فائل میں ایکسپورٹ اور تصدیقی سکرین کے بعد محفوظ ری اسٹور کرنے کا نظام۔",
            "schema": "BackupPayload { app:'GPS Chambai', version:'1.6.0', timestamp, keys:Record<38 Keys>, recordCounts:{ students, staff, classes, books, ptc, results, officeDocs } }",
            "entry_title": "Backup Export & JSON Restore Validation",
            "entry_fields": [
                "Action 1: Export Full Database JSON (`GPS_Chambai_Backup_YYYY-MM-DD.json`)",
                "Action 2: Export Complete Media & Files ZIP Archive",
                "Action 3: Individual Module Backup Chips (Students, Staff, PTC, Results, SSR)",
                "Action 4: Select Existing JSON Backup File via Android SAF File Picker",
                "Validation Preview Modal: Displays Backup Date, Version & Record Counts",
                "Strict Confirmation Guard: Requires explicit user approval before restoring",
            ],
            "entry_actions": "Export JSON  |  Export Full ZIP  |  Validate & Restore",
            "print_title": "Backup Verification & Storage Destination",
            "print_sections": [
                "Saves directly to internal 'GPS Chambai/Backup & Restore' folder",
                "Supports Android File-Saving Interface (`showSaveFilePicker` / Relay)",
                "Displays integrity check summary (Valid vs Corrupted JSON warning)",
                "Google Drive & dangerous 'Reset All Database' removed permanently",
            ],
            "print_actions": "Download Backup File  |  Save via SAF  |  Confirm Restore",
            "blueprint_notes": "Implements strict JSON structure validation before touching any LocalStorage key so invalid files can never corrupt existing school data.",
        },
        {
            "num": "Module 24",
            "route": "search",
            "en": "Global Search & Notifications",
            "ur": "گلوبل سرچ اور سکول اطلاعات سینٹر",
            "subtitle": "Instant Cross-Module Record Finder (`search`) + Live Categorized Alert Feed & Unread Badge (`notifications`)",
            "c1": "#0284C7",
            "c2": "#EC4899",
            "files": "src/components/modules/GlobalSearchModule.tsx, src/components/modules/NotificationsModule.tsx",
            "storage": "gps_chambai_notifications + live read across all modules",
            "overview_en": "Powers two primary bottom-navigation tabs: Global Search indexes students, staff, books, gallery, and office documents with 1-tap navigation to target modules; Notifications manages academic, attendance, finance, and system alerts with real-time unread counters.",
            "overview_ur": "باٹم نیویگیشن بار کے دو اہم حصے: 'تلاش' جو سٹوڈنٹس، سٹاف، کتب، گیلری اور آفس آرڈرز میں فوری سرچ کر کے متعلقہ سکرین پر لے جاتا ہے، اور 'اطلاعات' جو تازہ ترین سکول الرٹس اور ریڈ/ان ریڈ بیج سنبھالتا ہے۔",
            "schema": "AppNotificationItem { id, title, message, category:'admission'|'attendance'|'books'|'finance'|'exam'|'system', date, isRead, read, targetScreen }",
            "entry_title": "Search Filter Bar & Add Notification Form",
            "entry_fields": [
                "Search Input: Instant match by Student Name, Adm#, B-Form, CNIC, Book, Order#",
                "Category Filter Pills: [All | Students | Staff | Books | Orders | Gallery]",
                "Notifications Screen Filter: [All | Unread | Admission | Exam | Finance]",
                "Create Alert Modal: Title, Message, Category, Target Jump Screen, Date",
                "Batch Actions: Mark Single Read | Mark All Read | Clear Read Alerts",
            ],
            "entry_actions": "Jump to Match  |  Mark Read  |  Post Notification",
            "print_title": "Search Results & Notice Board Print",
            "print_sections": [
                "Live BottomNav Red Badge updates via `gps-notifications-updated` event",
                "Tap any notification -> automatically navigates to linked targetScreen",
                "Printable Notice Board Circulars & Search Result List Summary",
                "Shows Timestamp, Category Badge, Title & Full Alert Description",
            ],
            "print_actions": "Navigate Target Screen  |  Print Notices  |  Export",
            "blueprint_notes": "Global Search reads live LocalStorage state across all entities so newly admitted students or uploaded books appear instantaneously without re-indexing.",
        },
        {
            "num": "Module 25",
            "route": "profile",
            "en": "Profile, HIRS CV, Stamps & WhatsApp",
            "ur": "استاد پروفائل، ایچ آئی آر ایس سی وی، سروس بک، مہریں اور واٹس ایپ",
            "subtitle": "HIRS A4 CV (Image 029), Digital Card, 23-Pg Service Book PDF, ECE Orders, Official Stamps & WhatsApp API",
            "c1": "#9333EA",
            "c2": "#7E22CE",
            "files": "ProfileCustomizationModule.tsx, ProfileCvA4View.tsx, SchoolAboutSection.tsx, profile/*.tsx",
            "storage": "gps_chambai_hirs_cv, school_about, signatures_stamp, whatsapp_settings",
            "overview_en": "Rich 3-tab executive hub (`Teacher Profile`, `WhatsApp Alerts`, `School About Me`) housing Teacher Muhammad Irfan's editable A4 HIRS CV, 23-page Service Book PDF, ECE/UNICEF orders, Official Stamps/Signatures (Images 019–022), Digital ID Card, and Meta WhatsApp Cloud API integration.",
            "overview_ur": "پروفائل ٹیب میں 3 بڑے سیکشن ہیں: (1) استاد محمد عرفان کی مکمل ایڈیٹیبل A4 HIRS سی وی، ڈیجیٹل کارڈ، 23 صفحات کی سروس بک PDF، سرکاری مہریں اور دستخط، ای سی ای آرڈرز؛ (2) والدین کے لیے واٹس ایپ کلاؤڈ API الرٹ سسٹم؛ (3) سکول کے بارے میں مکمل پروفائل۔",
            "schema": "HirsCvData (Personal, Contact, Education[], Postings[], BPS[], Cadre, Bank) + SchoolAboutData (EMIS, DDO, History, 4 Links) + OfficialSignaturesAndStamp + WhatsAppSettings",
            "entry_title": "3-Tab Profile, WhatsApp & About Editor",
            "entry_fields": [
                "Tab 1 (Profile): Live Edit Mode for HIRS CV rows (Edu, Postings, BPS, Bank)",
                "Quick Modals: Digital Card | 23-Pg Service Book PDF | ECE Orders (024–026)",
                "Official Stamps Manager: Upload/Download Signature 1, Signature 2, School Stamp",
                "Tab 2 (WhatsApp): Parent Directory, IN/OUT/General Templates & Alert Logs",
                "Tab 3 (School About): Edit EMIS, DDO, History, Vision & 4 Official Links",
                "4 Official Links: Facebook, YouTube, WhatsApp Community & IEMIS Portal",
            ],
            "entry_actions": "Edit CV Rows  |  Save WhatsApp Templates  |  Save About",
            "print_title": "A4 HIRS CV, Service Book & Prospectus Print",
            "print_sections": [
                "Print 1: Authentic Image 029 A4 Portrait HIRS CV (1-Click PDF & JPG)",
                "Print 2: 23-Page Teacher Service Book Viewer (`pdf_23_95f6e1ac.pdf`) Print",
                "Print 3: ECE Directorate & UNICEF Certificate Viewer Zoom/Print/Download",
                "Print 4: School About Me Prospectus A4 Document & WhatsApp Dispatch Log",
            ],
            "print_actions": "Print HIRS CV (A4/JPG)  |  Print Service Book  |  Print About",
            "blueprint_notes": "Social links intentionally restricted to the 4 active official channels (Facebook, YouTube, WhatsApp, IEMIS) with Instagram/LinkedIn/Twitter removed per final specification.",
        },
        {
            "num": "Module 26",
            "route": "custom_mod_*",
            "en": "Customization Studio & Custom Modules",
            "ur": "کسٹمائزیشن سٹوڈیو اور کسٹم ماڈیول مینیجر",
            "subtitle": "8-Tab Visual Studio (Themes, Gradients, Card Images, Wallpapers, Icons) + Unlimited User Custom Modules",
            "c1": "#0F172A",
            "c2": "#4F46E5",
            "files": "HomeCustomizationModal.tsx, ModuleManagerModal.tsx, CustomUserModuleScreen.tsx, PrintPreviewModal.tsx",
            "storage": "gps_chambai_customization (customThemes, cardAdvancedConfigs, customModules, fileFormatIcons)",
            "overview_en": "Empowers users to completely restyle every card (solid, 2/3-stop gradients, angle, opacity, radius, shadows, background images, custom icons), apply global wallpapers with blur/brightness, customize bottom buttons, and create brand-new custom modules with record storage.",
            "overview_ur": "ایپ کی ظاہری شکل بدلنے کا مکمل سٹوڈیو جس میں 8 ٹیبز ہیں: رنگ و گریڈیئنٹ، کارڈز کی ترتیب، انگریزی/اردو نام تبدیلی، کارڈ تصاویر، بیک گراؤنڈ وال پیپر، بٹن سٹائل، آئیکون لائبریری اور نئے کسٹم ماڈیولز بنانے کا مکمل سسٹم۔",
            "schema": "AppCustomizationSettings (themeMode, cardColors, cardAdvancedConfigs, wallpaperConfig, homeBottomButtonsConfig, customModules[], deletedModuleIds[])",
            "entry_title": "8-Tab Customization Studio & Module Creator",
            "entry_fields": [
                "Tabs 1–4: Movement/Order | Colors & Multi-Stop Gradients | Rename EN/UR | Pictures",
                "Tabs 5–8: Home/App Wallpapers (Blur/Dim) | Bottom 4 Buttons | Card Icons | File Icons",
                "Create Custom Module: Enter Name EN/UR, Desc, Gradient, Icon, Home/Others Location",
                "Custom Module Records Screen: Built-in Add/Edit/Delete Record + Attachment Upload",
                "Global Print Preview Modal: Orientation Toggle, Direct Print, PDF, Word (.doc)",
            ],
            "entry_actions": "Apply Theme  |  Create Custom Module  |  Restore Defaults",
            "print_title": "Global PrintPreviewModal & Custom Module Print",
            "print_sections": [
                "PrintPreviewModal intercepts all module print jobs across the app",
                "Offers A4 Portrait / Landscape switch + live styled preview iframe",
                "Buttons: Native Print (AndroidBridge/Browser) | Save PDF | Export Word",
                "Custom User Modules also support printing their record tables & attachments",
            ],
            "print_actions": "Print Document  |  Export Real PDF  |  Download Word",
            "blueprint_notes": "Global `gps-customization-updated` custom event immediately re-renders Header, HomeScreen, OtherDashboard, and Module cards without page reload.",
        },
    ]


def load_all_prompts():
    # Dynamically load 54 historical prompts from scripts/build_prompts.py
    spec = importlib.util.spec_from_file_location("build_prompts_mod", "scripts/build_prompts.py")
    # Read only the prompts list safely without re-writing archive files
    with open("scripts/build_prompts.py", "r", encoding="utf-8") as fp:
        code = fp.read()
    marker = "# Write individual prompt files and master prompt file"
    list_code = code.split(marker)[0]
    ns = {}
    exec("import os, sys\n" + list_code.split("os.makedirs(PROMPTS_DIR")[0] + "\nPROMPTS_DIR='/tmp'\n" + list_code.split("os.makedirs(PROMPTS_DIR, exist_ok=True)\n")[1], ns)
    all_prompts = list(ns["prompts"])

    # Append recent session prompts 0055 to 0063
    recent_prompts = [
        {
            "id": "0055",
            "type": "LATEST SESSION PROMPT (v1.6.0 Complete App Redesign & Functional Upgrade)",
            "date": "2026-11-11 09:00:00 UTC",
            "title": "GPS Chambai v1.6.0 Redesign: 8 Home Cards, Exact Class Colors, Permissions, Backup & Module Upgrades",
            "module": "Full Application Redesign (Parts 1–20)",
            "status": "Implemented & Verified in v1.6.0",
            "files": ["HomeScreen.tsx", "ClassModule.tsx", "AdmissionModule.tsx", "BackupRestoreSubmodule.tsx", "BottomNav.tsx", "BooksDemandSubmodule.tsx"],
            "text": (
                "PROJECT: GPS CHAMBAI SCHOOL MANAGEMENT APPLICATION — COMPLETE REDESIGN, BUG FIXES, FEATURE ENHANCEMENT AND ANDROID APK GENERATION.\n"
                "• Part 1: Redesign Home Screen to display exactly 8 compact gradient cards in a 2x4 grid (Admission, QR Scanner, Staff Data, Gallery, Videos, Books, Guides, Others) with monochrome icons and compact green header; move Class & PTC Fund into Others; remove Build/Download APK clutter from Home.\n"
                "• Part 2: Class Module inside Others showing 6 classes (KG/Kachi to Class 5) using exact Image 004 HEX colors (#00B050, #00B0F0, #FFC000, #FF3399, #CC00CC, #FF0000).\n"
                "• Part 3: Global Printing & SAF File Upload Permissions supporting JPG, JPEG, PNG, PDF, DOC, DOCX, XLS, XLSX, TXT persistently.\n"
                "• Part 4: Backup & Restore — Remove Google Drive & Reset All Database; fix Export Full Database JSON (`GPS_Chambai_Backup_YYYY-MM-DD.json`) & Validated Restore Confirmation.\n"
                "• Part 5–7+: Modern 5-item Navigation Bar (Home, Search, Others, Notifications, Profile), Book Demand & Received (New/Old + Add/Edit/Delete), Admission Categories (D/G/P/F), Lesson Plans Image 007, Award List Image 032 & DMC Crest Image 031, HIRS CV Image 029 & Service Book."
            ),
        },
        {
            "id": "0056",
            "type": "LATEST SESSION PROMPT (Dependency Fix)",
            "date": "2026-11-12 10:15:00 UTC",
            "title": "Fix Build & Package Installation Errors",
            "module": "Package Management & Build Pipeline",
            "status": "Fixed & Verified",
            "files": ["package.json", "vite.config.ts"],
            "text": "Fix the errors in the app (fix_it_trigger: manual / bun install failed: exit status 1).",
        },
        {
            "id": "0057",
            "type": "LATEST SESSION PROMPT (Release v1.6.0 APK Build Repair)",
            "date": "2026-11-12 14:30:00 UTC",
            "title": "Repair scripts/build_apk.py & android_project/app/build.gradle.kts for v1.6.0 Release APK",
            "module": "Android Gradle & APK Packaging Pipeline",
            "status": "Fixed & Verified (versionCode 16, v1.6.0)",
            "files": ["scripts/build_apk.py", "android_project/app/build.gradle.kts"],
            "text": "Investigate why the APK build pipeline in scripts/build_apk.py is failing and repair the Gradle configuration in android_project/app/build.gradle.kts to ensure successful compilation of the release APK. اس اپلیکیشن کا اپڈیٹ ورژن کوڈ سیکشن میں اپلوڈ کرو 1.6.0 apk فائل",
        },
        {
            "id": "0058",
            "type": "LATEST SESSION PROMPT (APK Generation Verification)",
            "date": "2026-11-12 16:00:00 UTC",
            "title": "Execute Android Release Build v1.6.0 & Verify Output Path",
            "module": "APK Build Verification",
            "status": "Completed & Verified",
            "files": ["releases/GPS_Chambai_v1.6.0_build016.apk", "version-manifest.json"],
            "text": "Execute the build script for Android using the updated build.gradle.kts (version 1.6.0) to generate and output the final release APK. Verify the build success and confirm the APK output path.",
        },
        {
            "id": "0059",
            "type": "LATEST SESSION PROMPT (Clean Header & Code Section My Download APK)",
            "date": "2026-11-13 08:20:00 UTC",
            "title": "Remove Top Install/USB UI Buttons & Provide GPS_Chambai_v1.6.0.apk in My Download Folder",
            "module": "Header Cleanup & Storage Explorer",
            "status": "Completed & Verified",
            "files": ["src/components/common/Header.tsx", "src/components/modules/OtherModule/OtherDashboard.tsx", "My Download/GPS_Chambai_v1.6.0.apk"],
            "text": "Remove USB download option, top Install APK option, and Others module APK download card. Provide GPS_Chambai_v1.6.0.apk directly inside the Code section File Explorer and My Download folder.",
        },
        {
            "id": "0060",
            "type": "LATEST SESSION PROMPT (Android Packaging Technical Audit)",
            "date": "2026-11-13 09:00:00 UTC",
            "title": "Full Project Android Packaging & Capacitor Feasibility Analysis",
            "module": "Android Packaging Audit",
            "status": "Completed & Documented",
            "files": ["package.json", "vite.config.ts", "android_project/"],
            "text": "Analyze my complete existing GPS Chambai project. Identify the existing framework, dependencies, assets, database modules, and determine a reproducible Android APK packaging configuration using Capacitor without placeholders or dummy files.",
        },
        {
            "id": "0061",
            "type": "LATEST SESSION PROMPT (Capacitor & Genuine Unpadded APK Build)",
            "date": "2026-11-13 09:48:00 UTC",
            "title": "Add capacitor.config.ts, build:apk npm Script & SHA-256 Verified Unpadded APK",
            "module": "Capacitor & Build Script Integration",
            "status": "Completed & Verified",
            "files": ["capacitor.config.ts", "package.json", "android_project/gradle/libs.versions.toml", "android_project/app/build.gradle.kts", "scripts/build_apk.py"],
            "text": "YES. Add capacitor.config.ts and the build:apk npm script now. Preserve all existing GPS Chambai modules, keep existing GPS_Chambai_v1.6.0.apk intact, remove synthetic padding in newly built APK, and verify the actual APK file and SHA-256 checksum.",
        },
        {
            "id": "0062",
            "type": "LATEST SESSION PROMPT (Downloadable Android Studio Project ZIP)",
            "date": "2026-11-13 10:01:00 UTC",
            "title": "Verify & Package Complete Android Studio Project ZIP with Windows Build Guide",
            "module": "Android Studio Project ZIP Export",
            "status": "Completed & Verified (94.28 MB, 231 files)",
            "files": ["build-outputs/GPS_Chambai_Android_Studio_Project.zip", "android_project/gradlew.bat", "android_project/app/src/main/AndroidManifest.xml"],
            "text": "Before proceeding, verify and provide the actual downloadable Android Studio project ZIP (/build-outputs/GPS_Chambai_Android_Studio_Project.zip) including complete android_project folder, Gradle wrapper, Capacitor configuration, source code, assets, dependencies, working download link, and Windows build instructions.",
        },
        {
            "id": "0063",
            "type": "LATEST SESSION PROMPT (Preview Version APK & Complete Manual PDF Guide)",
            "date": "2026-11-16 13:31:00 UTC",
            "title": "Provide Preview-Synced APK in File Explorer + All-in-One Module-Wise User Manual PDF with Prompts",
            "module": "Documentation & File Explorer Delivery",
            "status": "Completed & Delivered",
            "files": ["GPS_Chambai_v1.6.0.apk", "My Download/GPS_Chambai_v1.6.0.apk", "GPS_Chambai_Complete_Manual_User_Guide.pdf", "scripts/generate_user_manual_pdf.py"],
            "text": "1) Provide the original edited APK version currently shown in Preview inside the Code section File Explorer.\n2) Create a Complete Manual User Guide PDF in the Code section with a dedicated page for every module, separate visual Data Entry Menu and Print/Export screen breakdowns inside every module, complete specs to recreate an identical app, and all development prompts appended on the final pages.",
        },
        {
            "id": "0064",
            "type": "LATEST SESSION PROMPT (GPS Chambai Management Manual PDF)",
            "date": "2026-11-16 13:41:00 UTC",
            "title": "Generate 'GPS Chambai Management Manual' PDF Saved as GPS_Chambai_User_Guide.pdf",
            "module": "Official User Guide PDF Generation",
            "status": "Completed & Verified",
            "files": ["GPS_Chambai_User_Guide.pdf", "My Download/GPS_Chambai_User_Guide.pdf", "scripts/generate_user_manual_pdf.py"],
            "text": "Create a comprehensive PDF user guide titled 'GPS Chambai Management Manual'. Each module must have a dedicated page detailing its purpose, input requirements, and printing instructions. Append the full history of prompts used to build this application to the final pages of the PDF. Save the final file as 'GPS_Chambai_User_Guide.pdf' in the root directory.",
        },
        {
            "id": "0065",
            "type": "LATEST SESSION PROMPT (All-Screenshots Visual Replication User Manual)",
            "date": "2026-11-16 14:15:00 UTC",
            "title": "Visual User Manual with Live Screenshots of Every Module, Internal Tabs & All Button Filling Menus",
            "module": "Complete Live Screenshot User Manual (Playwright + PangoCairo PDF)",
            "status": "Currently Executing & Delivered in Root Directory",
            "files": ["GPS_Chambai_User_Guide.pdf", "My Download/GPS_Chambai_User_Guide.pdf", "scripts/capture_all_screenshots.mjs", "scripts/generate_user_manual_pdf.py"],
            "text": "تمام ماڈیولز کا اور ان کا اندرونی اور بٹنوں سے جو فلنگ مینیو اوپن ہوتے ہیں ان سب کے سکرین شاٹ کے ساتھ یوزر مینوئل بنائیں جس میں سب سکرین شاٹ ہوں تمام جس کو میں گوگل اے آئی سٹوڈیو کو فراہم کروں تو گوگل اے آئی سٹوڈیو مجھے یہی ایپ دوبارہ بنا کر دے — 100% سیم۔ اس لیے ہر ماڈیول کے سکرین شاٹ اور ان کے اندر جتنے بھی مزید مینیو کھلتے ہیں ان سب کے سکرین شاٹس کے ساتھ یوزر مینوئل بنا کر دیں۔",
        },
    ]

    all_prompts.extend(recent_prompts)
    return all_prompts


def draw_prompts_appendix(pdf: PdfCanvas, prompts: list):
    pdf.start_new_page(f"Prompt History (0001–{len(prompts):04d})", "ایپ کی تیاری کے تمام اصل پرامپٹس (مکمل فہرست)", "#0F172A")
    y = 38.0

    # Appendix Intro Banner
    pdf.gradient_rounded_rect(MARGIN, y, CONTENT_W, 44.0, 8.0, "#0F172A", "#334155")
    pdf.draw_text(f"COMPLETE DEVELOPMENT PROMPT ARCHIVE ({len(prompts)} CHRONOLOGICAL PROMPTS)", MARGIN + 10.0, y + 7.0, "Noto Sans Bold 9.7", "#FEF08A", width=CONTENT_W - 20.0)
    pdf.draw_text(f"ایپ کی شروعات سے لے کر آج تک استعمال ہونے والے تمام {len(prompts)} پرامپٹس — تاکہ آپ بالکل سیم ایپ دوبارہ بنا سکیں", MARGIN + 10.0, y + 23.0, "Noto Naskh Arabic 8.5", "#E2E8F0", width=CONTENT_W - 20.0)
    y += 52.0

    max_y = PAGE_H - 36.0
    for p in prompts:
        p_header = f"[{p['id']}] {p['title']}"
        p_meta = f"Type: {p['type']}  •  Module: {p['module']}  •  Date: {p['date']}\nFiles: {', '.join(p.get('files', []))}"
        p_body = p["text"].strip()

        _, h_hdr = pdf.measure_text(p_header, "Noto Sans Bold 8.5", width=CONTENT_W - 18.0, spacing_pt=1.2)
        _, h_meta = pdf.measure_text(p_meta, "JetBrains Mono SemiBold 6.5", width=CONTENT_W - 18.0, spacing_pt=1.2)
        _, h_body = pdf.measure_text(p_body, "Noto Naskh Arabic 7.5", width=CONTENT_W - 18.0, spacing_pt=1.4)

        card_h = 10.0 + h_hdr + h_meta + h_body + 16.0
        # If card doesn't fit cleanly on remaining space, start a new page
        if y + card_h > max_y:
            pdf.start_new_page("Prompt History (Cont.)", "مکمل پرامپٹس ہسٹری (جاری)", "#0F172A")
            y = 38.0

        # Draw prompt card
        is_latest = int(p["id"]) >= 55
        border_c = "#059669" if is_latest else "#CBD5E1"
        hdr_bg = "#064E3B" if is_latest else "#1E293B"
        pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, card_h, 6.0, "#FFFFFF", border_c, 0.8)
        pdf.fill_rounded_rect(MARGIN, y, CONTENT_W, h_hdr + 8.0, 5.0, hdr_bg)
        pdf.draw_text(p_header, MARGIN + 8.0, y + 4.0, "Noto Sans Bold 8.5", "#FFFFFF", width=CONTENT_W - 16.0, spacing_pt=1.2)

        my = y + h_hdr + 11.0
        pdf.draw_text(p_meta, MARGIN + 8.0, my, "JetBrains Mono SemiBold 6.5", "#047857" if is_latest else "#475569", width=CONTENT_W - 16.0, spacing_pt=1.2)
        by = my + h_meta + 4.0
        pdf.line(MARGIN + 8.0, by - 2.0, PAGE_W - MARGIN - 8.0, by - 2.0, "#E2E8F0", 0.5)
        pdf.draw_text(p_body, MARGIN + 8.0, by + 1.0, "Noto Naskh Arabic 7.5", "#0F172A", width=CONTENT_W - 16.0, spacing_pt=1.4)

        y += card_h + 7.0


def main():
    import math
    tmp_pdf = "/tmp/GPS_Chambai_User_Guide.pdf"
    root_pdf = "GPS_Chambai_User_Guide.pdf"
    mydl_pdf = os.path.join("My Download", "GPS_Chambai_User_Guide.pdf")
    compat_root = "GPS_Chambai_Complete_Manual_User_Guide.pdf"
    compat_mydl = os.path.join("My Download", "GPS_Chambai_Complete_Manual_User_Guide.pdf")

    all_shots = load_screenshots_manifest()
    global_shots = [s for s in all_shots if s["filename"] in ("04_global_folder_modal.png", "20_global_print_preview_modal.png")]
    modules = build_modules_catalog()
    all_prompts = load_all_prompts()

    # Pre-calculate exact start page numbers for TOC
    # Pg 1: Cover, Pg 2: TOC, Pg 3: Global Shell Specs, Pg 4: Global Shell Screenshots (if global_shots)
    cur_pg = 4 + (1 if global_shots else 0)
    module_start_pages = []
    for mod in modules:
        module_start_pages.append(cur_pg)
        m_shots = get_shots_for_module(all_shots, mod["route"])
        cur_pg += 1 + math.ceil(len(m_shots) / 4.0)
    prompts_start_page = cur_pg

    pdf = PdfCanvas(tmp_pdf)

    # Page 1: Cover Page
    draw_cover_page(pdf)

    # Page 2: TOC & Architecture
    draw_toc_and_architecture_page(pdf, modules, module_start_pages, prompts_start_page, len(all_shots), len(all_prompts))

    # Page 3 (+ Pg 4 Global Screenshots): Global Shell
    draw_global_shell_page(pdf)
    if global_shots:
        draw_screenshot_gallery_pages(pdf, "Global Shell & Storage Explorer", "گلوبل فولڈر اور پرنٹ سکرینز", "#057A55", "#046C4E", global_shots)

    # Pages 5+: 26 Modules — Spec Page followed immediately by Live Screenshots Gallery Page(s)
    for mod in modules:
        draw_module_page(pdf, mod)
        m_shots = get_shots_for_module(all_shots, mod["route"])
        draw_screenshot_gallery_pages(pdf, f"{mod['num']}: {mod['en']}", mod["ur"], mod["c1"], mod["c2"], m_shots)

    # Final Pages: Appendix with all 65 chronological prompts
    draw_prompts_appendix(pdf, all_prompts)

    total_pages = pdf.page_num
    pdf.close()

    # Copy to root directory and My Download in Code Section File Explorer
    os.makedirs("My Download", exist_ok=True)
    for dst in (root_pdf, mydl_pdf, compat_root, compat_mydl):
        shutil.copyfile(tmp_pdf, dst)

    size_bytes = os.path.getsize(root_pdf)
    print(f"Generated Complete Screenshot User Manual PDF: {root_pdf} & {mydl_pdf}")
    print(f"Total Pages: {total_pages}, Screenshots Included: {len(all_shots)}, Prompts Included: {len(all_prompts)}, File Size: {size_bytes:,} bytes ({size_bytes / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
