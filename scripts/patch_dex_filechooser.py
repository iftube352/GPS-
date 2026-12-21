"""
Patches classes.dex to implement:
1. MainActivity.filePathCallback : Landroid/webkit/ValueCallback;
2. MainActivity$2.onShowFileChooser(WebView, ValueCallback<Uri[]>, WebChromeClient.FileChooserParams) -> boolean
   - Opens Android Storage Access Framework (ACTION_OPEN_DOCUMENT) connected to phone internal storage / file manager.
   - Respects FileChooserParams.getMode() (MODE_OPEN_MULTIPLE -> EXTRA_ALLOW_MULTIPLE) and getAcceptTypes():
     uses "image/*" / "video/*" / "audio/*" when strictly targeting media, and "*/*" for PDF, DOCX, TXT, XLSX, CSV, TTF, JSON, ZIP, or mixed pickers.
3. MainActivity.onActivityResult(int, int, Intent) -> void
   - Supports both single URI (FileChooserParams.parseResult) and multiple URIs (Intent.getClipData()).

Ensures Android WebView file selection for ALL formats (PDF, DOCX, TXT, JPG, PNG, XLSX, CSV, TTF, JSON, ZIP)
works seamlessly from phone internal storage / File Manager on Samsung Galaxy S25 (Android 16/17) and all Android versions.
"""

import struct
import hashlib
import zlib


def read_uleb128(buf: bytes, pos: int):
    result = 0
    shift = 0
    while True:
        b = buf[pos]
        pos += 1
        result |= (b & 0x7F) << shift
        if (b & 0x80) == 0:
            break
        shift += 7
    return result, pos


def write_uleb128(val: int) -> bytes:
    out = bytearray()
    while True:
        byte = val & 0x7F
        val >>= 7
        if val != 0:
            byte |= 0x80
        out.append(byte)
        if val == 0:
            break
    return bytes(out)


def write_sleb128(val: int) -> bytes:
    out = bytearray()
    more = True
    while more:
        byte = val & 0x7F
        val >>= 7
        if (val == 0 and (byte & 0x40) == 0) or (val == -1 and (byte & 0x40) != 0):
            more = False
        else:
            byte |= 0x80
        out.append(byte)
    return bytes(out)


class DalvikAssembler:
    """Tiny deterministic Dalvik bytecode assembler with automatic symbolic branch resolution."""

    def __init__(self):
        self.buf = bytearray()
        self.labels = {}
        self.fixups = []  # (insn_start_units, patch_offset_bytes, target_label, width_bytes)

    def unit_pos(self) -> int:
        return len(self.buf) // 2

    def label(self, name: str):
        self.labels[name] = self.unit_pos()

    def emit(self, raw: bytes):
        self.buf.extend(raw)

    def insn_10x(self, op: int):
        self.emit(bytes([op, 0]))

    def insn_11x(self, op: int, vaa: int):
        self.emit(bytes([op, vaa]))

    def insn_11n(self, op: int, va: int, val4: int):
        self.emit(bytes([op, ((val4 & 0xF) << 4) | (va & 0xF)]))

    def insn_12x(self, op: int, va: int, vb: int):
        self.emit(bytes([op, ((vb & 0xF) << 4) | (va & 0xF)]))

    def insn_21s(self, op: int, vaa: int, val16: int):
        self.emit(struct.pack("<BBh", op, vaa, val16))

    def insn_21c(self, op: int, vaa: int, idx16: int):
        self.emit(struct.pack("<BBH", op, vaa, idx16))

    def insn_22c(self, op: int, va: int, vb: int, idx16: int):
        self.emit(struct.pack("<BBH", op, ((vb & 0xF) << 4) | (va & 0xF), idx16))

    def insn_23x(self, op: int, vaa: int, vbb: int, vcc: int):
        self.emit(bytes([op, vaa, vbb, vcc]))

    def insn_22b(self, op: int, vaa: int, vbb: int, lit8: int):
        self.emit(struct.pack("<BBBb", op, vaa, vbb, lit8))

    def branch_10t(self, target: str):
        start = self.unit_pos()
        patch_off = len(self.buf) + 1
        self.emit(bytes([0x28, 0]))
        self.fixups.append((start, patch_off, target, 1))

    def branch_20t(self, target: str):
        start = self.unit_pos()
        patch_off = len(self.buf) + 2
        self.emit(struct.pack("<BBh", 0x29, 0, 0))
        self.fixups.append((start, patch_off, target, 2))

    def branch_21t(self, op: int, vaa: int, target: str):
        start = self.unit_pos()
        patch_off = len(self.buf) + 2
        self.emit(struct.pack("<BBh", op, vaa, 0))
        self.fixups.append((start, patch_off, target, 2))

    def branch_22t(self, op: int, va: int, vb: int, target: str):
        start = self.unit_pos()
        patch_off = len(self.buf) + 2
        self.emit(struct.pack("<BBh", op, ((vb & 0xF) << 4) | (va & 0xF), 0))
        self.fixups.append((start, patch_off, target, 2))

    def invoke_35c(self, op: int, method_idx: int, regs: tuple):
        cnt = len(regs)
        vc = regs[0] if cnt > 0 else 0
        vd = regs[1] if cnt > 1 else 0
        ve = regs[2] if cnt > 2 else 0
        vf = regs[3] if cnt > 3 else 0
        vg = regs[4] if cnt > 4 else 0
        b1 = ((cnt & 0xF) << 4) | (vg & 0xF)
        reg_word = ((vf & 0xF) << 12) | ((ve & 0xF) << 8) | ((vd & 0xF) << 4) | (vc & 0xF)
        self.emit(struct.pack("<BBHH", op, b1, method_idx, reg_word))

    def finalize(self) -> bytes:
        for start_units, patch_off, target, width in self.fixups:
            delta = self.labels[target] - start_units
            if width == 1:
                assert -128 <= delta <= 127, f"Branch {target} overflow for 10t: {delta}"
                struct.pack_into("<b", self.buf, patch_off, delta)
            else:
                assert -32768 <= delta <= 32767, f"Branch {target} overflow for 21t/22t/20t: {delta}"
                struct.pack_into("<h", self.buf, patch_off, delta)
        return bytes(self.buf)


def patch_classes_dex(dex: bytes) -> bytes:
    import os
    # Always start from clean base_classes.dex if available so all patches apply cleanly
    base_dex_path = os.path.join(os.path.dirname(__file__), "base_classes.dex")
    if os.path.exists(base_dex_path):
        with open(base_dex_path, "rb") as fp:
            dex = fp.read()
    elif (
        b"onShowFileChooser" in dex
        and b"android.intent.action.OPEN_DOCUMENT" in dex
        and b"android.intent.action.VIEW" in dex
    ):
        print("classes.dex already contains universal ACTION_OPEN_DOCUMENT onShowFileChooser + ACTION_VIEW handler.")
        return dex

    string_ids_size, string_ids_off = struct.unpack_from("<II", dex, 56)
    type_ids_size, type_ids_off = struct.unpack_from("<II", dex, 64)
    proto_ids_size, proto_ids_off = struct.unpack_from("<II", dex, 72)
    field_ids_size, field_ids_off = struct.unpack_from("<II", dex, 80)
    method_ids_size, method_ids_off = struct.unpack_from("<II", dex, 88)
    class_defs_size, class_defs_off = struct.unpack_from("<II", dex, 96)

    # 1. Read original strings (preserve raw MUTF-8 bytes + utf16_len)
    orig_strings = []
    for i in range(string_ids_size):
        off = struct.unpack_from("<I", dex, string_ids_off + i * 4)[0]
        u_len, p = read_uleb128(dex, off)
        end = dex.index(0, p)
        s_bytes = dex[p:end]
        s_str = s_bytes.decode("utf-8", errors="surrogateescape")
        orig_strings.append((s_str, u_len, s_bytes))

    string_map_bytes = {s_str: (u_len, s_bytes) for (s_str, u_len, s_bytes) in orig_strings}

    def ensure_string(s: str):
        if s not in string_map_bytes:
            b = s.encode("utf-8")
            string_map_bytes[s] = (len(s), b)

    # 2. Read original types
    orig_types = [
        orig_strings[struct.unpack_from("<I", dex, type_ids_off + i * 4)[0]][0]
        for i in range(type_ids_size)
    ]

    # 3. Read original protos: (shorty_str, ret_type_str, tuple(param_type_strs))
    orig_protos = []
    for i in range(proto_ids_size):
        sh_idx, ret_idx, params_off = struct.unpack_from("<III", dex, proto_ids_off + i * 12)
        params = []
        if params_off != 0:
            sz = struct.unpack_from("<I", dex, params_off)[0]
            for j in range(sz):
                t_idx = struct.unpack_from("<H", dex, params_off + 4 + j * 2)[0]
                params.append(orig_types[t_idx])
        orig_protos.append((orig_strings[sh_idx][0], orig_types[ret_idx], tuple(params)))

    # 4. Read original fields: (class_type_str, field_type_str, name_str)
    orig_fields = []
    for i in range(field_ids_size):
        c_idx, t_idx, n_idx = struct.unpack_from("<HHI", dex, field_ids_off + i * 8)
        orig_fields.append((orig_types[c_idx], orig_types[t_idx], orig_strings[n_idx][0]))

    # 5. Read original methods: (class_type_str, proto_tuple, name_str)
    orig_methods = []
    for i in range(method_ids_size):
        c_idx, p_idx, n_idx = struct.unpack_from("<HHI", dex, method_ids_off + i * 8)
        orig_methods.append((orig_types[c_idx], orig_protos[p_idx], orig_strings[n_idx][0]))

    # 6. Read original classes and their methods/fields
    orig_classes = []
    for i in range(class_defs_size):
        c_idx, flags, super_idx, iface_off, src_idx, ann_off, data_off_c, static_off = (
            struct.unpack_from("<IIIIIIII", dex, class_defs_off + i * 32)
        )
        c_type = orig_types[c_idx]
        super_type = orig_types[super_idx]
        src_str = orig_strings[src_idx][0] if src_idx != 0xFFFFFFFF else None

        p = data_off_c
        sf_size, p = read_uleb128(dex, p)
        if_size, p = read_uleb128(dex, p)
        dm_size, p = read_uleb128(dex, p)
        vm_size, p = read_uleb128(dex, p)

        sfields = []
        f_idx = 0
        for _ in range(sf_size):
            d, p = read_uleb128(dex, p)
            f_idx += d
            fl, p = read_uleb128(dex, p)
            sfields.append((orig_fields[f_idx], fl))

        ifields = []
        f_idx = 0
        for _ in range(if_size):
            d, p = read_uleb128(dex, p)
            f_idx += d
            fl, p = read_uleb128(dex, p)
            ifields.append((orig_fields[f_idx], fl))

        dmethods = []
        m_idx = 0
        for _ in range(dm_size):
            d, p = read_uleb128(dex, p)
            m_idx += d
            fl, p = read_uleb128(dex, p)
            co, p = read_uleb128(dex, p)
            dmethods.append((orig_methods[m_idx], fl, co))

        vmethods = []
        m_idx = 0
        for _ in range(vm_size):
            d, p = read_uleb128(dex, p)
            m_idx += d
            fl, p = read_uleb128(dex, p)
            co, p = read_uleb128(dex, p)
            vmethods.append((orig_methods[m_idx], fl, co))

        orig_classes.append({
            "class_type": c_type,
            "flags": flags,
            "super_type": super_type,
            "src_str": src_str,
            "sfields": sfields,
            "ifields": ifields,
            "dmethods": dmethods,
            "vmethods": vmethods,
        })

    # 7. Add new strings, types, protos, fields, and methods
    new_strings_to_add = [
        "Landroid/content/ClipData;",
        "Landroid/content/ClipData$Item;",
        "Landroid/content/ContentResolver;",
        "Landroid/content/ContentValues;",
        "Landroid/content/Context;",
        "Landroid/content/Intent;",
        "Landroid/os/Build$VERSION;",
        "Landroid/provider/MediaStore$Downloads;",
        "Landroid/util/Base64;",
        "Landroid/webkit/JsPromptResult;",
        "Landroid/webkit/ValueCallback;",
        "Landroid/webkit/WebChromeClient$FileChooserParams;",
        "Landroid/widget/Toast;",
        "Ljava/io/OutputStream;",
        "Ljava/lang/CharSequence;",
        "[B",
        "[Landroid/net/Uri;",
        "[Ljava/lang/String;",
        "I",
        "L",
        "LI",
        "LIL",
        "LL",
        "LLI",
        "LLL",
        "LLLI",
        "LLZ",
        "V",
        "VII",
        "VIIL",
        "VL",
        "VLI",
        "VLL",
        "ZL",
        "ZLLL",
        "ZLLLLL",
        "*/*",
        "\n",
        "/",
        "EXTERNAL_CONTENT_URI",
        "PICKER",
        "SAVED:",
        "SDK_INT",
        "Saved to Phone Storage!",
        "Saved to Phone Storage: ",
        "__GPS_EXIT_APP__",
        "__GPS_SAVE_FILE__",
        "EXIT",
        "_display_name",
        "addCategory",
        "addFlags",
        "android.intent.action.CREATE_DOCUMENT",
        "android.intent.action.OPEN_DOCUMENT",
        "android.intent.action.VIEW",
        "android.intent.category.OPENABLE",
        "android.intent.extra.ALLOW_MULTIPLE",
        "android.intent.extra.TITLE",
        "audio/",
        "audio/*",
        "cancel",
        "close",
        "concat",
        "confirm",
        "decode",
        "equals",
        "evaluateJavascript",
        "filePathCallback",
        "finish",
        "flush",
        "getAcceptTypes",
        "getClipData",
        "getContentResolver",
        "getData",
        "getItemAt",
        "getItemCount",
        "getMode",
        "getUri",
        "image/",
        "image/*",
        "insert",
        "makeText",
        "mime_type",
        "onActivityResult",
        "onJsPrompt",
        "onReceiveValue",
        "onShowFileChooser",
        "openOutputStream",
        "parseResult",
        "pendingSaveBase64",
        "put",
        "putExtra",
        "relative_path",
        "setType",
        "show",
        "split",
        "startActivity",
        "startActivityForResult",
        "startsWith",
        "video/",
        "video/*",
        "window.__gpsHandleAndroidBack && window.__gpsHandleAndroidBack()",
        "write",
    ]
    for s in new_strings_to_add:
        ensure_string(s)

    new_types_set = set(orig_types) | {
        "Landroid/content/ClipData;",
        "Landroid/content/ClipData$Item;",
        "Landroid/content/ContentResolver;",
        "Landroid/content/ContentValues;",
        "Landroid/content/Context;",
        "Landroid/content/Intent;",
        "Landroid/os/Build$VERSION;",
        "Landroid/provider/MediaStore$Downloads;",
        "Landroid/util/Base64;",
        "Landroid/webkit/JsPromptResult;",
        "Landroid/webkit/ValueCallback;",
        "Landroid/webkit/WebChromeClient$FileChooserParams;",
        "Landroid/widget/Toast;",
        "Ljava/io/OutputStream;",
        "Ljava/lang/CharSequence;",
        "[B",
        "[Landroid/net/Uri;",
        "[Ljava/lang/String;",
    }

    # New protos
    proto_void_void = ("V", "V", ())
    proto_void_int = ("I", "I", ())
    proto_void_clipdata = ("L", "Landroid/content/ClipData;", ())
    proto_int_clipitem = ("LI", "Landroid/content/ClipData$Item;", ("I",))
    proto_void_uri = ("L", "Landroid/net/Uri;", ())
    proto_void_str_arr = ("L", "[Ljava/lang/String;", ())
    proto_intent_init = ("VL", "V", ("Landroid/content/Intent;",))
    proto_intent_view_init = ("VLL", "V", ("Ljava/lang/String;", "Landroid/net/Uri;"))
    proto_string_void = ("VL", "V", ("Ljava/lang/String;",))
    proto_string_intent = ("LL", "Landroid/content/Intent;", ("Ljava/lang/String;",))
    proto_int_intent = ("LI", "Landroid/content/Intent;", ("I",))
    proto_str_bool_intent = ("LLZ", "Landroid/content/Intent;", ("Ljava/lang/String;", "Z"))
    proto_str_str_intent = ("LLL", "Landroid/content/Intent;", ("Ljava/lang/String;", "Ljava/lang/String;"))
    proto_str_bool = ("ZL", "Z", ("Ljava/lang/String;",))
    proto_obj_bool = ("ZL", "Z", ("Ljava/lang/Object;",))
    proto_obj_void = ("VL", "V", ("Ljava/lang/Object;",))
    proto_str_str = ("LL", "Ljava/lang/String;", ("Ljava/lang/String;",))
    proto_str_int_strarr = ("LLI", "[Ljava/lang/String;", ("Ljava/lang/String;", "I"))
    proto_str_int_bytes = ("LLI", "[B", ("Ljava/lang/String;", "I"))
    proto_strstr_void = ("VLL", "V", ("Ljava/lang/String;", "Ljava/lang/String;"))
    proto_void_cr = ("L", "Landroid/content/ContentResolver;", ())
    proto_uri_cv_uri = ("LLL", "Landroid/net/Uri;", ("Landroid/net/Uri;", "Landroid/content/ContentValues;"))
    proto_uri_os = ("LL", "Ljava/io/OutputStream;", ("Landroid/net/Uri;",))
    proto_bytes_void = ("VL", "V", ("[B",))
    proto_toast_make = ("LLLI", "Landroid/widget/Toast;", ("Landroid/content/Context;", "Ljava/lang/CharSequence;", "I"))
    proto_parse_result = (
        "LIL",
        "[Landroid/net/Uri;",
        ("I", "Landroid/content/Intent;"),
    )
    proto_on_activity_result = (
        "VIIL",
        "V",
        ("I", "I", "Landroid/content/Intent;"),
    )
    proto_start_act_res = (
        "VLI",
        "V",
        ("Landroid/content/Intent;", "I"),
    )
    proto_on_show_file_chooser = (
        "ZLLL",
        "Z",
        (
            "Landroid/webkit/WebView;",
            "Landroid/webkit/ValueCallback;",
            "Landroid/webkit/WebChromeClient$FileChooserParams;",
        ),
    )
    proto_on_js_prompt = (
        "ZLLLLL",
        "Z",
        (
            "Landroid/webkit/WebView;",
            "Ljava/lang/String;",
            "Ljava/lang/String;",
            "Ljava/lang/String;",
            "Landroid/webkit/JsPromptResult;",
        ),
    )

    proto_eval_js = (
        "VLL",
        "V",
        ("Ljava/lang/String;", "Landroid/webkit/ValueCallback;"),
    )

    new_protos_set = set(orig_protos) | {
        proto_void_void,
        proto_void_int,
        proto_void_clipdata,
        proto_int_clipitem,
        proto_void_uri,
        proto_void_str_arr,
        proto_intent_init,
        proto_intent_view_init,
        proto_string_void,
        proto_string_intent,
        proto_int_intent,
        proto_str_bool_intent,
        proto_str_str_intent,
        proto_str_bool,
        proto_obj_bool,
        proto_obj_void,
        proto_str_str,
        proto_str_int_strarr,
        proto_str_int_bytes,
        proto_strstr_void,
        proto_void_cr,
        proto_uri_cv_uri,
        proto_uri_os,
        proto_bytes_void,
        proto_toast_make,
        proto_parse_result,
        proto_on_activity_result,
        proto_start_act_res,
        proto_on_show_file_chooser,
        proto_on_js_prompt,
        proto_eval_js,
    }

    field_file_path_cb = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        "Landroid/webkit/ValueCallback;",
        "filePathCallback",
    )
    field_pending_save_b64 = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        "Ljava/lang/String;",
        "pendingSaveBase64",
    )
    field_sdk_int = ("Landroid/os/Build$VERSION;", "I", "SDK_INT")
    field_downloads_uri = ("Landroid/provider/MediaStore$Downloads;", "Landroid/net/Uri;", "EXTERNAL_CONTENT_URI")
    new_fields_set = set(orig_fields) | {
        field_file_path_cb,
        field_pending_save_b64,
        field_sdk_int,
        field_downloads_uri,
    }

    m_intent_init = ("Landroid/content/Intent;", proto_string_void, "<init>")
    m_intent_view_init = ("Landroid/content/Intent;", proto_intent_view_init, "<init>")
    m_intent_add_cat = ("Landroid/content/Intent;", proto_string_intent, "addCategory")
    m_intent_add_flags = ("Landroid/content/Intent;", proto_int_intent, "addFlags")
    m_intent_put_extra_bool = ("Landroid/content/Intent;", proto_str_bool_intent, "putExtra")
    m_intent_put_extra_str = ("Landroid/content/Intent;", proto_str_str_intent, "putExtra")
    m_intent_set_type = ("Landroid/content/Intent;", proto_string_intent, "setType")
    m_intent_get_clipdata = ("Landroid/content/Intent;", proto_void_clipdata, "getClipData")
    m_intent_get_data = ("Landroid/content/Intent;", proto_void_uri, "getData")
    m_clip_get_count = ("Landroid/content/ClipData;", proto_void_int, "getItemCount")
    m_clip_get_item = ("Landroid/content/ClipData;", proto_int_clipitem, "getItemAt")
    m_clip_item_get_uri = ("Landroid/content/ClipData$Item;", proto_void_uri, "getUri")
    m_fc_get_mode = ("Landroid/webkit/WebChromeClient$FileChooserParams;", proto_void_int, "getMode")
    m_fc_get_accept = ("Landroid/webkit/WebChromeClient$FileChooserParams;", proto_void_str_arr, "getAcceptTypes")
    m_str_starts_with = ("Ljava/lang/String;", proto_str_bool, "startsWith")
    m_str_equals = ("Ljava/lang/String;", proto_obj_bool, "equals")
    m_str_split = ("Ljava/lang/String;", proto_str_int_strarr, "split")
    m_str_concat = ("Ljava/lang/String;", proto_str_str, "concat")
    m_b64_decode = ("Landroid/util/Base64;", proto_str_int_bytes, "decode")
    m_js_prompt_confirm = ("Landroid/webkit/JsPromptResult;", proto_string_void, "confirm")
    m_js_prompt_cancel = ("Landroid/webkit/JsPromptResult;", proto_void_void, "cancel")
    m_cv_init = ("Landroid/content/ContentValues;", proto_void_void, "<init>")
    m_cv_put = ("Landroid/content/ContentValues;", proto_strstr_void, "put")
    m_act_get_cr = ("Lpk/edu/gpschambai/schoolapp/MainActivity;", proto_void_cr, "getContentResolver")
    m_cr_insert = ("Landroid/content/ContentResolver;", proto_uri_cv_uri, "insert")
    m_cr_open_os = ("Landroid/content/ContentResolver;", proto_uri_os, "openOutputStream")
    m_os_write = ("Ljava/io/OutputStream;", proto_bytes_void, "write")
    m_os_flush = ("Ljava/io/OutputStream;", proto_void_void, "flush")
    m_os_close = ("Ljava/io/OutputStream;", proto_void_void, "close")
    m_toast_make = ("Landroid/widget/Toast;", proto_toast_make, "makeText")
    m_toast_show = ("Landroid/widget/Toast;", proto_void_void, "show")
    m_val_cb_receive = ("Landroid/webkit/ValueCallback;", proto_obj_void, "onReceiveValue")
    m_parse_result = (
        "Landroid/webkit/WebChromeClient$FileChooserParams;",
        proto_parse_result,
        "parseResult",
    )
    m_super_on_act_res = (
        "Landroid/app/Activity;",
        proto_on_activity_result,
        "onActivityResult",
    )
    m_start_act = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        proto_intent_init,
        "startActivity",
    )
    m_start_act_res = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        proto_start_act_res,
        "startActivityForResult",
    )
    m_main_on_act_res = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        proto_on_activity_result,
        "onActivityResult",
    )
    m_chrome_on_show_fc = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity$2;",
        proto_on_show_file_chooser,
        "onShowFileChooser",
    )
    m_chrome_on_js_prompt = (
        "Lpk/edu/gpschambai/schoolapp/MainActivity$2;",
        proto_on_js_prompt,
        "onJsPrompt",
    )
    m_webview_eval_js = (
        "Landroid/webkit/WebView;",
        proto_eval_js,
        "evaluateJavascript",
    )
    m_act_finish = (
        "Landroid/app/Activity;",
        proto_void_void,
        "finish",
    )

    new_methods_set = set(orig_methods) | {
        m_intent_init,
        m_intent_view_init,
        m_intent_add_cat,
        m_intent_add_flags,
        m_intent_put_extra_bool,
        m_intent_put_extra_str,
        m_intent_set_type,
        m_intent_get_clipdata,
        m_intent_get_data,
        m_clip_get_count,
        m_clip_get_item,
        m_clip_item_get_uri,
        m_fc_get_mode,
        m_fc_get_accept,
        m_str_starts_with,
        m_str_equals,
        m_str_split,
        m_str_concat,
        m_b64_decode,
        m_js_prompt_confirm,
        m_js_prompt_cancel,
        m_cv_init,
        m_cv_put,
        m_act_get_cr,
        m_cr_insert,
        m_cr_open_os,
        m_os_write,
        m_os_flush,
        m_os_close,
        m_toast_make,
        m_toast_show,
        m_val_cb_receive,
        m_parse_result,
        m_super_on_act_res,
        m_start_act,
        m_start_act_res,
        m_main_on_act_res,
        m_chrome_on_show_fc,
        m_chrome_on_js_prompt,
        m_webview_eval_js,
        m_act_finish,
    }

    # 8. Sort all tables according to DEX specification
    sorted_strings = sorted(string_map_bytes.keys())
    str_to_idx = {s: i for i, s in enumerate(sorted_strings)}

    sorted_types = sorted(new_types_set, key=lambda t: str_to_idx[t])
    type_to_idx = {t: i for i, t in enumerate(sorted_types)}

    def proto_sort_key(p):
        sh, ret, params = p
        return (type_to_idx[ret], tuple(type_to_idx[x] for x in params))

    sorted_protos = sorted(new_protos_set, key=proto_sort_key)
    proto_to_idx = {p: i for i, p in enumerate(sorted_protos)}

    def field_sort_key(f):
        c, t, n = f
        return (type_to_idx[c], str_to_idx[n], type_to_idx[t])

    sorted_fields = sorted(new_fields_set, key=field_sort_key)
    field_to_idx = {f: i for i, f in enumerate(sorted_fields)}

    def method_sort_key(m):
        c, p, n = m
        return (type_to_idx[c], str_to_idx[n], proto_to_idx[p])

    sorted_methods = sorted(new_methods_set, key=method_sort_key)
    method_to_idx = {m: i for i, m in enumerate(sorted_methods)}

    # Helper to remap an existing code_item's instruction stream
    def remap_existing_code_item(co: int) -> bytes:
        regs, ins, outs, tries, _dbg, insns_sz = struct.unpack_from("<HHHHII", dex, co)
        insns = bytearray(dex[co + 16 : co + 16 + insns_sz * 2])
        pos = 0
        while pos < len(insns):
            op = insns[pos]
            if op in (0x00, 0x0A, 0x0C, 0x0D, 0x0E, 0x0F, 0x11, 0x12, 0x28):
                pos += 2
            elif op in (0x13, 0x38, 0x39):
                pos += 4
            elif op == 0x1A:  # const-string vAA, string@BBBB
                old_idx = struct.unpack_from("<H", insns, pos + 2)[0]
                new_idx = str_to_idx[orig_strings[old_idx][0]]
                struct.pack_into("<H", insns, pos + 2, new_idx)
                pos += 4
            elif op == 0x22:  # new-instance vAA, type@BBBB
                old_idx = struct.unpack_from("<H", insns, pos + 2)[0]
                new_idx = type_to_idx[orig_types[old_idx]]
                struct.pack_into("<H", insns, pos + 2, new_idx)
                pos += 4
            elif op in (0x54, 0x5B):  # iget-object / iput-object
                old_idx = struct.unpack_from("<H", insns, pos + 2)[0]
                new_idx = field_to_idx[orig_fields[old_idx]]
                struct.pack_into("<H", insns, pos + 2, new_idx)
                pos += 4
            elif op == 0x24:  # filled-new-array
                old_idx = struct.unpack_from("<H", insns, pos + 2)[0]
                new_idx = type_to_idx[orig_types[old_idx]]
                struct.pack_into("<H", insns, pos + 2, new_idx)
                pos += 6
            elif op in (0x6E, 0x6F, 0x70, 0x71, 0x72):  # invoke-*
                old_idx = struct.unpack_from("<H", insns, pos + 2)[0]
                new_idx = method_to_idx[orig_methods[old_idx]]
                struct.pack_into("<H", insns, pos + 2, new_idx)
                pos += 6
            else:
                raise RuntimeError(f"Unexpected opcode 0x{op:02x} at {pos}")

        header = struct.pack("<HHHHII", regs, ins, outs, tries, 0, insns_sz)
        if tries == 0:
            return header + bytes(insns)

        # Remap catch handler type_idx for shouldInterceptRequest (tries=2)
        pad = b"\x00\x00" if (insns_sz % 2 == 1) else b""
        t_off = co + 16 + insns_sz * 2 + len(pad)
        try_bytes = dex[t_off : t_off + tries * 8]
        exc_type_idx = type_to_idx["Ljava/lang/Exception;"]
        h_list = bytearray()
        h_list.extend(write_uleb128(2))
        h1_off = len(h_list)
        h_list.extend(write_sleb128(1))
        h_list.extend(write_uleb128(exc_type_idx))
        h_list.extend(write_uleb128(0x63))
        h2_off = len(h_list)
        h_list.extend(write_sleb128(1))
        h_list.extend(write_uleb128(exc_type_idx))
        h_list.extend(write_uleb128(0x78))

        s0, c0, _ = struct.unpack_from("<IHH", try_bytes, 0)
        s1, c1, _ = struct.unpack_from("<IHH", try_bytes, 8)
        new_try_bytes = struct.pack("<IHH", s0, c0, h1_off) + struct.pack("<IHH", s1, c1, h2_off)
        return header + bytes(insns) + pad + new_try_bytes + bytes(h_list)

    # 9. Build code_item for MainActivity$2.onShowFileChooser(WebView, ValueCallback, FileChooserParams)Z
    # Registers: regs=9, ins=4, outs=3 -> locals: v0..v4, params: v5=this, v6=webView, v7=filePathCallback, v8=fileChooserParams
    f_this0_idx = field_to_idx[
        (
            "Lpk/edu/gpschambai/schoolapp/MainActivity$2;",
            "Lpk/edu/gpschambai/schoolapp/MainActivity;",
            "this$0",
        )
    ]
    f_cb_idx = field_to_idx[field_file_path_cb]
    m_recv_idx = method_to_idx[m_val_cb_receive]
    t_intent_idx = type_to_idx["Landroid/content/Intent;"]
    s_open_doc_idx = str_to_idx["android.intent.action.OPEN_DOCUMENT"]
    s_openable_idx = str_to_idx["android.intent.category.OPENABLE"]
    s_allow_mult_idx = str_to_idx["android.intent.extra.ALLOW_MULTIPLE"]
    s_all_star_idx = str_to_idx["*/*"]
    s_image_star_idx = str_to_idx["image/*"]
    s_video_star_idx = str_to_idx["video/*"]
    s_audio_star_idx = str_to_idx["audio/*"]
    s_image_prefix_idx = str_to_idx["image/"]
    s_video_prefix_idx = str_to_idx["video/"]
    s_audio_prefix_idx = str_to_idx["audio/"]
    m_intent_init_idx = method_to_idx[m_intent_init]
    m_add_cat_idx = method_to_idx[m_intent_add_cat]
    m_add_flags_idx = method_to_idx[m_intent_add_flags]
    m_put_extra_bool_idx = method_to_idx[m_intent_put_extra_bool]
    m_set_type_idx = method_to_idx[m_intent_set_type]
    m_fc_get_mode_idx = method_to_idx[m_fc_get_mode]
    m_fc_get_accept_idx = method_to_idx[m_fc_get_accept]
    m_str_starts_with_idx = method_to_idx[m_str_starts_with]
    m_start_act_idx = method_to_idx[m_start_act_res]
    t_exc_idx = type_to_idx["Ljava/lang/Exception;"]

    fc = DalvikAssembler()
    # regs=10, ins=4, outs=3 -> locals: v0..v5, params: v6=this, v7=webView, v8=filePathCallback, v9=fileChooserParams
    fc.insn_22c(0x54, 0, 6, f_this0_idx)  # v0 = MainActivity
    fc.insn_22c(0x54, 1, 0, f_cb_idx)     # v1 = old filePathCallback
    fc.branch_21t(0x38, 1, "store_new_cb")
    fc.insn_11n(0x12, 2, 0)
    fc.invoke_35c(0x72, m_recv_idx, (1, 2))
    fc.insn_22c(0x5B, 2, 0, f_cb_idx)

    fc.label("store_new_cb")
    fc.insn_22c(0x5B, 8, 0, f_cb_idx)     # act.filePathCallback = v8

    fc.label("try_start")
    fc.insn_21c(0x22, 1, t_intent_idx)    # v1 = new Intent
    fc.insn_21c(0x1A, 2, s_open_doc_idx)
    fc.invoke_35c(0x70, m_intent_init_idx, (1, 2))
    fc.insn_21c(0x1A, 2, s_openable_idx)
    fc.invoke_35c(0x6E, m_add_cat_idx, (1, 2))
    fc.insn_21s(0x13, 2, 0x41)
    fc.invoke_35c(0x6E, m_add_flags_idx, (1, 2))

    # v2 = "*/*" (default universal internal storage / file manager picker)
    fc.insn_21c(0x1A, 2, s_all_star_idx)
    fc.branch_21t(0x38, 9, "set_intent_type")  # if fileChooserParams == null

    fc.invoke_35c(0x6E, m_fc_get_mode_idx, (9,))
    fc.insn_11x(0x0A, 3)  # v3 = mode
    fc.insn_11n(0x12, 4, 1)  # v4 = 1 (MODE_OPEN_MULTIPLE)
    fc.branch_22t(0x33, 3, 4, "check_accept")
    fc.insn_21c(0x1A, 3, s_allow_mult_idx)
    fc.invoke_35c(0x6E, m_put_extra_bool_idx, (1, 3, 4))

    fc.label("check_accept")
    fc.invoke_35c(0x6E, m_fc_get_accept_idx, (9,))
    fc.insn_11x(0x0C, 3)  # v3 = String[] acceptTypes
    fc.branch_21t(0x38, 3, "set_intent_type")
    fc.insn_12x(0x21, 4, 3)  # v4 = acceptTypes.length
    fc.insn_11n(0x12, 5, 1)  # v5 = 1
    fc.branch_22t(0x33, 4, 5, "set_intent_type")  # if length != 1 -> "*/*"
    fc.insn_11n(0x12, 4, 0)  # v4 = 0
    fc.insn_23x(0x46, 3, 3, 4)  # v3 = acceptTypes[0]
    fc.branch_21t(0x38, 3, "set_intent_type")  # if null -> "*/*"

    # Check if single acceptType starts with "image/", "video/", or "audio/"; else "*/*"
    fc.insn_21c(0x1A, 4, s_image_prefix_idx)
    fc.invoke_35c(0x6E, m_str_starts_with_idx, (3, 4))
    fc.insn_11x(0x0A, 5)
    fc.branch_21t(0x38, 5, "check_video")
    fc.insn_21c(0x1A, 2, s_image_star_idx)
    fc.branch_10t("set_intent_type")

    fc.label("check_video")
    fc.insn_21c(0x1A, 4, s_video_prefix_idx)
    fc.invoke_35c(0x6E, m_str_starts_with_idx, (3, 4))
    fc.insn_11x(0x0A, 5)
    fc.branch_21t(0x38, 5, "check_audio")
    fc.insn_21c(0x1A, 2, s_video_star_idx)
    fc.branch_10t("set_intent_type")

    fc.label("check_audio")
    fc.insn_21c(0x1A, 4, s_audio_prefix_idx)
    fc.invoke_35c(0x6E, m_str_starts_with_idx, (3, 4))
    fc.insn_11x(0x0A, 5)
    fc.branch_21t(0x38, 5, "set_intent_type")
    fc.insn_21c(0x1A, 2, s_audio_star_idx)

    fc.label("set_intent_type")
    fc.invoke_35c(0x6E, m_set_type_idx, (1, 2))  # intent.setType(v2)
    fc.insn_21s(0x13, 2, 1001)  # FILE_CHOOSER_RESULT_CODE = 1001
    fc.invoke_35c(0x6E, m_start_act_idx, (0, 1, 2))
    fc.label("try_end")
    fc.insn_11n(0x12, 2, 1)  # return true
    fc.insn_11x(0x0F, 2)

    fc.label("catch_exc")
    fc.insn_11x(0x0D, 1)  # move-exception v1
    fc.insn_11n(0x12, 2, 0)  # null
    fc.insn_22c(0x5B, 2, 0, f_cb_idx)  # act.filePathCallback = null
    fc.branch_21t(0x38, 8, "ret_false")
    fc.invoke_35c(0x72, m_recv_idx, (8, 2))
    fc.label("ret_false")
    fc.insn_11n(0x12, 3, 0)  # boolean false
    fc.insn_11x(0x0F, 3)

    fc_insns = fc.finalize()
    fc_insns_sz = len(fc_insns) // 2
    fc_pad = b"\x00\x00" if (fc_insns_sz % 2 == 1) else b""

    fc_handlers = bytearray()
    fc_handlers.extend(write_uleb128(1))
    fc_handler_off = len(fc_handlers)
    fc_handlers.extend(write_sleb128(1))
    fc_handlers.extend(write_uleb128(t_exc_idx))
    fc_handlers.extend(write_uleb128(fc.labels["catch_exc"]))

    fc_try_start = fc.labels["try_start"]
    fc_try_count = fc.labels["try_end"] - fc_try_start
    fc_try_item = struct.pack("<IHH", fc_try_start, fc_try_count, fc_handler_off)
    fc_code_item = (
        struct.pack("<HHHHII", 10, 4, 3, 1, 0, fc_insns_sz)
        + fc_insns
        + fc_pad
        + fc_try_item
        + bytes(fc_handlers)
    )

    # 10. Build code_item for MainActivity.onActivityResult(I, I, Intent)V
    # regs=10, ins=4, outs=4 -> locals: v0..v5, params: v6=this, v7=requestCode, v8=resultCode, v9=data
    m_super_ar_idx = method_to_idx[m_super_on_act_res]
    m_parse_idx = method_to_idx[m_parse_result]
    m_get_clip_idx = method_to_idx[m_intent_get_clipdata]
    m_clip_count_idx = method_to_idx[m_clip_get_count]
    m_clip_item_idx = method_to_idx[m_clip_get_item]
    m_item_uri_idx = method_to_idx[m_clip_item_get_uri]
    t_uri_arr_idx = type_to_idx["[Landroid/net/Uri;"]
    f_pending_save_idx = field_to_idx[field_pending_save_b64]
    m_get_data_idx = method_to_idx[m_intent_get_data]
    m_b64_decode_idx = method_to_idx[m_b64_decode]
    m_act_get_cr_idx = method_to_idx[m_act_get_cr]
    m_cr_open_os_idx = method_to_idx[m_cr_open_os]
    m_os_write_idx = method_to_idx[m_os_write]
    m_os_flush_idx = method_to_idx[m_os_flush]
    m_os_close_idx = method_to_idx[m_os_close]
    m_toast_make_idx = method_to_idx[m_toast_make]
    m_toast_show_idx = method_to_idx[m_toast_show]
    s_saved_toast_idx = str_to_idx["Saved to Phone Storage!"]

    ar = DalvikAssembler()
    ar.invoke_35c(0x6F, m_super_ar_idx, (6, 7, 8, 9))  # super.onActivityResult(req, res, data)
    ar.insn_21s(0x13, 1, 1001)
    ar.branch_22t(0x33, 7, 1, "check_save_req")  # if requestCode != 1001 -> check_save_req
    ar.insn_22c(0x54, 0, 6, f_cb_idx)  # v0 = this.filePathCallback
    ar.branch_21t(0x38, 0, "done")  # if null -> return
    ar.insn_11n(0x12, 1, 0)  # v1 = null (Uri[] results)
    ar.insn_22c(0x5B, 1, 6, f_cb_idx)  # this.filePathCallback = null

    # Only inspect clipData / parseResult when resultCode == RESULT_OK (-1) and data != null
    ar.insn_11n(0x12, 2, -1)  # v2 = -1 (Activity.RESULT_OK)
    ar.branch_22t(0x33, 8, 2, "deliver")
    ar.branch_21t(0x38, 9, "deliver")

    ar.invoke_35c(0x6E, m_get_clip_idx, (9,))  # v2 = data.getClipData()
    ar.insn_11x(0x0C, 2)
    ar.branch_21t(0x38, 2, "fallback_single")  # if clip == null -> parseResult

    ar.invoke_35c(0x6E, m_clip_count_idx, (2,))  # v3 = clip.getItemCount()
    ar.insn_11x(0x0A, 3)
    ar.branch_21t(0x3D, 3, "fallback_single")  # if-lez v3 -> parseResult

    ar.insn_22c(0x23, 1, 3, t_uri_arr_idx)  # v1 = new Uri[v3]
    ar.insn_11n(0x12, 4, 0)  # v4 = i = 0

    ar.label("clip_loop")
    ar.branch_22t(0x35, 4, 3, "deliver")  # if-ge v4, v3 -> deliver
    ar.invoke_35c(0x6E, m_clip_item_idx, (2, 4))  # clip.getItemAt(i)
    ar.insn_11x(0x0C, 5)
    ar.invoke_35c(0x6E, m_item_uri_idx, (5,))  # item.getUri()
    ar.insn_11x(0x0C, 5)
    ar.insn_23x(0x4D, 5, 1, 4)  # aput-object v5, v1[v4]
    ar.insn_22b(0xD8, 4, 4, 1)  # i += 1
    ar.branch_10t("clip_loop")

    ar.label("fallback_single")
    ar.invoke_35c(0x71, m_parse_idx, (8, 9))  # FileChooserParams.parseResult(res, data)
    ar.insn_11x(0x0C, 1)

    ar.label("deliver")
    ar.invoke_35c(0x72, m_recv_idx, (0, 1))  # cb.onReceiveValue(v1)
    ar.branch_10t("done")

    ar.label("check_save_req")
    ar.insn_21s(0x13, 1, 1002)
    ar.branch_22t(0x33, 7, 1, "done")
    ar.insn_22c(0x54, 0, 6, f_pending_save_idx)  # v0 = pendingSaveBase64
    ar.insn_11n(0x12, 1, 0)
    ar.insn_22c(0x5B, 1, 6, f_pending_save_idx)  # clear pendingSaveBase64
    ar.branch_21t(0x38, 0, "done")
    ar.insn_11n(0x12, 2, -1)
    ar.branch_22t(0x33, 8, 2, "done")
    ar.branch_21t(0x38, 9, "done")

    ar.label("save_try_start")
    ar.invoke_35c(0x6E, m_get_data_idx, (9,))  # data.getData()
    ar.insn_11x(0x0C, 2)  # v2 = uri
    ar.branch_21t(0x38, 2, "done")
    ar.insn_11n(0x12, 1, 0)
    ar.invoke_35c(0x71, m_b64_decode_idx, (0, 1))  # Base64.decode(v0, 0)
    ar.insn_11x(0x0C, 3)  # v3 = byte[]
    ar.invoke_35c(0x6E, m_act_get_cr_idx, (6,))
    ar.insn_11x(0x0C, 4)  # v4 = cr
    ar.invoke_35c(0x6E, m_cr_open_os_idx, (4, 2))
    ar.insn_11x(0x0C, 5)  # v5 = os
    ar.branch_21t(0x38, 5, "done")
    ar.invoke_35c(0x6E, m_os_write_idx, (5, 3))
    ar.invoke_35c(0x6E, m_os_flush_idx, (5,))
    ar.invoke_35c(0x6E, m_os_close_idx, (5,))
    ar.insn_21c(0x1A, 1, s_saved_toast_idx)
    ar.insn_11n(0x12, 2, 1)
    ar.invoke_35c(0x71, m_toast_make_idx, (6, 1, 2))
    ar.insn_11x(0x0C, 1)
    ar.invoke_35c(0x6E, m_toast_show_idx, (1,))
    ar.label("save_try_end")
    ar.branch_10t("done")

    ar.label("save_catch")
    ar.insn_11x(0x0D, 0)

    ar.label("done")
    ar.insn_10x(0x0E)  # return-void

    ar_insns = ar.finalize()
    ar_insns_sz = len(ar_insns) // 2
    ar_pad = b"\x00\x00" if (ar_insns_sz % 2 == 1) else b""
    ar_handlers = bytearray()
    ar_handlers.extend(write_uleb128(1))
    ar_handler_off = len(ar_handlers)
    ar_handlers.extend(write_sleb128(1))
    ar_handlers.extend(write_uleb128(t_exc_idx))
    ar_handlers.extend(write_uleb128(ar.labels["save_catch"]))
    ar_try_start = ar.labels["save_try_start"]
    ar_try_count = ar.labels["save_try_end"] - ar_try_start
    ar_try_item = struct.pack("<IHH", ar_try_start, ar_try_count, ar_handler_off)
    ar_code_item = (
        struct.pack("<HHHHII", 10, 4, 4, 1, 0, ar_insns_sz)
        + ar_insns
        + ar_pad
        + ar_try_item
        + bytes(ar_handlers)
    )

    # 10a. Build code_item for MainActivity$2.onJsPrompt(WebView, String, String, String, JsPromptResult)Z
    # regs=16, ins=6, outs=4 -> locals: v0..v9, params: v10=this, v11=view, v12=url, v13=msg, v14=defaultVal, v15=result
    s_gps_save_tag_idx = str_to_idx["__GPS_SAVE_FILE__"]
    s_nl_idx = str_to_idx["\n"]
    s_slash_idx = str_to_idx["/"]
    s_disp_name_idx = str_to_idx["_display_name"]
    s_mime_col_idx = str_to_idx["mime_type"]
    s_rel_path_idx = str_to_idx["relative_path"]
    s_saved_prefix_idx = str_to_idx["SAVED:"]
    s_saved_toast_pre_idx = str_to_idx["Saved to Phone Storage: "]
    s_picker_idx = str_to_idx["PICKER"]
    s_create_doc_idx = str_to_idx["android.intent.action.CREATE_DOCUMENT"]
    s_extra_title_idx = str_to_idx["android.intent.extra.TITLE"]
    t_cv_idx = type_to_idx["Landroid/content/ContentValues;"]
    f_sdk_int_idx = field_to_idx[field_sdk_int]
    f_downloads_uri_idx = field_to_idx[field_downloads_uri]
    m_str_eq_idx = method_to_idx[m_str_equals]
    m_str_split_idx = method_to_idx[m_str_split]
    m_str_concat_idx = method_to_idx[m_str_concat]
    m_prompt_confirm_idx = method_to_idx[m_js_prompt_confirm]
    m_prompt_cancel_idx = method_to_idx[m_js_prompt_cancel]
    m_cv_init_idx = method_to_idx[m_cv_init]
    m_cv_put_idx = method_to_idx[m_cv_put]
    m_cr_insert_idx = method_to_idx[m_cr_insert]
    m_put_extra_str_idx = method_to_idx[m_intent_put_extra_str]

    s_gps_exit_tag_idx = str_to_idx["__GPS_EXIT_APP__"]
    s_exit_val_idx = str_to_idx["EXIT"]
    m_act_finish_idx = method_to_idx[m_act_finish]

    jp = DalvikAssembler()
    jp.branch_21t(0x38, 13, "jp_ret_false")
    jp.insn_21c(0x1A, 0, s_gps_exit_tag_idx)
    jp.invoke_35c(0x6E, m_str_eq_idx, (13, 0))
    jp.insn_11x(0x0A, 0)
    jp.branch_21t(0x38, 0, "jp_check_save")
    jp.insn_21c(0x1A, 0, s_exit_val_idx)
    jp.invoke_35c(0x6E, m_prompt_confirm_idx, (15, 0))
    jp.insn_22c(0x54, 7, 10, f_this0_idx)  # v7 = MainActivity
    jp.invoke_35c(0x6E, m_act_finish_idx, (7,))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)

    jp.label("jp_check_save")
    jp.insn_21c(0x1A, 0, s_gps_save_tag_idx)
    jp.invoke_35c(0x6E, m_str_eq_idx, (13, 0))
    jp.insn_11x(0x0A, 0)
    jp.branch_21t(0x38, 0, "jp_ret_false")

    jp.branch_21t(0x39, 14, "jp_try_start")
    jp.invoke_35c(0x6E, m_prompt_cancel_idx, (15,))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)

    jp.label("jp_try_start")
    jp.insn_21c(0x1A, 0, s_nl_idx)
    jp.insn_11n(0x12, 1, 4)
    jp.invoke_35c(0x6E, m_str_split_idx, (14, 0, 1))
    jp.insn_11x(0x0C, 0)  # v0 = String[] parts
    jp.insn_12x(0x21, 1, 0)  # v1 = parts.length
    jp.insn_11n(0x12, 2, 4)
    jp.branch_22t(0x35, 1, 2, "jp_parts_ok")
    jp.invoke_35c(0x6E, m_prompt_cancel_idx, (15,))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)

    jp.label("jp_parts_ok")
    jp.insn_11n(0x12, 1, 0)
    jp.insn_23x(0x46, 2, 0, 1)  # v2 = fileName
    jp.insn_11n(0x12, 1, 1)
    jp.insn_23x(0x46, 3, 0, 1)  # v3 = mimeType
    jp.insn_11n(0x12, 1, 2)
    jp.insn_23x(0x46, 4, 0, 1)  # v4 = relPath
    jp.insn_11n(0x12, 1, 3)
    jp.insn_23x(0x46, 5, 0, 1)  # v5 = b64
    jp.insn_11n(0x12, 1, 0)
    jp.invoke_35c(0x71, m_b64_decode_idx, (5, 1))
    jp.insn_11x(0x0C, 6)  # v6 = byte[] bytes
    jp.insn_22c(0x54, 7, 10, f_this0_idx)  # v7 = MainActivity
    jp.insn_21c(0x60, 0, f_sdk_int_idx)  # v0 = Build.VERSION.SDK_INT
    jp.insn_21s(0x13, 1, 29)
    jp.branch_22t(0x34, 0, 1, "jp_try_picker")  # if SDK_INT < 29 -> picker

    jp.label("jp_ms_start")
    jp.insn_21c(0x22, 0, t_cv_idx)
    jp.invoke_35c(0x70, m_cv_init_idx, (0,))
    jp.insn_21c(0x1A, 1, s_disp_name_idx)
    jp.invoke_35c(0x6E, m_cv_put_idx, (0, 1, 2))
    jp.insn_21c(0x1A, 1, s_mime_col_idx)
    jp.invoke_35c(0x6E, m_cv_put_idx, (0, 1, 3))
    jp.insn_21c(0x1A, 1, s_rel_path_idx)
    jp.invoke_35c(0x6E, m_cv_put_idx, (0, 1, 4))
    jp.invoke_35c(0x6E, m_act_get_cr_idx, (7,))
    jp.insn_11x(0x0C, 1)  # v1 = cr
    jp.insn_21c(0x62, 8, f_downloads_uri_idx)
    jp.invoke_35c(0x6E, m_cr_insert_idx, (1, 8, 0))
    jp.insn_11x(0x0C, 8)  # v8 = uri
    jp.branch_21t(0x38, 8, "jp_try_picker")
    jp.invoke_35c(0x6E, m_cr_open_os_idx, (1, 8))
    jp.insn_11x(0x0C, 9)  # v9 = os
    jp.branch_21t(0x38, 9, "jp_try_picker")
    jp.invoke_35c(0x6E, m_os_write_idx, (9, 6))
    jp.invoke_35c(0x6E, m_os_flush_idx, (9,))
    jp.invoke_35c(0x6E, m_os_close_idx, (9,))

    jp.insn_21c(0x1A, 0, s_saved_toast_pre_idx)
    jp.invoke_35c(0x6E, m_str_concat_idx, (0, 2))
    jp.insn_11x(0x0C, 0)
    jp.insn_11n(0x12, 1, 1)
    jp.invoke_35c(0x71, m_toast_make_idx, (7, 0, 1))
    jp.insn_11x(0x0C, 0)
    jp.invoke_35c(0x6E, m_toast_show_idx, (0,))

    jp.insn_21c(0x1A, 0, s_saved_prefix_idx)
    jp.invoke_35c(0x6E, m_str_concat_idx, (0, 4))
    jp.insn_11x(0x0C, 0)
    jp.insn_21c(0x1A, 1, s_slash_idx)
    jp.invoke_35c(0x6E, m_str_concat_idx, (0, 1))
    jp.insn_11x(0x0C, 0)
    jp.invoke_35c(0x6E, m_str_concat_idx, (0, 2))
    jp.insn_11x(0x0C, 0)
    jp.invoke_35c(0x6E, m_prompt_confirm_idx, (15, 0))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)
    jp.label("jp_ms_end")

    jp.label("jp_ms_catch")
    jp.insn_11x(0x0D, 0)

    jp.label("jp_try_picker")
    jp.insn_22c(0x5B, 5, 7, f_pending_save_idx)  # act.pendingSaveBase64 = b64
    jp.insn_21c(0x22, 0, t_intent_idx)
    jp.insn_21c(0x1A, 1, s_create_doc_idx)
    jp.invoke_35c(0x70, m_intent_init_idx, (0, 1))
    jp.insn_21c(0x1A, 1, s_openable_idx)
    jp.invoke_35c(0x6E, m_add_cat_idx, (0, 1))
    jp.invoke_35c(0x6E, m_set_type_idx, (0, 3))
    jp.insn_21c(0x1A, 1, s_extra_title_idx)
    jp.invoke_35c(0x6E, m_put_extra_str_idx, (0, 1, 2))
    jp.insn_21s(0x13, 1, 1002)
    jp.invoke_35c(0x6E, m_start_act_idx, (7, 0, 1))
    jp.insn_21c(0x1A, 0, s_picker_idx)
    jp.invoke_35c(0x6E, m_prompt_confirm_idx, (15, 0))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)
    jp.label("jp_try_end")

    jp.label("jp_outer_catch")
    jp.insn_11x(0x0D, 0)
    jp.invoke_35c(0x6E, m_prompt_cancel_idx, (15,))
    jp.insn_11n(0x12, 0, 1)
    jp.insn_11x(0x0F, 0)

    jp.label("jp_ret_false")
    jp.insn_11n(0x12, 0, 0)
    jp.insn_11x(0x0F, 0)

    jp_insns = jp.finalize()
    jp_insns_sz = len(jp_insns) // 2
    jp_pad = b"\x00\x00" if (jp_insns_sz % 2 == 1) else b""
    jp_handlers = bytearray()
    jp_handlers.extend(write_uleb128(2))
    jp_h_outer_off = len(jp_handlers)
    jp_handlers.extend(write_sleb128(1))
    jp_handlers.extend(write_uleb128(t_exc_idx))
    jp_handlers.extend(write_uleb128(jp.labels["jp_outer_catch"]))
    jp_h_ms_off = len(jp_handlers)
    jp_handlers.extend(write_sleb128(1))
    jp_handlers.extend(write_uleb128(t_exc_idx))
    jp_handlers.extend(write_uleb128(jp.labels["jp_ms_catch"]))

    jp_tries = (
        struct.pack("<IHH", jp.labels["jp_try_start"], jp.labels["jp_ms_start"] - jp.labels["jp_try_start"], jp_h_outer_off)
        + struct.pack("<IHH", jp.labels["jp_ms_start"], jp.labels["jp_ms_end"] - jp.labels["jp_ms_start"], jp_h_ms_off)
        + struct.pack("<IHH", jp.labels["jp_try_picker"], jp.labels["jp_try_end"] - jp.labels["jp_try_picker"], jp_h_outer_off)
    )
    jp_code_item = (
        struct.pack("<HHHHII", 16, 6, 4, 3, 0, jp_insns_sz)
        + jp_insns
        + jp_pad
        + jp_tries
        + bytes(jp_handlers)
    )

    # 10b. Build code_item for MainActivity$1.shouldOverrideUrlLoading(WebView, WebResourceRequest)Z
    f_this0_1_idx = field_to_idx[
        (
            "Lpk/edu/gpschambai/schoolapp/MainActivity$1;",
            "Lpk/edu/gpschambai/schoolapp/MainActivity;",
            "this$0",
        )
    ]
    m_get_url_idx = method_to_idx[
        (
            "Landroid/webkit/WebResourceRequest;",
            ("L", "Landroid/net/Uri;", ()),
            "getUrl",
        )
    ]
    m_get_host_idx = method_to_idx[
        (
            "Landroid/net/Uri;",
            ("L", "Ljava/lang/String;", ()),
            "getHost",
        )
    ]
    m_eq_ic_idx = method_to_idx[
        (
            "Ljava/lang/String;",
            ("ZL", "Z", ("Ljava/lang/String;",)),
            "equalsIgnoreCase",
        )
    ]
    s_appassets_idx = str_to_idx["appassets.androidplatform.net"]
    s_action_view_idx = str_to_idx["android.intent.action.VIEW"]
    m_intent_view_init_idx = method_to_idx[m_intent_view_init]
    m_start_act_only_idx = method_to_idx[m_start_act]

    ov_insns = bytearray()
    ov_insns += struct.pack("<BBHH", 0x72, 0x10, m_get_url_idx, 0x0005)
    ov_insns += bytes([0x0C, 0x00])
    ov_insns += struct.pack("<BBh", 0x38, 0x00, 31)
    ov_insns += struct.pack("<BBHH", 0x6E, 0x10, m_get_host_idx, 0x0000)
    ov_insns += bytes([0x0C, 0x01])
    ov_insns += struct.pack("<BBH", 0x1A, 0x02, s_appassets_idx)
    ov_insns += struct.pack("<BBHH", 0x6E, 0x20, m_eq_ic_idx, 0x0012)
    ov_insns += bytes([0x0A, 0x01])
    ov_insns += struct.pack("<BBh", 0x39, 0x01, 19)
    ov_insns += struct.pack("<BBH", 0x22, 0x01, t_intent_idx)
    ov_insns += struct.pack("<BBH", 0x1A, 0x02, s_action_view_idx)
    ov_insns += struct.pack("<BBHH", 0x70, 0x30, m_intent_view_init_idx, 0x0021)
    ov_insns += struct.pack("<BBH", 0x54, 0x30, f_this0_1_idx)
    ov_insns += struct.pack("<BBHH", 0x6E, 0x20, m_start_act_only_idx, 0x0010)
    ov_insns += bytes([0x12, 0x10])
    ov_insns += bytes([0x0F, 0x00])
    ov_insns += bytes([0x0D, 0x00])
    ov_insns += bytes([0x12, 0x10])
    ov_insns += bytes([0x0F, 0x00])
    ov_insns += bytes([0x12, 0x00])
    ov_insns += bytes([0x0F, 0x00])

    ov_insns_sz = len(ov_insns) // 2
    assert ov_insns_sz == 37, f"Expected 37 code units, got {ov_insns_sz}"

    ov_pad = b"\x00\x00"
    ov_handlers = bytearray()
    ov_handlers.extend(write_uleb128(1))
    ov_handler_off = len(ov_handlers)
    ov_handlers.extend(write_sleb128(1))
    ov_handlers.extend(write_uleb128(t_exc_idx))
    ov_handlers.extend(write_uleb128(0x20))

    ov_try_item = struct.pack("<IHH", 0x12, 0x1E - 0x12, ov_handler_off)
    ov_code_item = (
        struct.pack("<HHHHII", 6, 3, 3, 1, 0, ov_insns_sz)
        + bytes(ov_insns)
        + ov_pad
        + ov_try_item
        + bytes(ov_handlers)
    )

    # 10c. Build code_item for MainActivity.onBackPressed()V -> delegates to window.__gpsHandleAndroidBack()
    f_main_webview_idx = field_to_idx[(
        "Lpk/edu/gpschambai/schoolapp/MainActivity;",
        "Landroid/webkit/WebView;",
        "webView",
    )]
    m_webview_eval_js_idx = method_to_idx[m_webview_eval_js]
    m_super_on_back_idx = method_to_idx[(
        "Landroid/app/Activity;",
        proto_void_void,
        "onBackPressed",
    )]
    s_js_handle_back_idx = str_to_idx["window.__gpsHandleAndroidBack && window.__gpsHandleAndroidBack()"]

    ob = DalvikAssembler()
    # regs=4, ins=1, outs=3 -> locals: v0..v2, params: v3=this
    ob.insn_22c(0x54, 0, 3, f_main_webview_idx)
    ob.branch_21t(0x38, 0, "ob_super")
    ob.insn_21c(0x1A, 1, s_js_handle_back_idx)
    ob.insn_11n(0x12, 2, 0)
    ob.invoke_35c(0x6E, m_webview_eval_js_idx, (0, 1, 2))
    ob.insn_10x(0x0E)
    ob.label("ob_super")
    ob.invoke_35c(0x6F, m_super_on_back_idx, (3,))
    ob.insn_10x(0x0E)

    ob_insns = ob.finalize()
    ob_insns_sz = len(ob_insns) // 2
    ob_code_item = struct.pack("<HHHHII", 4, 1, 3, 0, 0, ob_insns_sz) + ob_insns

    # 11. Assemble all code_items and update classes
    for cls in orig_classes:
        new_dm = []
        for m_tup, fl, co in cls["dmethods"]:
            ci_bytes = remap_existing_code_item(co)
            new_dm.append((method_to_idx[m_tup], fl, ci_bytes))
        new_vm = []
        for m_tup, fl, co in cls["vmethods"]:
            if (
                cls["class_type"] == "Lpk/edu/gpschambai/schoolapp/MainActivity$1;"
                and m_tup[2] == "shouldOverrideUrlLoading"
            ):
                new_vm.append((method_to_idx[m_tup], fl, ov_code_item))
            elif (
                cls["class_type"] == "Lpk/edu/gpschambai/schoolapp/MainActivity;"
                and m_tup[2] == "onBackPressed"
            ):
                new_vm.append((method_to_idx[m_tup], fl, ob_code_item))
            else:
                ci_bytes = remap_existing_code_item(co)
                new_vm.append((method_to_idx[m_tup], fl, ci_bytes))

        if cls["class_type"] == "Lpk/edu/gpschambai/schoolapp/MainActivity$2;":
            new_vm.append((method_to_idx[m_chrome_on_show_fc], 0x0001, fc_code_item))
            new_vm.append((method_to_idx[m_chrome_on_js_prompt], 0x0001, jp_code_item))
        elif cls["class_type"] == "Lpk/edu/gpschambai/schoolapp/MainActivity;":
            cls["ifields"].append((field_file_path_cb, 0x0001))
            cls["ifields"].append((field_pending_save_b64, 0x0001))
            new_vm.append((method_to_idx[m_main_on_act_res], 0x0004, ar_code_item))

        cls["sfields_sorted"] = sorted(
            [(field_to_idx[f], fl) for f, fl in cls["sfields"]], key=lambda x: x[0]
        )
        cls["ifields_sorted"] = sorted(
            [(field_to_idx[f], fl) for f, fl in cls["ifields"]], key=lambda x: x[0]
        )
        cls["dmethods_sorted"] = sorted(new_dm, key=lambda x: x[0])
        cls["vmethods_sorted"] = sorted(new_vm, key=lambda x: x[0])

    # 12. Layout the entire DEX binary cleanly
    n_strings = len(sorted_strings)
    n_types = len(sorted_types)
    n_protos = len(sorted_protos)
    n_fields = len(sorted_fields)
    n_methods = len(sorted_methods)
    n_classes = len(orig_classes)

    off_header = 0
    off_string_ids = 112
    off_type_ids = off_string_ids + n_strings * 4
    off_proto_ids = off_type_ids + n_types * 4
    off_field_ids = off_proto_ids + n_protos * 12
    off_method_ids = off_field_ids + n_fields * 8
    off_class_defs = off_method_ids + n_methods * 8
    off_data_start = off_class_defs + n_classes * 32

    out = bytearray(off_data_start)

    def align4():
        while len(out) % 4 != 0:
            out.append(0)

    # A. Write code_items (4-byte aligned)
    align4()
    off_code_items = len(out)
    n_code_items = 0
    for cls in orig_classes:
        for m_list in (cls["dmethods_sorted"], cls["vmethods_sorted"]):
            for i in range(len(m_list)):
                align4()
                m_idx, fl, ci_bytes = m_list[i]
                co_off = len(out)
                out.extend(ci_bytes)
                m_list[i] = (m_idx, fl, co_off)
                n_code_items += 1

    # B. Write type_list items for protos (4-byte aligned)
    align4()
    off_type_lists = len(out)
    proto_param_offs = []
    unique_param_tuples = {}
    for sh, ret, params in sorted_protos:
        if not params:
            proto_param_offs.append(0)
        else:
            if params not in unique_param_tuples:
                align4()
                tl_off = len(out)
                out.extend(struct.pack("<I", len(params)))
                for p_t in params:
                    out.extend(struct.pack("<H", type_to_idx[p_t]))
                unique_param_tuples[params] = tl_off
            proto_param_offs.append(unique_param_tuples[params])
    n_type_lists = len(unique_param_tuples)

    # C. Write string_data_items
    off_string_data = len(out)
    string_data_offs = []
    for s in sorted_strings:
        u_len, s_bytes = string_map_bytes[s]
        string_data_offs.append(len(out))
        out.extend(write_uleb128(u_len))
        out.extend(s_bytes)
        out.append(0)

    # D. Write class_data_items
    off_class_data = len(out)
    class_data_offs = []
    for cls in orig_classes:
        cd_off = len(out)
        class_data_offs.append(cd_off)
        sf = cls["sfields_sorted"]
        iflds = cls["ifields_sorted"]
        dm = cls["dmethods_sorted"]
        vm = cls["vmethods_sorted"]
        out.extend(write_uleb128(len(sf)))
        out.extend(write_uleb128(len(iflds)))
        out.extend(write_uleb128(len(dm)))
        out.extend(write_uleb128(len(vm)))

        prev = 0
        for f_idx, fl in sf:
            out.extend(write_uleb128(f_idx - prev))
            out.extend(write_uleb128(fl))
            prev = f_idx

        prev = 0
        for f_idx, fl in iflds:
            out.extend(write_uleb128(f_idx - prev))
            out.extend(write_uleb128(fl))
            prev = f_idx

        prev = 0
        for m_idx, fl, co_off in dm:
            out.extend(write_uleb128(m_idx - prev))
            out.extend(write_uleb128(fl))
            out.extend(write_uleb128(co_off))
            prev = m_idx

        prev = 0
        for m_idx, fl, co_off in vm:
            out.extend(write_uleb128(m_idx - prev))
            out.extend(write_uleb128(fl))
            out.extend(write_uleb128(co_off))
            prev = m_idx

    # E. Write map_list (4-byte aligned)
    align4()
    off_map_list = len(out)
    map_entries = [
        (0x0000, 1, off_header),
        (0x0001, n_strings, off_string_ids),
        (0x0002, n_types, off_type_ids),
        (0x0003, n_protos, off_proto_ids),
        (0x0004, n_fields, off_field_ids),
        (0x0005, n_methods, off_method_ids),
        (0x0006, n_classes, off_class_defs),
        (0x2001, n_code_items, off_code_items),
        (0x1001, n_type_lists, off_type_lists),
        (0x2002, n_strings, off_string_data),
        (0x2000, n_classes, off_class_data),
        (0x1000, 1, off_map_list),
    ]
    out.extend(struct.pack("<I", len(map_entries)))
    for m_type, m_cnt, m_off in map_entries:
        out.extend(struct.pack("<HHII", m_type, 0, m_cnt, m_off))

    align4()
    total_file_size = len(out)
    data_size = total_file_size - off_data_start

    # Populate index tables
    for i, s_off in enumerate(string_data_offs):
        struct.pack_into("<I", out, off_string_ids + i * 4, s_off)

    for i, t_str in enumerate(sorted_types):
        struct.pack_into("<I", out, off_type_ids + i * 4, str_to_idx[t_str])

    for i, (sh, ret, _params) in enumerate(sorted_protos):
        struct.pack_into(
            "<III",
            out,
            off_proto_ids + i * 12,
            str_to_idx[sh],
            type_to_idx[ret],
            proto_param_offs[i],
        )

    for i, (c_str, t_str, n_str) in enumerate(sorted_fields):
        struct.pack_into(
            "<HHI",
            out,
            off_field_ids + i * 8,
            type_to_idx[c_str],
            type_to_idx[t_str],
            str_to_idx[n_str],
        )

    for i, (c_str, p_tup, n_str) in enumerate(sorted_methods):
        struct.pack_into(
            "<HHI",
            out,
            off_method_ids + i * 8,
            type_to_idx[c_str],
            proto_to_idx[p_tup],
            str_to_idx[n_str],
        )

    for i, cls in enumerate(orig_classes):
        src_idx = str_to_idx[cls["src_str"]] if cls["src_str"] else 0xFFFFFFFF
        struct.pack_into(
            "<IIIIIIII",
            out,
            off_class_defs + i * 32,
            type_to_idx[cls["class_type"]],
            cls["flags"],
            type_to_idx[cls["super_type"]],
            0,
            src_idx,
            0,
            class_data_offs[i],
            0,
        )

    # Write DEX header
    out[0:8] = b"dex\n035\x00"
    struct.pack_into("<III", out, 32, total_file_size, 112, 0x12345678)
    struct.pack_into("<III", out, 44, 0, 0, off_map_list)
    struct.pack_into("<II", out, 56, n_strings, off_string_ids)
    struct.pack_into("<II", out, 64, n_types, off_type_ids)
    struct.pack_into("<II", out, 72, n_protos, off_proto_ids)
    struct.pack_into("<II", out, 80, n_fields, off_field_ids)
    struct.pack_into("<II", out, 88, n_methods, off_method_ids)
    struct.pack_into("<II", out, 96, n_classes, off_class_defs)
    struct.pack_into("<II", out, 104, data_size, off_data_start)

    # Compute SHA-1 signature (bytes 32..end) and Adler32 checksum (bytes 12..end)
    sha1_digest = hashlib.sha1(out[32:]).digest()
    out[12:32] = sha1_digest
    adler = zlib.adler32(out[12:]) & 0xFFFFFFFF
    struct.pack_into("<I", out, 8, adler)

    print(
        f"Patched classes.dex successfully: {len(out)} bytes "
        f"(strings={n_strings}, types={n_types}, methods={n_methods}, code_items={n_code_items})"
    )
    return bytes(out)


if __name__ == "__main__":
    import zipfile

    with zipfile.ZipFile("scripts/android_base_template.zip", "r") as zf:
        orig = zf.read("classes.dex")
    patched = patch_classes_dex(orig)
    with open("/tmp/patched_classes.dex", "wb") as fp:
        fp.write(patched)
