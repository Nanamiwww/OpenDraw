"""Local OpenDraw client (Python 3.10+, standard library, no network).

Use "with OpenDraw() as app:" to share a server and close it on exit.
Strings passed as structures or spectra are data, never filenames.
"""
from __future__ import annotations

from collections import deque
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
from threading import Condition, RLock, Thread, TIMEOUT_MAX
from time import monotonic
import weakref

_VERSION = "2.0.0"
_PROTOCOL = "2025-11-25"
_LIMIT = 2 * 1024 * 1024
_REQUIRED_TOOLS = {"opendraw_" + name for name in (
    "name_structure", "analyze_structure", "create_document", "structure_from_name",
    "name_batch", "structures_from_names", "analyze_batch", "spectra_batch", "reactions_batch",
)}


class OpenDrawError(RuntimeError):
    """An SDK, transport or server error. The stable category is in code."""

    def __init__(self, message, code="server_error"):
        super().__init__(message)
        self.code = code


class OpenDrawBatchError(OpenDrawError):
    """Completed rows and a one-based index are available after a batch error."""

    def __init__(self, message, code, completed, index):
        super().__init__(f"Record {index}: {message}", code)
        self.completed = completed.copy()
        self.index = index


class OpenDrawInputError(OpenDrawBatchError, ValueError):
    """Invalid local record. May also be handled as ValueError."""


class _Channel:
    """One writer, one reader, one outstanding request. Never queue EOF as data."""

    def __init__(self):
        self.condition = Condition()
        self.replies = deque()
        self.outgoing = None
        self.error = None
        self.diagnostic = None

    def fail(self, code, message):
        with self.condition:
            if self.error is None:
                self.error = (message, code)
            self.condition.notify_all()

    def read(self, pipe):
        try:
            while True:
                line = pipe.readline(_LIMIT + 2)
                if not line:
                    return self.fail("disconnected", "The server closed its output.")
                net = len(line) - (2 if line.endswith(b"\r\n") else int(line.endswith(b"\n")))
                if net > _LIMIT:
                    return self.fail("response_too_large", "Response exceeds the 2 MiB JSON limit.")
                if not line.endswith(b"\n"):
                    return self.fail("truncated", "Incomplete response before end of stream.")
                with self.condition:
                    if self.error:
                        return
                    if len(self.replies) >= 2:
                        return self.fail("queue_full", "Unexpected extra replies from the server.")
                    self.replies.append(line[:net])
                    self.condition.notify_all()
        except (OSError, ValueError):
            self.fail("read_failed", "Could not read from the server.")

    def write(self, pipe):
        try:
            while True:
                with self.condition:
                    self.condition.wait_for(lambda: self.outgoing is not None or self.error)
                    if self.error:
                        return
                    data = self.outgoing
                if pipe.write(data) != len(data):
                    raise OSError("Short pipe write")
                pipe.flush()
                with self.condition:
                    self.outgoing = None
                    self.condition.notify_all()
        except (OSError, ValueError):
            self.fail("write_failed", "Could not write to the server.")
        finally:
            # Own the pipe in this thread. Closing a BufferedWriter from
            # another thread during a blocked flush can block that thread too.
            _close_pipe(pipe)

    def diagnostics(self, pipe):
        # Drain stderr continuously. Only retain a known startup category,
        # never paths, environment values, stack traces or molecular data.
        tags = (b"ERR_MODULE_NOT_FOUND", b"MODULE_NOT_FOUND", b"SyntaxError",
                b"ERR_UNKNOWN_BUILTIN_MODULE", b"ERR_DLOPEN_FAILED")
        try:
            while chunk := pipe.read1(4096):
                if not self.diagnostic:
                    self.diagnostic = next((t.decode("ascii") for t in tags if t in chunk), None)
        except (OSError, ValueError):
            pass

    def send(self, payload, deadline):
        with self.condition:
            if self.error:
                raise OpenDrawError(*self.error)
            if self.outgoing is not None or monotonic() >= deadline:
                raise OpenDrawError("Timed out writing a request.", "write_timeout")
            self.outgoing = payload + b"\n"
            self.condition.notify_all()
            if not self.condition.wait_for(lambda: self.outgoing is None or self.error,
                                           max(0, deadline - monotonic())):
                raise OpenDrawError("Timed out writing a request.", "write_timeout")
            if self.outgoing is not None and self.error:
                raise OpenDrawError(*self.error)

    def receive(self, deadline):
        with self.condition:
            if not self.condition.wait_for(lambda: self.replies or self.error,
                                           max(0, deadline - monotonic())):
                raise OpenDrawError("Timed out waiting for the server.", "read_timeout")
            if self.error and (not self.replies or self.error[1] != "disconnected"):
                raise OpenDrawError(*self.error)
            return self.replies.popleft()


def _close_pipe(pipe):
    try:
        pipe.close()
    except (OSError, ValueError):
        pass


def _stop(child, channel, threads):
    """Independent of the client object, so finalization cannot keep it alive."""
    channel.fail("closed", "Session closed.")
    if not threads or threads[0].ident is None:
        _close_pipe(child.stdin)
    try:
        child.wait(timeout=0.25 if channel.outgoing is not None else 2)
    except subprocess.TimeoutExpired:
        # A stalled pipe can prevent ordinary EOF shutdown. This is the
        # process handle returned by this instance's Popen, never a PID scan.
        child.kill()
        child.wait(timeout=2)
    for thread in threads:
        if thread.ident is not None:
            thread.join(1)
    for thread_index, pipe in enumerate((child.stdin, child.stdout, child.stderr)):
        if thread_index >= len(threads) or not threads[thread_index].is_alive():
            _close_pipe(pipe)


def _encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()


def _finite_float(text):
    # json.loads accepts NaN / Infinity and silently overflows 1e999.
    # Never pass those through as scientific measurements.
    number = float(text)
    if not math.isfinite(number):
        raise ValueError("Expected a finite JSON number.")
    return number


def _unique_fields(pairs):
    fields = dict(pairs)
    if len(fields) != len(pairs):
        raise ValueError("Duplicate JSON field.")
    return fields


def _message(method, params, seq=None):
    msg = {"jsonrpc": "2.0", "method": method, "params": params}
    if seq is not None:
        msg["id"] = seq
    return _encode(msg)


def _units(s):
    return len(s.encode("utf-16-le")) // 2


# The name tool rejects an all-whitespace record before running its batch.
# Use ECMAScript WhiteSpace + LineTerminator, including U+FEFF. Never strip
# meaningful indentation, blank title lines, or other bytes from MOL/SDF.
_JS_BLANK = re.compile(r"[\t-\r \u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]*")


def _number(n):
    try:
        return type(n) in (int, float) and math.isfinite(n)
    except OverflowError:
        return False


def _prepare(tool, value):
    """Validate schema and count UTF-16 units or individual spectrum numbers."""
    if tool == "opendraw_structures_from_names":
        if not isinstance(value, str) or not 1 <= _units(value) <= 512:
            raise ValueError("Expected a name of 1–512 UTF-16 code units.")
        return value, 0
    if tool == "opendraw_spectra_batch":
        if not isinstance(value, dict) or value.keys() - {"emission", "absorption", "baseline", "unit"}:
            raise ValueError("Expected an inline spectrum with supported fields.")
        item = {k: v for k, v in value.items() if v is not None}
        if (item.get("unit", "energy") not in ("energy", "photon")
                or not _number(item.get("baseline", 0)) or "emission" not in item):
            raise ValueError("Invalid spectrum unit, baseline or missing emission.")
        count = 0
        for key in ("emission", "absorption"):
            if key not in item:
                continue
            curve = item[key]
            if (not isinstance(curve, (list, tuple)) or not 4 <= len(curve) <= 40000
                    or len(curve) % 2 or not all(map(_number, curve))):
                raise ValueError(f"{key} must contain 2–20,000 finite wavelength/signal pairs.")
            # Input iterators may reuse and mutate a list for the next record.
            item[key] = list(curve)
            count += len(curve)
        return item, count
    reaction = tool == "opendraw_reactions_batch"
    key = "reaction" if reaction else "structure"
    formats = ("rsmi", "rxn") if reaction else ("smiles", "mol", "sdf")
    if isinstance(value, str):
        item = {"format": formats[0], key: value}
    elif isinstance(value, dict):
        item = value.copy()
    else:
        raise ValueError(f"Expected an inline {key}.")
    if not reaction and item.get("mode") is None:
        item.pop("mode", None)
    if (item.keys() - ({"format", key} if reaction else {"format", key, "mode"})
            or item.get("mode", "systematic") not in ("systematic", "biochemical")
            or item.get("format") not in formats or not isinstance(item.get(key), str)):
        raise ValueError(f"Invalid {key} fields or format.")
    text = item[key]
    units = _units(text)
    if not 1 <= units <= 131072:
        raise ValueError(f"Expected 1–131072 UTF-16 code units for {key}.")
    if tool == "opendraw_name_batch" and (
            _JS_BLANK.fullmatch(text) or re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", text)):
        raise ValueError("Missing structure or invalid control character.")
    return item, units


def _tool_error(result, data):
    parts = result.get("content")
    text = data.get("error")
    if not isinstance(text, str) or not text:
        text = next((part["text"] for part in parts if isinstance(part, dict)
                     and isinstance(part.get("text"), str) and part["text"]), None) if isinstance(parts, list) else None
    code = "result_too_large" if data.get("code") == "result_too_large" else "tool_error"
    return OpenDrawError(text or "The tool returned an unspecified error.", code)


class OpenDraw:
    """One local server per context manager. Calls on one instance run in sequence.

    Batch methods preserve one-based indices. Set batch_size (1–16) to
    bound rows per request. With on_invalid="row", a locally invalid item
    produces an error row. Otherwise OpenDrawInputError identifies that item.
    OpenDrawBatchError.completed holds results received before a failed batch.
    """

    def __init__(self, *, node=None, timeout=22.0):
        if not _number(timeout) or not 0 < timeout <= TIMEOUT_MAX:
            raise ValueError(f"timeout must be positive and at most {TIMEOUT_MAX:g} seconds")
        root = Path(__file__).resolve().parents[1]
        server = root / "mcp" / "server.mjs"
        bundled = root / "runtime" / "node.exe"
        exe = (Path(node).resolve() if node is not None else
               bundled if bundled.is_file() else
               shutil.which("node") if (root / "package.json").is_file() else None)
        if not exe or not server.is_file() or not Path(exe).is_file():
            raise OpenDrawError("Install the complete MCP edition or provide the path to Node.js.", "runtime")
        # This child is fully offline. It does not need the parent's Node
        # hooks, TLS configuration, debugging or coverage settings.
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith("NODE_")
               and k.upper() not in {"OPENSSL_CONF", "OPENSSL_MODULES", "SSLKEYLOGFILE"}}
        self._timeout = timeout
        self._lock = RLock()
        self._closing = RLock()
        self._seq = 0
        self._channel = _Channel()
        threads = []
        self._finalizer = None
        try:
            self._child = subprocess.Popen(
                [str(Path(exe).resolve()), str(server)], cwd=root, env=env,
                stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0), shell=False,
            )
        except OSError as e:
            raise OpenDrawError("Could not start the Node.js runtime.", "startup") from e
        try:
            self._finalizer = weakref.finalize(self, _stop, self._child, self._channel, threads)
            for target, pipe in ((self._channel.write, self._child.stdin),
                                 (self._channel.read, self._child.stdout),
                                 (self._channel.diagnostics, self._child.stderr)):
                thread = Thread(target=target, args=(pipe,), name=f"OpenDraw-{target.__name__}", daemon=True)
                threads.append(thread)
                thread.start()
            self._writer, self._reader, self._diagnostics = threads
            init = self._request("initialize", protocolVersion=_PROTOCOL, capabilities={},
                                 clientInfo={"name": "OpenDraw Python", "version": _VERSION})
            info = init.get("serverInfo")
            capabilities = init.get("capabilities")
            if (init.get("protocolVersion") != _PROTOCOL or not isinstance(info, dict)
                    or info.get("name") != "opendraw" or not isinstance(info.get("version"), str)
                    or not re.fullmatch(r"2\.0\.(?:0|[1-9][0-9]*)", info["version"])
                    or not isinstance(capabilities, dict) or not isinstance(capabilities.get("tools"), dict)):
                raise OpenDrawError("Expected OpenDraw 2.0.x with MCP 2025-11-25 tools.", "version_mismatch")
            self.server_info = info
            self._request("notifications/initialized", notify=True)
            catalog = self._request("tools/list").get("tools")
            if not isinstance(catalog, list) or any(not isinstance(t, dict) or
                                                     not isinstance(t.get("name"), str) for t in catalog):
                raise OpenDrawError("Invalid MCP tool catalog.", "invalid_reply")
            self.tools = tuple(t["name"] for t in catalog)
            if not _REQUIRED_TOOLS.issubset(self.tools) or len(set(self.tools)) != len(self.tools):
                raise OpenDrawError("Missing or duplicate OpenDraw tools.", "version_mismatch")
        except BaseException as e:
            if self._finalizer is None:
                _stop(self._child, self._channel, threads)
            else:
                self.close()
            if isinstance(e, OpenDrawError) and self._channel.diagnostic:
                raise OpenDrawError(f"{e} Node.js: {self._channel.diagnostic}.", e.code) from e
            raise

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        """Idempotent. May interrupt a request blocked in another thread."""
        # Do not wait to acquire the single-flight lock before waking its owner.
        with self._closing:
            self._child = None
            self._finalizer()

    def _request(self, method, notify=False, **params):
        with self._lock:
            if self._child is None:
                raise OpenDrawError("Session closed.", "closed")
            self._seq += 1
            payload = _message(method, params, None if notify else self._seq)
            if len(payload) > _LIMIT:
                raise ValueError("Each call must fit into a 2 MiB JSON frame.")
            deadline = monotonic() + self._timeout
            sent = False
            try:
                self._channel.send(payload, deadline)
                sent = True
                if notify:
                    return
                line = self._channel.receive(deadline)
                try:
                    reply = json.loads(line.decode("utf-8"), parse_float=_finite_float,
                                       parse_constant=_finite_float, object_pairs_hook=_unique_fields)
                except (ValueError, RecursionError) as e:
                    raise OpenDrawError("Malformed JSON reply.", "bad_json") from e
                if not isinstance(reply, dict) or reply.get("jsonrpc") != "2.0":
                    raise OpenDrawError("Invalid JSON-RPC response.", "invalid_reply")
                if type(reply.get("id")) is not int or reply["id"] != self._seq:
                    raise OpenDrawError("Response ID did not match the request.", "bad_id")
                if ("result" in reply) == ("error" in reply) or not isinstance(
                        reply.get("result", reply.get("error")), dict):
                    raise OpenDrawError("Missing or conflicting response fields.", "invalid_reply")
            except (KeyboardInterrupt, SystemExit, OpenDrawError) as e:
                # Legacy MCP permits cancellation of an outstanding tool call.
                # Never insert a notification into a partially written frame.
                if sent and method == "tools/call" and getattr(e, "code", "read_timeout") == "read_timeout":
                    try:
                        self._channel.send(_message("notifications/cancelled", {"requestId": self._seq}),
                                           monotonic() + 0.1)
                    except OpenDrawError:
                        pass
                self.close()
                raise
            if "error" in reply:
                message = reply["error"].get("message")
                raise OpenDrawError(message if isinstance(message, str) and message else "Unspecified RPC error.")
            return reply["result"]

    def call(self, tool: str, **arguments) -> dict:
        """Call one advertised tool with unmodified, inline arguments."""
        if tool not in self.tools:
            raise ValueError("Unknown OpenDraw tool.")
        result = self._request("tools/call", name=tool, arguments=arguments)
        data = result.get("structuredContent")
        if result.get("isError"):
            raise _tool_error(result, data if isinstance(data, dict) else {})
        if not isinstance(data, dict) or not data:
            raise OpenDrawError("Missing tool result.", "invalid_reply")
        return data

    def name(self, structure, *, format="smiles", mode="systematic"):
        return self.call("opendraw_name_structure", format=format, structure=structure, mode=mode)

    def analyze(self, structure, *, format="smiles"):
        return self.call("opendraw_analyze_structure", format=format, structure=structure)

    def create_document(self, structure, *, format="smiles"):
        """Inspect document fields. Use document_text to retain file version protection."""
        return self.call("opendraw_create_document", format=format, structure=structure)

    def document_text(self, structure, *, format="smiles"):
        """Return desktop-validated UTF-8 file text. The caller chooses where to save it."""
        data = self.call("opendraw_create_document", format=format, structure=structure, output="chemdoc")
        if not isinstance(data.get("chemdoc"), str) or not data["chemdoc"]:
            raise OpenDrawError("Server did not return native document text.", "invalid_reply")
        return data["chemdoc"]

    def structure_from_name(self, name, *, output=None):
        """Resolve one name. Pass output="chemdoc" for native text in result["chemdoc"]."""
        return self.call("opendraw_structure_from_name", name=name, **({"output": output} if output is not None else {}))

    def _batch(self, tool, items, size, on_invalid="raise", **args):
        if isinstance(items, (str, bytes, dict)) or type(size) is not int or not 1 <= size <= 16:
            raise ValueError("Provide a sequence of records and a batch size of 1–16.")
        if on_invalid not in ("raise", "row"):
            raise ValueError("on_invalid must be 'raise' or 'row'.")
        field = "names" if tool == "opendraw_structures_from_names" else "records"
        limit = 80000 if tool == "opendraw_spectra_batch" else 131072
        rows, batch = [], []
        units = encoded = 0

        def flush():
            nonlocal units, encoded
            if not batch:
                return
            start = len(rows) + 1
            try:
                result = self.call(tool, **{field: batch}, **args)
            except (OpenDrawError, TypeError, ValueError) as e:
                raise OpenDrawBatchError(str(e), getattr(e, "code", "arguments"), rows, start) from e
            returned = result.get("rows")
            if (not isinstance(returned, list) or len(returned) != len(batch)
                    or any(not isinstance(r, dict) or type(r.get("index")) is not int or r["index"] != i
                           for i, r in enumerate(returned, 1))):
                raise OpenDrawBatchError("Missing or reordered records.", "invalid_reply", rows, start)
            for row in returned:
                rows.append({**row, "index": len(rows) + 1})
            batch.clear()
            units = encoded = 0

        def overhead():
            # [] is already in the envelope. Add just the encoded items and
            # commas. Recalculate the next JSON-RPC ID after each flush.
            params = {"name": tool, "arguments": {field: [], **args}}
            return len(_message("tools/call", params, self._seq + 1))

        with self._lock:
            for index, value in enumerate(items, 1):
                try:
                    item, n = _prepare(tool, value)
                    length = len(_encode(item))
                    if batch and (len(batch) == size or units + n > limit
                                  or overhead() + encoded + length + 1 > _LIMIT):
                        flush()
                    if overhead() + length > _LIMIT:
                        raise ValueError("A single record exceeds the 2 MiB JSON limit.")
                except (ValueError, TypeError) as e:
                    flush()
                    if on_invalid == "raise":
                        raise OpenDrawInputError(str(e), "invalid_record", rows, index) from e
                    rows.append({"index": index, "ok": False, "code": "invalid_record", "error": str(e)})
                    continue
                encoded += length + int(bool(batch))
                units += n
                batch.append(item)
            flush()
        return rows

    def name_batch(self, records, *, batch_size=16, on_invalid="raise"):
        """Name SMILES strings or records with their own format and optional mode."""
        return self._batch("opendraw_name_batch", records, batch_size, on_invalid)

    def structures_from_names(self, names, *, batch_size=8, output=None, on_invalid="raise"):
        """Resolve names of at most 512 UTF-16 code units each, optionally to chemdoc."""
        return self._batch("opendraw_structures_from_names", names, batch_size, on_invalid,
                           **({"output": output} if output is not None else {}))

    def analyze_batch(self, records, *, tasks=None, solvent=None, resolving_power=None, isotope_ion=None,
                      batch_size=8, on_invalid="raise"):
        """Check ok, partial and errors before using results. isotope_ion="[M-H]-"
        requests a deprotonated isotope spectrum for neutral molecules with H or ¹H.
        """
        options = {"tasks": tasks, "solvent": solvent, "resolvingPower": resolving_power, "isotopeIon": isotope_ion}
        return self._batch("opendraw_analyze_batch", records, batch_size, on_invalid,
                           **{k: v for k, v in options.items() if v is not None})

    def spectra_batch(self, records, *, batch_size=16, on_invalid="raise"):
        """Use 2–20000 wavelength (nm), signal pairs per curve. Absorption is optional."""
        return self._batch("opendraw_spectra_batch", records, batch_size, on_invalid)

    def reactions_batch(self, records, *, batch_size=4, on_invalid="raise"):
        """Analyze reaction SMILES or RXN records. Check mappingStatus for each step."""
        return self._batch("opendraw_reactions_batch", records, batch_size, on_invalid)
