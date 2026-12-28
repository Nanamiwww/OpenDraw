package main

import "encoding/binary"

// OpenDraw stores a classic vector preview, optionally with a dual EMF+
// representation. Validate its framing and variable-length fields without
// allocating an array of records or asking GDI to decode a damaged file.
// Unknown drawing records fall back to the placeholder on load. The native
// drawing is independent and remains available to the editor.
func validOLEPreview(b []byte) bool {
	if len(b) > oleMaxEMF {
		return false
	}
	if _, _, ok := emfFrame(b); !ok {
		return false
	}
	le := binary.LittleEndian
	size, count := le.Uint32(b[4:]), le.Uint32(b[52:])
	if size < 88 || size%4 != 0 || size > uint32(len(b)) || le.Uint32(b[44:]) != 0x10000 ||
		le.Uint32(b[48:]) != uint32(len(b)) || count < 2 || count > 1<<20 ||
		le.Uint16(b[56:]) == 0 || le.Uint16(b[58:]) != 0 {
		return false
	}
	if n, off := uint64(le.Uint32(b[60:])), uint64(le.Uint32(b[64:])); n != 0 && (off < 88 || off+2*n > uint64(size)) {
		return false
	}
	for _, off := range []int{72, 76, 80, 84} {
		if int32(le.Uint32(b[off:])) <= 0 {
			return false
		}
	}
	if size >= 100 && le.Uint32(b[60:]) == 0 && (le.Uint32(b[88:]) != 0 || le.Uint32(b[96:]) != 0) {
		return false // no embedded pixel formats or OpenGL in vector drawings
	}
	var plus uint8 // 0 classic, 1 EMF+ header seen, 2 EMF+ EOF seen
	handles := uint32(le.Uint16(b[56:]))
	off := int(size)
	for i := uint32(1); i < count; i++ {
		if len(b)-off < 8 {
			return false
		}
		n := le.Uint32(b[off+4:])
		if n < 8 || n%4 != 0 || n > uint32(len(b)-off) {
			return false
		}
		r := b[off : off+int(n)]
		off += int(n)
		kind := le.Uint32(r)
		switch kind {
		case 14: // EOF
			return i+1 == count && off == len(b) && plus != 1 && n == 20 &&
				le.Uint32(r[8:]) == 0 && le.Uint32(r[16:]) == n
		case 17, 18, 19, 20, 21, 22, 24, 25, 34, 57, 58, 98, 115:
			if n != 12 {
				return false
			}
		case 27, 54, 9, 10, 11, 12, 13:
			if n != 16 {
				return false
			}
		case 33, 59, 60, 61, 68:
			if n != 8 {
				return false
			}
		case 42, 43, 62, 63, 64:
			if n != 24 {
				return false
			}
		case 2, 3, 4, 5, 6, 56:
			if n < 28 {
				return false
			}
			unit := uint64(8)
			if kind == 56 {
				unit = 9
			}
			if (28+unit*uint64(le.Uint32(r[24:]))+3)&^3 != uint64(n) {
				return false
			}
		case 37, 38, 39, 40, 82, 95:
			if n < 12 {
				return false
			}
			id := le.Uint32(r[8:])
			if (id == 0 || id >= handles) && !(kind == 37 && id >= 0x80000000 && id <= 0x80000013) {
				return false
			}
			switch kind {
			case 37, 40:
				if n != 12 {
					return false
				}
			case 38:
				if n != 28 {
					return false
				}
			case 39:
				if n != 24 || le.Uint32(r[12:]) > 2 {
					return false
				}
			case 82:
				if n != 104 && n != 332 {
					return false
				}
			case 95:
				if n != 52 || le.Uint32(r[16:]) != 0 || le.Uint32(r[24:]) != 0 || le.Uint32(r[48:]) != 0 {
					return false
				}
			}
		case 84:
			if n < 76 {
				return false
			}
			chars, text, dx := uint64(le.Uint32(r[44:])), uint64(le.Uint32(r[48:])), uint64(le.Uint32(r[72:]))
			step := uint64(4)
			if le.Uint32(r[52:])&0x2000 != 0 {
				step = 8
			}
			if text < 76 || text%2 != 0 || text+chars*2 > uint64(n) ||
				dx != 0 && (dx%4 != 0 || dx < text+chars*2 || dx+step*chars > uint64(n)) {
				return false
			}
		case 70: // EMR_GDICOMMENT, only our EMF+ vector stream
			if n < 28 || le.Uint32(r[8:]) != n-12 || string(r[12:16]) != "EMF+" {
				return false
			}
			for p := r[16:]; len(p) != 0; {
				if len(p) < 12 || plus == 2 {
					return false
				}
				k, length := le.Uint16(p), le.Uint32(p[4:])
				if length < 12 || length%4 != 0 || length > uint32(len(p)) || le.Uint32(p[8:]) > length-12 ||
					k < 0x4001 || k > 0x403a || plus == 0 && k != 0x4001 {
					return false
				}
				switch k {
				case 0x4001:
					if plus != 0 || length != 28 || le.Uint16(p[2:])&1 == 0 {
						return false
					}
					plus = 1
				case 0x4002:
					if length != 12 {
						return false
					}
					plus = 2
				case 0x4004, 0x401a, 0x401b:
					return false
				case 0x4008:
					if kind := le.Uint16(p[2:]) >> 8 & 0x7f; kind == 5 || kind == 8 {
						return false
					}
				}
				p = p[length:]
			}
		default:
			return false
		}
	}
	return false // no EOF
}
