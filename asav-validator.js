(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SEVEXASAV = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const HEADER_SIZE = 0x170;
  const TAG_SIZE = 32;
  const CHECKSUM_OFFSET = 0x160;
  const END_OFFSET = 0x168;
  const SEED = 0x4bf672ed;
  const MAX_JSAV_SIZE = 64 * 1024 * 1024;
  const STORY_FLAGS = 0x180;
  const STORY_MODE = 3;

  function asBytes(input) {
    if (input instanceof Uint8Array) return input;
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    throw new TypeError("Expected an ArrayBuffer or byte array.");
  }

  function checksum(bytes) {
    let value = SEED >>> 0;
    for (let i = 0; i < HEADER_SIZE; i++) {
      const signed = i >= CHECKSUM_OFFSET && i < CHECKSUM_OFFSET + 4
        ? 0
        : (bytes[i] > 127 ? bytes[i] - 256 : bytes[i]);
      value = (value + signed) >>> 0;
      value = (value + (value << 10)) >>> 0;
      value ^= value >>> 6;
    }
    value = (value + (value << 3)) >>> 0;
    value ^= value >>> 11;
    value = (value + (value << 15)) >>> 0;
    return value >>> 0;
  }

  function readU32(view, offset) {
    return view.getUint32(offset, true);
  }

  function readU64(view, offset) {
    if (typeof view.getBigUint64 === "function") {
      const value = view.getBigUint64(offset, true);
      return value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : value.toString();
    }
    const low = view.getUint32(offset, true);
    const high = view.getUint32(offset + 4, true);
    const value = high * 0x100000000 + low;
    return Number.isSafeInteger(value) ? value : String(high) + ":" + String(low);
  }

  function readUtf16(bytes, start, end) {
    let result = "";
    for (let offset = start; offset + 1 < end; offset += 2) {
      const code = bytes[offset] | (bytes[offset + 1] << 8);
      if (code === 0) break;
      result += String.fromCharCode(code);
    }
    return result;
  }

  function readAscii(bytes, start, end) {
    let result = "";
    for (let offset = start; offset < end && bytes[offset] !== 0; offset++) {
      result += String.fromCharCode(bytes[offset]);
    }
    return result;
  }

  function inspectAsav(input, fileSize) {
    const bytes = asBytes(input);
    const declaredFileSize = Number.isSafeInteger(fileSize) && fileSize >= bytes.length
      ? fileSize
      : bytes.length;

    if (bytes.length < 4 ||
        String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== "ASAV") {
      return {
        recognized: false,
        format: "unknown",
        fileSize: declaredFileSize,
        valid: false,
        checks: [{ code: "not_asav", status: "warning", message: "Magic ASAV non trovato all'inizio del file." }]
      };
    }

    if (bytes.length < HEADER_SIZE) {
      return {
        recognized: true,
        format: "ASAV",
        fileSize: declaredFileSize,
        valid: false,
        checks: [{ code: "header_truncated", status: "fail", message: "Header ASAV incompleto: servono almeno 0x170 byte." }]
      };
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const header = {
      version: readU32(view, 0x04),
      kind: readU32(view, 0x08),
      mode: readU32(view, 0x0c),
      flags: readU32(view, 0x10),
      headerSize: readU32(view, 0x14),
      clearEnd: readU32(view, 0x18),
      decodedEnd: readU32(view, 0x1c),
      timestamp: readU64(view, 0x20),
      title: readUtf16(bytes, 0x28, 0x128),
      slot: readAscii(bytes, 0x128, 0x150),
      autosaveMarker: readU32(view, 0x150),
      listParameter: readU32(view, 0x154),
      completion: view.getFloat32(0x158, true),
      slotIndex: readU32(view, 0x15c),
      storedChecksum: readU32(view, CHECKSUM_OFFSET),
      logicalEnd: readU32(view, END_OFFSET),
      reserved164: readU32(view, 0x164),
      reserved16c: readU32(view, 0x16c)
    };

    const computedChecksum = checksum(bytes);
    const checks = [];
    function add(code, status, message) {
      checks.push({ code: code, status: status, message: message });
    }

    add("header_size", header.headerSize === HEADER_SIZE ? "pass" : "fail",
      header.headerSize === HEADER_SIZE
        ? "Dimensione header corretta (0x170)."
        : "Dimensione header inattesa: 0x" + header.headerSize.toString(16) + ".");

    add("version", header.version === 1 || header.version === 2 ? "pass" : "fail",
      header.version === 1 ? "Versione 1: contenitore PS5." :
      header.version === 2 ? "Versione 2: contenitore Xbox Series." :
      "Versione ASAV non riconosciuta: " + header.version + ".");

    add("kind", [1, 2, 3].includes(header.kind) ? "pass" : "warning",
      header.kind === 1 ? "Tipo 1: story save." :
      header.kind === 2 ? "Tipo 2: settings." :
      header.kind === 3 ? "Tipo 3: player data." :
      "Tipo ASAV non documentato da questo profilo: " + header.kind + ".");

    add("checksum", header.storedChecksum === computedChecksum ? "pass" : "fail",
      header.storedChecksum === computedChecksum
        ? "Checksum dell'header valido."
        : "Checksum dell'header non corrispondente.");

    add("reserved", header.reserved164 === 0 && header.reserved16c === 0 ? "pass" : "warning",
      header.reserved164 === 0 && header.reserved16c === 0
        ? "Campi riservati a zero."
        : "Uno o più campi riservati non sono zero.");

    const isStory = header.kind === 1;
    if (!isStory) {
      add("story_profile", "warning",
        "Header riconosciuto, ma il profilo strutturale story-save non viene applicato a questo tipo.");
    } else {
      add("story_mode_flags",
        header.mode === STORY_MODE && header.flags === STORY_FLAGS ? "pass" : "fail",
        header.mode === STORY_MODE && header.flags === STORY_FLAGS
          ? "Mode e flag corrispondono al profilo story-save documentato."
          : "Mode o flag diversi dal profilo story-save atteso (mode 3, flags 0x180).");

      const slotMatch = /^SARC[0-9]{4}$/.test(header.slot);
      add("slot_name", slotMatch ? "pass" : "fail",
        slotMatch ? "Nome slot nel formato SARCnnnn." : "Nome slot non conforme al formato SARCnnnn.");

      if (slotMatch) {
        const numericSlot = Number(header.slot.slice(4));
        const slotMatchesIndex = numericSlot <= 15 && header.slotIndex === numericSlot;
        add("slot_index", slotMatchesIndex ? "pass" : "fail",
          slotMatchesIndex
            ? "Indice slot coerente con il nome dello slot."
            : "Indice slot non coerente con il nome SARC o fuori dall'intervallo 0–15.");

        const expectedAutosave = numericSlot === 15 ? 0x10000 : 0;
        add("autosave_marker", header.autosaveMarker === expectedAutosave ? "pass" : "fail",
          header.autosaveMarker === expectedAutosave
            ? "Indicatore autosave coerente con lo slot."
            : "Indicatore autosave non coerente con lo slot.");
      }

      add("completion", Number.isFinite(header.completion) &&
        header.completion >= 0 && header.completion <= 100 ? "pass" : "warning",
        Number.isFinite(header.completion) && header.completion >= 0 && header.completion <= 100
          ? "Percentuale di completamento nell'intervallo 0–100."
          : "Percentuale di completamento fuori intervallo o non valida.");
    }

    if (isStory) {
      const end = header.logicalEnd;
      const minEnd = HEADER_SIZE + 16 + TAG_SIZE;
      const hasValidEnd = end >= minEnd && ((end - HEADER_SIZE - TAG_SIZE) % 16 === 0);
      add("logical_end_alignment", hasValidEnd ? "pass" : "fail",
        hasValidEnd
          ? "Fine logica compatibile con blocchi cifrati allineati a 16 byte e trailer da 32 byte."
          : "Fine logica non valida o lunghezza cifrata non allineata a 16 byte.");

      const endInBounds = end <= declaredFileSize;
      add("file_bounds", endInBounds ? "pass" : "fail",
        endInBounds
          ? "La fine logica dichiarata rientra nella dimensione del file."
          : "Il file è più corto della fine logica dichiarata nell'header.");

      const clearRangeValid = header.clearEnd > HEADER_SIZE &&
        hasValidEnd && header.clearEnd <= end - TAG_SIZE;
      add("compressed_range", clearRangeValid ? "pass" : "fail",
        clearRangeValid
          ? "Fine del blocco compresso entro l'area dati."
          : "Lunghezza dichiarata del blocco compresso non valida.");

      if (clearRangeValid && hasValidEnd) {
        const padding = end - TAG_SIZE - header.clearEnd;
        add("padding", padding >= 1 && padding <= 16 ? "pass" : "fail",
          padding >= 1 && padding <= 16
            ? "Padding compatibile con PKCS#7 (" + padding + " byte)."
            : "Padding dichiarato fuori dall'intervallo PKCS#7 (1–16 byte).");
      }

      const decodedLength = header.decodedEnd - HEADER_SIZE;
      const decodedRangeValid = header.decodedEnd > HEADER_SIZE &&
        decodedLength <= MAX_JSAV_SIZE;
      add("decoded_length", decodedRangeValid ? "pass" : "fail",
        decodedRangeValid
          ? "Dimensione JSAV dichiarata entro il limite tecnico di 64 MiB."
          : "Dimensione JSAV dichiarata non valida o superiore a 64 MiB.");

      if (endInBounds && end < declaredFileSize) {
        add("trailing_bytes", "warning",
          (declaredFileSize - end) + " byte seguono la fine logica; possono essere padding residuo di un file PS5 fisso.");
      }
    } else {
      add("story_container_validation", "warning",
        "La validazione del corpo è limitata al profilo story-save; per questo tipo vengono riportati solo i metadati dell'header.");
    }

    const failures = checks.filter(function (item) { return item.status === "fail"; }).length;
    const warnings = checks.filter(function (item) { return item.status === "warning"; }).length;

    return {
      recognized: true,
      format: "ASAV",
      fileSize: declaredFileSize,
      valid: failures === 0,
      status: failures ? "invalid" : (warnings ? "valid_with_warnings" : "valid"),
      summary: failures
        ? failures + " controlli non superati."
        : (warnings ? "Controlli strutturali superati con avvertenze." : "Controlli strutturali superati."),
      header: header,
      computedChecksum: computedChecksum,
      encryptedPayload: (header.flags & 0x80) !== 0,
      integrityTrailerDeclared: (header.flags & 0x100) !== 0,
      bodyDecrypted: false,
      integrityTrailerVerified: false,
      checks: checks
    };
  }

  return {
    HEADER_SIZE: HEADER_SIZE,
    inspectAsav: inspectAsav,
    headerChecksum: function (input) {
      const bytes = asBytes(input);
      if (bytes.length < HEADER_SIZE) throw new RangeError("Incomplete ASAV header.");
      return checksum(bytes);
    }
  };
});
