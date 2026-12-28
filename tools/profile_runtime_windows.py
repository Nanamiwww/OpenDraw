"""Local Windows x64 primitives for profile-3d-runtime.py, not application code."""
from contextlib import ExitStack
import ctypes as ct
from ctypes import wintypes as wt
import hashlib
import msvcrt
import os
from pathlib import Path
import subprocess
import tempfile
import time

if os.name != "nt" or ct.sizeof(ct.c_void_p) != 8:
    raise RuntimeError("This profiler needs 64-bit Windows Python")
K = ct.WinDLL("kernel32.dll", winmode=0x800, use_last_error=True)
PTR, SIZE, HANDLE, DWORD, BOOL = ct.c_void_p, ct.c_size_t, wt.HANDLE, wt.DWORD, wt.BOOL
MiB = 1 << 20


def proc(name, result, *args):
    api = getattr(K, name)
    api.argtypes, api.restype = args, result
    return api


def checked(ok):
    if not ok:
        raise ct.WinError(ct.get_last_error())


class FileInfo(ct.Structure):
    _fields_ = [("attributes", DWORD), ("times", wt.FILETIME * 3), ("volume", DWORD),
                ("high", DWORD), ("low", DWORD), ("links", DWORD), ("id", DWORD * 2)]


open_file = proc("CreateFileW", HANDLE, wt.LPCWSTR, DWORD, DWORD, PTR, DWORD, DWORD, HANDLE)
get_info = proc("GetFileInformationByHandle", BOOL, HANDLE, ct.POINTER(FileInfo))
read_file = proc("ReadFile", BOOL, HANDLE, PTR, DWORD, ct.POINTER(DWORD), PTR)
drive_type = proc("GetDriveTypeW", DWORD, wt.LPCWSTR)
close = proc("CloseHandle", BOOL, HANDLE)


class Pins(ExitStack):
    """Pin ancestors and runtime directories, then read and hold every file."""

    def __init__(self):
        super().__init__()
        self.chunk = ct.create_string_buffer(MiB)
        self.directories = set()

    def pin(self, path, directory):
        flags = 0x00200000 | (0x02000000 if directory else 0x08000000)
        handle = open_file(str(path), 0x80 if directory else 0x80000000,
                           3 if directory else 1, None, 3, flags, None)
        checked(handle not in (None, ct.c_void_p(-1).value))
        self.callback(close, handle)
        info = FileInfo()
        checked(get_info(handle, ct.byref(info)))
        if (bool(info.attributes & 0x10) != directory or info.attributes & 0x440
                or not directory and info.links != 1):
            raise ValueError("non-regular, linked or redirected runtime entry")
        return handle, (info.high << 32) | info.low

    def directory(self, path):
        if not path.is_absolute() or len(path.drive) != 2 or drive_type(path.anchor) != 3:
            raise ValueError("a fixed local volume is required")
        for item in (*reversed(path.parents), path):
            if item == Path(path.anchor) or item in self.directories:
                continue
            if len(self.directories) >= 1024:
                raise ValueError("too many nested directories")
            self.pin(item, True)
            self.directories.add(item)

    def file(self, path, remaining):
        handle, size = self.pin(path, False)
        if size > remaining:
            raise ValueError("runtime exceeds the size budget")
        h, got, total = hashlib.sha256(), DWORD(), 0
        while True:
            checked(read_file(handle, self.chunk, len(self.chunk), ct.byref(got), None))
            if got.value == 0:
                break
            total += got.value
            if total > size:
                raise ValueError("runtime file grew during indexing")
            h.update(memoryview(self.chunk)[:got.value])
        if total != size:
            raise ValueError("short runtime read")
        return size, h.hexdigest()

    def scan(self, folder):
        self.directory(folder)
        todo, names = [folder], []
        while todo:
            current = todo.pop()
            with os.scandir(current) as entries:
                for entry in entries:
                    p = current / entry.name
                    if entry.is_dir(follow_symlinks=False):
                        self.directory(p)
                        todo.append(p)
                    else:
                        name = p.relative_to(folder).as_posix()
                        if len(names) >= 2052 or any(ch in name for ch in "\r\n:"):
                            raise ValueError("unexpected runtime inventory")
                        names.append(name)
        remaining = 160 * MiB
        result = {}
        for name in sorted(names):
            size, digest = self.file(folder / name, remaining)
            result[name] = size, digest
            remaining -= size
        return result


class Limits(ct.Structure):
    # JOBOBJECT_EXTENDED_LIMIT_INFORMATION, Windows SDK winnt.h (x64).
    _fields_ = [("times", ct.c_int64 * 2), ("flags", DWORD), ("working", SIZE * 2),
                ("processes", DWORD), ("affinity", SIZE), ("classes", DWORD * 2),
                ("io", ct.c_uint64 * 6), ("process_limit", SIZE), ("job_limit", SIZE),
                ("peak_process", SIZE), ("peak_job", SIZE)]


class Startup(ct.Structure):
    # STARTUPINFOEXW. All string and position fields remain zero.
    _fields_ = [("cb", DWORD), ("names", PTR * 3), ("position", DWORD * 7),
                ("flags", DWORD), ("show", wt.WORD), ("reserved", wt.WORD),
                ("data", PTR), ("streams", HANDLE * 3), ("attrs", PTR)]


class Process(ct.Structure):
    _fields_ = [("process", HANDLE), ("thread", HANDLE), ("pid", DWORD), ("tid", DWORD)]


if (ct.sizeof(Startup), ct.sizeof(Limits), ct.sizeof(Process)) != (112, 144, 24):
    raise RuntimeError("unsupported Windows ABI")

new_job = proc("CreateJobObjectW", HANDLE, PTR, wt.LPCWSTR)
set_job = proc("SetInformationJobObject", BOOL, HANDLE, DWORD, PTR, DWORD)
job_info = proc("QueryInformationJobObject", BOOL, HANDLE, DWORD, PTR, DWORD, PTR)
init_attrs = proc("InitializeProcThreadAttributeList", BOOL, PTR, DWORD, DWORD, ct.POINTER(SIZE))
add_attr = proc("UpdateProcThreadAttribute", BOOL, PTR, DWORD, SIZE, PTR, SIZE, PTR, PTR)
free_attrs = proc("DeleteProcThreadAttributeList", None, PTR)
create = proc("CreateProcessW", BOOL, wt.LPCWSTR, wt.LPWSTR, PTR, PTR, BOOL, DWORD, PTR,
              wt.LPCWSTR, ct.POINTER(Startup), ct.POINTER(Process))
wait = proc("WaitForSingleObject", DWORD, HANDLE, DWORD)
exit_code = proc("GetExitCodeProcess", BOOL, HANDLE, ct.POINTER(DWORD))
terminate = proc("TerminateJobObject", BOOL, HANDLE, DWORD)


def run_engine(folder, script, payload, work, timeout=45):
    """Run the pinned worker only. The Job and three handles are bound at creation."""
    if len(payload) > 16384:
        raise ValueError("oversized test request")
    cmd = [str(folder / "python.exe"), "-I", "-B", "-S", "-X", "utf8", "-c", script]
    line = ct.create_unicode_buffer(subprocess.list2cmdline(cmd))
    root = os.environ["SystemRoot"]
    env = ct.create_unicode_buffer("\0".join(["OMP_NUM_THREADS=1", "OPENBLAS_NUM_THREADS=1",
        "PATH=" + str(Path(root) / "System32"), "SystemRoot=" + root]) + "\0")
    with ExitStack() as clean:
        files = [clean.enter_context(tempfile.TemporaryFile(dir=work)) for _ in range(3)]
        files[0].write(payload)
        files[0].seek(0)
        handles = (HANDLE * 3)(*(msvcrt.get_osfhandle(f.fileno()) for f in files))
        job = HANDLE(new_job(None, None))
        checked(job.value)
        clean.callback(close, job)
        limits = Limits()
        # KILL_ON_JOB_CLOSE, ACTIVE_PROCESS (one) and PROCESS_MEMORY (1 GiB).
        limits.flags, limits.processes, limits.process_limit = 0x2108, 1, 1024 * MiB
        checked(set_job(job, 9, ct.byref(limits), ct.sizeof(limits)))
        size = SIZE()
        init_attrs(None, 2, 0, ct.byref(size))
        if not 0 < size.value < MiB:
            raise RuntimeError("job attribute list unavailable")
        attrs = ct.create_string_buffer(size.value)
        checked(init_attrs(attrs, 2, 0, ct.byref(size)))
        clean.callback(free_attrs, attrs)
        checked(add_attr(attrs, 0, 0x2000D, ct.byref(job), ct.sizeof(job), None, None))
        checked(add_attr(attrs, 0, 0x20002, handles, ct.sizeof(handles), None, None))
        startup, process = Startup(), Process()
        startup.cb, startup.flags = ct.sizeof(startup), 0x100
        startup.streams, startup.attrs = handles, ct.addressof(attrs)
        start = time.perf_counter()
        try:
            for h in handles:
                os.set_handle_inheritable(h, True)
            checked(create(cmd[0], line, None, None, True, 0x08080400, env, str(folder),
                           ct.byref(startup), ct.byref(process)))
            clean.callback(close, process.process)
            close(process.thread)
        finally:
            for h in handles:
                os.set_handle_inheritable(h, False)
        try:
            while True:
                status = wait(process.process, 10)
                if status == 0:
                    break
                if status != 0x102:
                    raise RuntimeError("unexpected wait status")
                if time.perf_counter() - start > timeout:
                    raise TimeoutError("worker deadline exceeded")
                if any(os.fstat(f.fileno()).st_size > 2 * MiB for f in files[1:]):
                    raise ValueError("worker exceeded output budget")
        except BaseException:
            # Terminate only this owned, one-worker Job and reap it before
            # releasing the verified runtime files.
            checked(terminate(job, 1))
            if wait(process.process, 5000) != 0:
                raise RuntimeError("profile worker exit is unconfirmed")
            raise
        elapsed = (time.perf_counter() - start) * 1000
        code = DWORD()
        checked(exit_code(process.process, ct.byref(code)))
        checked(job_info(job, 9, ct.byref(limits), ct.sizeof(limits), None))
        for f in files[1:]:
            f.seek(0)
        stdout, stderr = [f.read(2 * MiB + 1) for f in files[1:]]
        if max(len(stdout), len(stderr)) > 2 * MiB:
            raise ValueError("worker exceeded output budget")
        return code.value, stdout, stderr, elapsed, limits.peak_process
