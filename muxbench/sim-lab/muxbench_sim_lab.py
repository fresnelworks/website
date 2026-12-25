#!/usr/bin/env python3
"""
MuxBench Simulator Lab — a stand-in for real hardware (Python 3.9+, standard library only).

MuxBench itself contains no simulator. This script creates real macOS kernel PTYs (symlinked
under /tmp/muxbench-sim/) and local TCP servers that behave like dev boards, so MuxBench connects
to them exactly as it would to a USB serial adapter or network device.

Profiles (PTY unless noted):
  foc-motor       ESP32-S3 FOC drive: 120 Hz packed C-struct telemetry (AA 55 + len + CRC-16/MODBUS),
                  token-acknowledged commands answered with 0xA5 ACK frames (ACK / refused + reason)
  imu-batched     Low-power sensor node: 10 Hz newline JSON frames, 12 sub-samples each (dt_ms 8.333)
  uav-vibration   Serial Studio /*...*/ CSV at 120 Hz with blade-pass harmonics and 28.5 Hz airframe resonance
  can-fd          SLCAN USB-CAN adapter: 0x141 ActuatorFeedback + 0x142 AttitudeIMU (DBC), CAN-FD 0x201, TX echo
  modbus-rtu      Modbus RTU servo drive (8-register motor map, FC 01/02/03/04/05/06/10, fragmented replies)
  modbus-tcp      Same Modbus slave over TCP 127.0.0.1:5020
  rtos-shell      Interactive Zephyr-style VT100 console (help/status/motor/gpio/top/reboot) + SEGGER RTT TCP :19021
  vofa-justfloat  VOFA+ JustFloat binary stream (also UDP :9000)
  vofa-firewater  VOFA+ FireWater text stream
  teleplot        Teleplot 6-DoF stream (also TCP :9001 with coalesced/split framing)
  ymodem-rx       XMODEM-CRC / XMODEM-1K / YMODEM bootloader receiver (verifies CRC, writes received file)

Usage:
  python3 scripts/muxbench_sim_lab.py foc-motor          # one profile
  python3 scripts/muxbench_sim_lab.py foc-motor can-fd   # several profiles
  python3 scripts/muxbench_sim_lab.py all                # everything (default)
  python3 scripts/muxbench_sim_lab.py --list             # profile / PTY / example workspace table
  python3 scripts/muxbench_sim_lab.py --self-test        # start profiles, verify their wire output, exit
  python3 scripts/muxbench_sim_lab.py foc-motor --drop-commands   # never ACK (test command timeouts)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import pty
import random
import select
import signal
import socket
import stat
import struct
import sys
import termios
import threading
import time
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

SIM_DIR = Path("/tmp/muxbench-sim")
REPO_ROOT = Path(__file__).resolve().parent.parent
STOP_EVENT = threading.Event()
DROP_COMMANDS = threading.Event()  # --drop-commands: behave like a broken TX line (no state change, no ACK)


class WireModel:
    """Optional real-wire effects applied to everything a simulated device writes to its PTY.

    usb_packets: deliver bytes the way a USB-serial adapter does - in bursts of at most one
                 full-speed bulk packet (62 payload bytes after an FTDI-style status header),
                 split at arbitrary points, with sub-millisecond gaps between bursts.
    noise_ppm:   flip one random bit in roughly this many bytes per million (line noise / EMI).
    """

    def __init__(self) -> None:
        self.usb_packets = False
        self.noise_ppm = 0
        self.rng = random.Random(0)
        self.lock = threading.Lock()
        self._fd_locks: Dict[int, threading.Lock] = {}

    def fd_lock(self, fd: int) -> threading.Lock:
        """One lock per PTY so a burst-split frame is never interleaved with another thread's frame."""
        with self.lock:
            lock = self._fd_locks.get(fd)
            if lock is None:
                lock = self._fd_locks[fd] = threading.Lock()
            return lock

    @property
    def active(self) -> bool:
        return self.usb_packets or self.noise_ppm > 0

    def corrupt(self, data: bytes) -> bytes:
        if self.noise_ppm <= 0 or not data:
            return data
        out = bytearray(data)
        with self.lock:
            for i in range(len(out)):
                if self.rng.random() * 1_000_000 < self.noise_ppm:
                    out[i] ^= 1 << self.rng.randrange(8)
        return bytes(out)

    def chunks(self, data: bytes):
        if not self.usb_packets:
            yield data
            return
        pos = 0
        while pos < len(data):
            with self.lock:
                size = self.rng.randint(1, 62)
                gap = self.rng.random() * 0.0008
            yield data[pos:pos + size]
            pos += size
            if pos < len(data):
                time.sleep(gap)


WIRE = WireModel()
CREATED_LINKS: set = set()
CREATED_LINKS_LOCK = threading.Lock()
SERVICE_ERRORS: Dict[str, str] = {}


# MARK: - Profile catalog (single source of truth for --list, startup table and README)

class ProfileInfo:
    def __init__(self, name: str, endpoint: str, baud: str, workspace: str, summary: str) -> None:
        self.name = name
        self.endpoint = endpoint
        self.baud = baud
        self.workspace = workspace
        self.summary = summary


PROFILES: List[ProfileInfo] = [
    ProfileInfo("foc-motor", "/tmp/muxbench-sim/foc-motor", "921600", "foc-motor-ack.board.json",
                "FOC drive, C-struct + CRC-16, 0xA5 command ACKs"),
    ProfileInfo("imu-batched", "/tmp/muxbench-sim/imu-batched", "115200", "imu-batched.board.json",
                "10 Hz JSON, 12 batched samples per frame"),
    ProfileInfo("uav-vibration", "/tmp/muxbench-sim/uav-vibration", "921600", "uav-vibration-csv.board.json",
                "/*CSV*/ 120 Hz vibration with resonance peaks"),
    ProfileInfo("can-fd", "/tmp/muxbench-sim/can-fd", "1000000", "can-dbc-actuator.board.json",
                "SLCAN 0x141/0x142 (DBC) + CAN-FD 0x201, TX echo"),
    ProfileInfo("modbus-rtu", "/tmp/muxbench-sim/modbus-rtu", "115200", "modbus-servo-rtu.board.json",
                "Modbus RTU servo, 8-register motor map"),
    ProfileInfo("modbus-tcp", "tcp://127.0.0.1:5020", "-", "-",
                "Same Modbus slave over TCP"),
    ProfileInfo("rtos-shell", "/tmp/muxbench-sim/rtos-shell", "115200", "rtos-shell.board.json",
                "Zephyr-style VT100 shell (+ SEGGER RTT tcp://127.0.0.1:19021)"),
    ProfileInfo("vofa-justfloat", "/tmp/muxbench-sim/vofa-justfloat", "921600", "-",
                "VOFA+ JustFloat, 4 ch @ 120 Hz (+ UDP :9000)"),
    ProfileInfo("vofa-firewater", "/tmp/muxbench-sim/vofa-firewater", "115200", "-",
                "VOFA+ FireWater text, 3 ch @ 60 Hz"),
    ProfileInfo("teleplot", "/tmp/muxbench-sim/teleplot", "115200", "-",
                "Teleplot 6-DoF @ 50 Hz (+ tcp://127.0.0.1:9001)"),
    ProfileInfo("ymodem-rx", "/tmp/muxbench-sim/ymodem-rx", "115200", "-",
                "X/YMODEM bootloader receiver (injects one NAK)"),
]
PROFILE_NAMES = [p.name for p in PROFILES]


def print_profile_table(selected: Optional[set] = None) -> None:
    rows = [p for p in PROFILES if selected is None or p.name in selected]
    rows = [p for p in rows if p.name not in SERVICE_ERRORS]
    headers = ("PROFILE", "CONNECT TO", "BAUD", "EXAMPLE WORKSPACE (Examples/)")
    table = [headers] + [(p.name, p.endpoint, p.baud, p.workspace) for p in rows]
    widths = [max(len(r[i]) for r in table) for i in range(len(headers))]
    line = "  ".join("-" * w for w in widths)
    print(line)
    for idx, r in enumerate(table):
        print("  ".join(r[i].ljust(widths[i]) for i in range(len(headers))).rstrip())
        if idx == 0:
            print(line)
    print(line)
    print("Connect in MuxBench:")
    print("  1. MuxBench auto-discovers active /tmp/muxbench-sim/* ports in the Serial Ports sidebar")
    print("     (or click \"+\" -> Custom PTY / Device Path and paste the path above; baud is cosmetic on a PTY).")
    examples_dir = REPO_ROOT / "Examples"
    if examples_dir.is_dir():
        print("  2. Load the matching .board.json from Quick Templates in MuxBench or File -> Load .board.json Workspace (Cmd+O).")
        print(f"  Local example workspaces: {examples_dir}")
    else:
        print("  2. Load the matching bundled .board.json from Quick Templates in MuxBench (or download from https://fresnelworks.com/muxbench/#examples).")


# MARK: - Shared helpers

def crc16_modbus(data: bytes) -> int:
    crc = 0xFFFF
    for b in data:
        crc ^= b
        for _ in range(8):
            if crc & 1:
                crc = (crc >> 1) ^ 0xA001
            else:
                crc >>= 1
    return crc


def crc16_xmodem(data: bytes) -> int:
    crc = 0x0000
    for b in data:
        crc ^= b << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return crc


def clamp_u16(v: float) -> int:
    return max(0, min(0xFFFF, int(v)))


def clamp_i16(v: float) -> int:
    return max(-0x8000, min(0x7FFF, int(v)))


def round_half_away(v: float) -> int:
    """Swift `.rounded()` semantics (schoolbook rounding), unlike Python's banker's `round()`."""
    return int(math.copysign(math.floor(abs(v) + 0.5), v))


def ensure_sim_dir() -> None:
    if SIM_DIR.is_symlink():
        raise RuntimeError(f"Refusing to use symlinked simulator directory: {SIM_DIR}")
    if SIM_DIR.exists():
        st = os.lstat(SIM_DIR)
        if not stat.S_ISDIR(st.st_mode):
            raise RuntimeError(f"Simulator path is not a directory: {SIM_DIR}")
        if st.st_uid != os.getuid():
            raise RuntimeError(f"Simulator directory {SIM_DIR} is not owned by uid {os.getuid()}")
        os.chmod(SIM_DIR, 0o700)
    else:
        SIM_DIR.mkdir(mode=0o700, parents=True, exist_ok=True)
        os.chmod(SIM_DIR, 0o700)


def create_raw_pty(link_name: str) -> Tuple[int, int, Path]:
    ensure_sim_dir()
    master_fd, slave_fd = pty.openpty()
    slave_path = os.ttyname(slave_fd)

    # Put slave PTY into raw mode (no echo, no canonical line buffering, no CRLF mangling)
    attrs = termios.tcgetattr(slave_fd)
    attrs[0] &= ~(termios.IGNBRK | termios.BRKINT | termios.PARMRK | termios.ISTRIP | termios.INLCR | termios.IGNCR | termios.ICRNL | termios.IXON)
    attrs[1] &= ~termios.OPOST
    attrs[2] &= ~(termios.CSIZE | termios.PARENB)
    attrs[2] |= termios.CS8
    attrs[3] &= ~(termios.ECHO | termios.ECHONL | termios.ICANON | termios.ISIG | termios.IEXTEN)
    termios.tcsetattr(slave_fd, termios.TCSANOW, attrs)

    os.set_blocking(master_fd, False)
    link_path = SIM_DIR / link_name
    if link_path.exists() or link_path.is_symlink():
        link_path.unlink()
    link_path.symlink_to(slave_path)
    with CREATED_LINKS_LOCK:
        CREATED_LINKS.add(link_path)
    return master_fd, slave_fd, link_path


def close_pty(master_fd: int, slave_fd: int, link_path: Path) -> None:
    for fd in (master_fd, slave_fd):
        try:
            os.close(fd)
        except OSError:
            pass
    try:
        if link_path.is_symlink():
            link_path.unlink()
    except OSError:
        pass
    with CREATED_LINKS_LOCK:
        CREATED_LINKS.discard(link_path)


def safe_write_fd(fd: int, data: bytes) -> None:
    if WIRE.active:
        with WIRE.fd_lock(fd):
            for piece in WIRE.chunks(WIRE.corrupt(data)):
                _safe_write_fd_raw(fd, piece)
        return
    _safe_write_fd_raw(fd, data)


def _safe_write_fd_raw(fd: int, data: bytes) -> None:
    view = memoryview(data)
    written = 0
    deadline = time.monotonic() + 0.1
    while written < len(data) and not STOP_EVENT.is_set():
        try:
            n = os.write(fd, view[written:])
            if n > 0:
                written += n
        except BlockingIOError:
            if time.monotonic() > deadline:
                return
            time.sleep(0.002)
        except OSError:
            return


def stream_write(master_fd: int, slave_fd: int, data: bytes) -> None:
    """Write device output like a real UART: if no host is reading and the PTY buffer is full,
    stale bytes are discarded instead of stalling the device loop."""
    if WIRE.active:
        with WIRE.fd_lock(master_fd):
            for piece in WIRE.chunks(WIRE.corrupt(data)):
                _stream_write_raw(master_fd, slave_fd, piece)
        return
    _stream_write_raw(master_fd, slave_fd, data)


def _stream_write_raw(master_fd: int, slave_fd: int, data: bytes) -> None:
    view = memoryview(data)
    written = 0
    flushed = False
    while written < len(data) and not STOP_EVENT.is_set():
        try:
            n = os.write(master_fd, view[written:])
            if n > 0:
                written += n
        except BlockingIOError:
            if flushed:
                return
            try:
                termios.tcflush(slave_fd, termios.TCIFLUSH)
            except termios.error:
                return
            flushed = True
        except OSError:
            return


class Ticker:
    """Fixed-rate scheduler that catches up a bounded number of ticks when the host oversleeps."""

    def __init__(self, hz: float) -> None:
        self.dt = 1.0 / hz
        self.next_tick = time.monotonic()

    def due_steps(self, max_steps: int = 6) -> int:
        now = time.monotonic()
        if now - self.next_tick > self.dt * 8.0:
            self.next_tick = now
        steps = 0
        while self.next_tick <= now and steps < max_steps:
            self.next_tick += self.dt
            steps += 1
        return steps

    def wait_time(self) -> float:
        return max(0.0, self.next_tick - time.monotonic())


# MARK: - FOC motor-drive model (shared by foc-motor, imu-batched, uav-vibration, can-fd, rtos-shell)

def describe_reason_code(code: int) -> str:
    return "OK" if code == 0 else f"refused by device (0x{code:02X})"


def build_binary_ack_packet(token: int, status: int, reason: int) -> bytes:
    """`AA 55 05 A5 tokLo tokHi status reason crcLo crcHi` (CRC-16/MODBUS over the first 8 bytes)."""
    body = bytes([0xAA, 0x55, 0x05, 0xA5, token & 0xFF, (token >> 8) & 0xFF, status & 0xFF, reason & 0xFF])
    crc = crc16_modbus(body)
    return body + bytes([crc & 0xFF, (crc >> 8) & 0xFF])


class FOCPlant:
    """Closed-loop FOC drive model. Reason codes:
    0x01 overcurrent fault active, 0x02 above 3200 RPM safe limit, 0x04 Kp outside 0.20..2.20 range."""

    MAX_SAFE_RPM = 3200

    def __init__(self, sample_rate_hz: float = 120.0) -> None:
        self.sample_rate = max(20.0, sample_rate_hz)
        self.phase = 0.0
        self.closed_loop = True
        self.target_rpm = 1850.0
        self.kp_centi = 85
        self.torque_boost = 0.0
        self.fault_bits = 0
        self.tick = 0
        self.last_ack_token = 0
        self.last_ack_code = 0
        self.last_ack_message = "OK"
        self._boost_decay = 0.94 ** (120.0 / self.sample_rate)

    # -- dynamics --
    def step(self) -> None:
        self.tick += 1
        base_freq_hz = max(0.8, self.target_rpm / 900.0)
        self.phase += (2.0 * math.pi * base_freq_hz) / self.sample_rate
        if self.torque_boost > 1.0:
            self.torque_boost *= self._boost_decay
        else:
            self.torque_boost = 0.0

    def rpm(self) -> float:
        if self.fault_bits != 0 or not self.closed_loop:
            return 0.0
        kp_factor = self.kp_centi / 85.0
        p = self.phase
        return (self.target_rpm
                + (155.0 / max(0.45, kp_factor)) * math.sin(p)
                + 42.0 * math.sin(p * 3.0 + 0.3)
                + 18.0 * math.cos(p * 6.0)
                + self.torque_boost * 0.8)

    def iq(self) -> float:
        if self.fault_bits != 0:
            return 3250.0
        if not self.closed_loop:
            return 45.0
        p = self.phase
        return (340.0 + self.target_rpm * 0.24
                + 195.0 * math.sin(p + 0.55)
                + 58.0 * math.sin(p * 3.0)
                + 26.0 * math.sin(p * 9.0)
                + self.torque_boost * 1.9)

    def temp_deci_c(self) -> int:
        return clamp_i16(418.0 + 16.0 * math.sin(self.phase * 0.08) + (95.0 if self.fault_bits != 0 else 0.0))

    def vbus_deci_v(self) -> int:
        sag = -18.0 if self.fault_bits != 0 else -(self.torque_boost * 0.02)
        return clamp_u16(242.0 + 2.0 * math.cos(self.phase * 2.0) + sag)

    def attitude_deci_deg(self) -> Tuple[int, int, int]:
        t = self.tick / self.sample_rate
        scale = 1.0 if (self.closed_loop and self.fault_bits == 0) else 0.15
        roll = round_half_away(185.0 * scale * math.sin(t * 1.15))
        pitch = round_half_away(130.0 * scale * math.cos(t * 0.85))
        yaw_deg = math.fmod(t * 22.0 * scale, 360.0) - 180.0
        return clamp_i16(roll), clamp_i16(pitch), clamp_i16(round_half_away(yaw_deg * 10.0))

    def snapshot(self) -> Dict[str, int]:
        roll, pitch, yaw = self.attitude_deci_deg()
        return {
            "rpm": clamp_u16(max(0.0, self.rpm())),
            "temp_deci_c": self.temp_deci_c(),
            "iq_ma": clamp_i16(self.iq()),
            "vbus_deci_v": self.vbus_deci_v(),
            "roll_deci_deg": roll,
            "pitch_deci_deg": pitch,
            "yaw_deci_deg": yaw,
            "mode": 0x02 if self.closed_loop else 0x00,
            "fault": self.fault_bits & 0x0F,
        }

    # -- command handling --
    def _set_drive(self, enable: bool) -> Tuple[int, int]:
        if self.fault_bits != 0 and enable:
            return 1, 0x01
        self.closed_loop = enable
        if self.closed_loop and self.target_rpm < 100:
            self.target_rpm = 1850.0
        return 0, 0

    def _torque_step(self, step_raw: int) -> Tuple[int, int]:
        if self.fault_bits != 0:
            return 1, 0x01
        self.torque_boost = max(160.0, step_raw * 8.5)
        return 0, 0

    def _set_kp(self, kp_centi: int) -> Tuple[int, int]:
        if kp_centi < 20 or kp_centi > 220:
            return 4, 0x04
        self.kp_centi = kp_centi
        return 0, 0

    def _clear_faults(self) -> None:
        self.fault_bits = 0
        self.closed_loop = True
        self.torque_boost = 0.0

    def _inject_fault(self) -> None:
        self.fault_bits = 0x02
        self.closed_loop = False

    def handle_binary(self, frame: bytes) -> Optional[Tuple[int, int, int]]:
        """Binary command `AA 55 <len> <cmd> [args...] [tokLo tokHi]` (no CRC). Returns (token, status, reason)."""
        if len(frame) < 4:
            return None
        ln, cmd = frame[2], frame[3]
        token: Optional[int] = None
        status, reason = 0, 0

        def tok_at(i: int) -> Optional[int]:
            return frame[i] | (frame[i + 1] << 8) if len(frame) >= i + 2 else None

        if cmd == 0x00:  # clear faults
            if ln >= 3:
                token = tok_at(4)
            self._clear_faults()
        elif cmd == 0x01:  # drive enable
            enable = frame[4] != 0 if len(frame) >= 5 else True
            if ln >= 4:
                token = tok_at(5)
            status, reason = self._set_drive(enable)
        elif cmd == 0x02:  # torque step
            step_raw = frame[4] if len(frame) >= 5 else 0x32
            if ln >= 4:
                token = tok_at(5)
            status, reason = self._torque_step(step_raw)
        elif cmd == 0x03:  # target RPM
            if len(frame) >= 6:
                rpm = frame[4] | (frame[5] << 8)
                if ln >= 5:
                    token = tok_at(6)
                if self.fault_bits != 0:
                    status, reason = 1, 0x01
                elif rpm > self.MAX_SAFE_RPM:
                    status, reason = 2, 0x02
                else:
                    self.target_rpm = float(rpm)
                    if rpm > 0:
                        self.closed_loop = True
        elif cmd == 0x04:  # velocity Kp (centi)
            if len(frame) >= 5:
                if ln >= 4:
                    token = tok_at(5)
                status, reason = self._set_kp(frame[4])
        elif cmd == 0xFF:  # inject overcurrent fault
            if ln >= 4:
                token = tok_at(5)
            self._inject_fault()
        return self._record_ack(token, status, reason)

    def handle_text(self, line: str) -> Optional[Tuple[int, int, int]]:
        """Serial Studio-style text commands whose last field is the ACK token:
        `SP <rpm> <tok>`, `KP <0.20..2.20> <tok>`, `DRIVE <0|1> <tok>`, `STEP <n> <tok>`, `CLEAR <tok>`, `FAULT <tok>`."""
        parts = line.strip().split()
        if len(parts) < 2:
            return None
        try:
            token = int(parts[-1])
        except ValueError:
            return None
        if not 0 <= token <= 0xFFFF:
            return None
        verb = parts[0].upper()
        status, reason = 0, 0
        try:
            if verb == "SP":
                if len(parts) < 3:
                    return self._record_ack(token, 3, 0x03)
                sp = int(parts[1])
                if not 0 <= sp <= 0xFFFF:
                    status, reason = 3, 0x03
                elif self.fault_bits != 0:
                    status, reason = 1, 0x01
                elif sp > self.MAX_SAFE_RPM:
                    status, reason = 2, 0x02
                else:
                    self.target_rpm = float(sp)
                    if sp > 0:
                        self.closed_loop = True
            elif verb == "CLEAR":
                self._clear_faults()
            elif verb == "DRIVE":
                if len(parts) < 3:
                    return self._record_ack(token, 3, 0x03)
                status, reason = self._set_drive(int(float(parts[1])) != 0)
            elif verb == "STEP":
                if len(parts) < 3:
                    return self._record_ack(token, 3, 0x03)
                status, reason = self._torque_step(max(0, min(255, int(float(parts[1])))))
            elif verb == "KP":
                if len(parts) < 3:
                    return self._record_ack(token, 3, 0x03)
                status, reason = self._set_kp(round_half_away(float(parts[1]) * 100.0))
            elif verb == "FAULT":
                self._inject_fault()
            else:
                status, reason = 3, 0x03
        except ValueError:
            status, reason = 3, 0x03
        return self._record_ack(token, status, reason)

    def _record_ack(self, token: Optional[int], status: int, reason: int) -> Optional[Tuple[int, int, int]]:
        if token is None or token <= 0:
            return None
        self.last_ack_token = token
        self.last_ack_code = status
        self.last_ack_message = describe_reason_code(reason)
        return token, status, reason


class InboundCommandParser:
    """Splits host->device bytes into binary `AA 55 <len> ...` command frames and text lines."""

    STALE_SEC = 0.3

    def __init__(self) -> None:
        self.buf = bytearray()
        self.last_rx = 0.0

    def feed(self, data: bytes) -> List[Tuple[str, bytes]]:
        self.buf.extend(data)
        self.last_rx = time.monotonic()
        return self._drain()

    def _drain(self) -> List[Tuple[str, bytes]]:
        out: List[Tuple[str, bytes]] = []
        buf = self.buf
        while buf:
            if buf[0] == 0xAA:
                if len(buf) < 2:
                    break
                if buf[1] != 0x55:
                    del buf[:1]
                    continue
                if len(buf) < 3:
                    break
                ln = buf[2]
                if ln == 0 or ln > 64:
                    del buf[:2]
                    continue
                if len(buf) < 3 + ln:
                    break
                out.append(("bin", bytes(buf[:3 + ln])))
                del buf[:3 + ln]
                continue
            term_candidates = [i for i in (buf.find(b"\r"), buf.find(b"\n")) if i >= 0]
            term = min(term_candidates) if term_candidates else -1
            sync = buf.find(b"\xAA\x55")
            if term >= 0 and (sync < 0 or term < sync):
                line = bytes(buf[:term])
                del buf[:term + 1]
            elif sync > 0:
                line = bytes(buf[:sync])
                del buf[:sync]
            else:
                break
            if line.strip():
                out.append(("text", line))
        return out

    def flush_stale(self) -> List[Tuple[str, bytes]]:
        """Unterminated text is processed after a short idle gap; partial binary frames are dropped."""
        if not self.buf or time.monotonic() - self.last_rx < self.STALE_SEC:
            return []
        data = bytes(self.buf)
        self.buf.clear()
        if data.startswith(b"\xAA\x55"):
            return []
        return [("text", data)] if data.strip() else []


def apply_command(plant: FOCPlant, kind: str, payload: bytes) -> Optional[Tuple[int, int, int]]:
    if kind == "bin":
        return plant.handle_binary(payload)
    return plant.handle_text(payload.decode("utf-8", errors="ignore"))


def run_plant_stream(link_name: str, rate_hz: float, emit: Callable[[FOCPlant], Optional[bytes]], binary_acks: bool) -> None:
    """Generic device loop: advance the FOC model at `rate_hz`, emit telemetry, answer commands with ACKs."""
    master_fd, slave_fd, link_path = create_raw_pty(link_name)
    plant = FOCPlant(rate_hz)
    parser = InboundCommandParser()
    ticker = Ticker(rate_hz)

    def handle(cmds: List[Tuple[str, bytes]]) -> None:
        if DROP_COMMANDS.is_set():
            return
        for kind, payload in cmds:
            ack = apply_command(plant, kind, payload)
            if ack is None:
                continue
            token, status, reason = ack
            if binary_acks:
                wire = build_binary_ack_packet(token, status, reason)
            else:
                wire = f"ACK {token} {status} {describe_reason_code(reason)}\n".encode()
            stream_write(master_fd, slave_fd, wire)

    try:
        while not STOP_EVENT.is_set():
            r, _, _ = select.select([master_fd], [], [], min(0.05, ticker.wait_time()))
            if r:
                try:
                    data = os.read(master_fd, 4096)
                except OSError:
                    data = b""
                if data:
                    handle(parser.feed(data))
            handle(parser.flush_stale())
            for _ in range(ticker.due_steps()):
                plant.step()
                out = emit(plant)
                if out:
                    stream_write(master_fd, slave_fd, out)
    finally:
        close_pty(master_fd, slave_fd, link_path)


def build_foc_telemetry_packet(s: Dict[str, int]) -> bytes:
    """20-byte packed `TelemetryFrame` (see Examples/foc-motor-ack.board.json cStructSource)."""
    status = (s["mode"] & 0x0F) | ((s["fault"] & 0x0F) << 4)
    body = struct.pack(
        "<BBBHhhHhhhB", 0xAA, 0x55, 0x0F,
        s["rpm"], s["temp_deci_c"], s["iq_ma"], s["vbus_deci_v"],
        s["roll_deci_deg"], s["pitch_deci_deg"], s["yaw_deci_deg"], status,
    )
    crc = crc16_modbus(body)
    return body + bytes([crc & 0xFF, (crc >> 8) & 0xFF])


def run_foc_motor() -> None:
    run_plant_stream("foc-motor", 120.0, lambda p: build_foc_telemetry_packet(p.snapshot()), binary_acks=True)


def run_imu_batched() -> None:
    batch: List[str] = []

    def emit(p: FOCPlant) -> Optional[bytes]:
        s = p.snapshot()
        batch.append(
            f'{{"rpm":{float(s["rpm"]):.0f},"iq_ma":{float(s["iq_ma"]):.0f},'
            f'"roll_deci_deg":{s["roll_deci_deg"] * 0.1:.1f},"pitch_deci_deg":{s["pitch_deci_deg"] * 0.1:.1f}}}'
        )
        if len(batch) < 12:
            return None
        line = '{"dt_ms":8.333,"samples":[' + ",".join(batch) + "]}\n"
        batch.clear()
        return line.encode()

    run_plant_stream("imu-batched", 120.0, emit, binary_acks=False)


def run_uav_vibration() -> None:
    # Column order matches csvColumnsText in Examples/uav-vibration-csv.board.json:
    # acc_z_mg,imu_temp_c,gyro_noise_mdps,vbat_v,roll_deg,pitch_deg,yaw_deg  (+ token,code,message ACK fields)
    def emit(p: FOCPlant) -> bytes:
        s = p.snapshot()
        t = p.tick / p.sample_rate
        airframe_vib = 145.0 * math.sin(2.0 * math.pi * 28.5 * t) + 85.0 * math.sin(2.0 * math.pi * 11.5 * t)
        res_rpm = max(0.0, s["rpm"] + airframe_vib)
        return (
            f"/*{res_rpm:.1f},{s['temp_deci_c'] * 0.1:.1f},{s['iq_ma']},{s['vbus_deci_v'] * 0.1:.1f},"
            f"{s['roll_deci_deg'] * 0.1:.1f},{s['pitch_deci_deg'] * 0.1:.1f},{s['yaw_deci_deg'] * 0.1:.1f},"
            f"{p.last_ack_token},{p.last_ack_code},{p.last_ack_message}*/\n"
        ).encode()

    run_plant_stream("uav-vibration", 120.0, emit, binary_acks=False)


# MARK: - Modbus slave state (shared by Modbus TCP :5020 & Modbus RTU PTY)

class ModbusSlaveState:
    """Holding registers 0..7 follow the servo/motor map in Examples/modbus-servo-rtu.board.json:
    0 Target Speed (RPM, rw)   1 Measured Speed (RPM)   2 Q-Axis Current (mA, signed)
    3 DC Bus (0.1 V)           4 MOSFET Temp (0.1 C, signed)   5 Closed-Loop Enable (rw)
    6 Fault Register (rw)      7 Velocity Kp (x0.01, rw)
    Registers 8..9 / 10..11 carry a live Float32 in ABCD / CDAB word order."""

    MAX_SAFE_RPM = 3200

    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.coils = [True, False, True, False, False, True, False, False] + [False] * 24
        self.discrete_inputs = [True, True, False, True, False, False, True, False] + [False] * 24
        self.holding = [0] * 64
        self.holding[0] = 1850   # Target RPM
        self.holding[1] = 1842   # Measured RPM
        self.holding[2] = 784    # Q-Axis Current mA
        self.holding[3] = 242    # DC Bus 24.2 V
        self.holding[4] = 418    # Temp 41.8 C
        self.holding[5] = 1      # Closed-loop Enable
        self.holding[6] = 0      # Fault
        self.holding[7] = 85     # Kp 0.85
        f_bytes = struct.pack(">f", 25.5)
        w0, w1 = struct.unpack(">HH", f_bytes)
        self.holding[8], self.holding[9] = w0, w1
        self.holding[10], self.holding[11] = w1, w0
        self.input_regs = [500 + i * 10 for i in range(64)]
        self.t0 = time.monotonic()

    def _update_dynamic(self) -> None:
        t = time.monotonic() - self.t0
        sp = self.holding[0]
        fault = self.holding[6] != 0
        running = self.holding[5] != 0 and not fault
        kp_factor = max(0.45, self.holding[7] / 85.0)
        if running:
            measured = sp + (60.0 / kp_factor) * math.sin(2.0 * math.pi * 1.5 * t) + 12.0 * math.sin(2.0 * math.pi * 4.6 * t)
            iq = 340.0 + sp * 0.24 + 180.0 * math.sin(2.0 * math.pi * 2.2 * t)
        else:
            measured = 0.0
            iq = 3250.0 if fault else 45.0
        self.holding[1] = clamp_u16(max(0.0, measured))
        self.holding[2] = clamp_i16(iq) & 0xFFFF
        self.holding[3] = clamp_u16(242 + 4.0 * math.sin(2.0 * math.pi * 0.5 * t) - (18.0 if fault else 0.0))
        self.holding[4] = clamp_i16(418 + 15.0 * math.sin(2.0 * math.pi * 0.2 * t) + (95.0 if fault else 0.0)) & 0xFFFF
        fval = 24.0 + 1.5 * math.sin(t)
        w0, w1 = struct.unpack(">HH", struct.pack(">f", fval))
        self.holding[8], self.holding[9] = w0, w1
        self.holding[10], self.holding[11] = w1, w0

    def _write_register(self, addr: int, val: int) -> None:
        """Applies servo-drive side effects like the firmware would (clamps and interlocks)."""
        if addr == 0:
            val = min(val, self.MAX_SAFE_RPM)
            if val > 0:
                self.holding[5] = 1
                self.holding[6] = 0
        elif addr == 5:
            val = 1 if val else 0
            if val and self.holding[0] < 100:
                self.holding[0] = 1850
        elif addr == 6:
            val &= 0x0F
            if val:
                self.holding[5] = 0
        elif addr == 7:
            val = max(10, min(val, 220))
        self.holding[addr] = val

    def handle_pdu(self, pdu: bytes) -> bytes:
        if len(pdu) < 2:
            return b""
        unit_id, fn = pdu[0], pdu[1]
        with self.lock:
            self._update_dynamic()
            if fn in (0x01, 0x02) and len(pdu) >= 6:
                start, qty = struct.unpack(">HH", pdu[2:6])
                bank = self.coils if fn == 0x01 else self.discrete_inputs
                if start + qty > len(bank) or qty == 0:
                    return bytes([unit_id, fn | 0x80, 0x02])
                byte_count = (qty + 7) // 8
                out = bytearray([unit_id, fn, byte_count])
                for b_idx in range(byte_count):
                    val = 0
                    for bit in range(8):
                        idx = b_idx * 8 + bit
                        if idx < qty and bank[start + idx]:
                            val |= (1 << bit)
                    out.append(val)
                return bytes(out)

            if fn in (0x03, 0x04) and len(pdu) >= 6:
                start, qty = struct.unpack(">HH", pdu[2:6])
                bank = self.holding if fn == 0x03 else self.input_regs
                if start + qty > len(bank) or qty == 0 or qty > 125:
                    return bytes([unit_id, fn | 0x80, 0x02])
                out = bytearray([unit_id, fn, qty * 2])
                for i in range(qty):
                    out.extend(struct.pack(">H", bank[start + i] & 0xFFFF))
                return bytes(out)

            if fn == 0x05 and len(pdu) >= 6:
                addr, val = struct.unpack(">HH", pdu[2:6])
                if addr >= len(self.coils) or val not in (0x0000, 0xFF00):
                    return bytes([unit_id, fn | 0x80, 0x02 if addr >= len(self.coils) else 0x03])
                self.coils[addr] = (val == 0xFF00)
                return pdu[:6]

            if fn == 0x06 and len(pdu) >= 6:
                addr, val = struct.unpack(">HH", pdu[2:6])
                if addr >= len(self.holding):
                    return bytes([unit_id, fn | 0x80, 0x02])
                self._write_register(addr, val)
                return pdu[:6]

            if fn == 0x10 and len(pdu) >= 7:
                start, qty, byte_count = struct.unpack(">HHB", pdu[2:7])
                if start + qty > len(self.holding) or byte_count != qty * 2 or len(pdu) < 7 + byte_count:
                    return bytes([unit_id, fn | 0x80, 0x02])
                for i in range(qty):
                    self._write_register(start + i, struct.unpack(">H", pdu[7 + i * 2:9 + i * 2])[0])
                return pdu[:6]

            return bytes([unit_id, fn | 0x80, 0x01])


def run_modbus_tcp(state: ModbusSlaveState, port: int = 5020) -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", port))
    srv.listen(8)
    srv.settimeout(0.5)

    def handle_client(conn: socket.socket) -> None:
        conn.settimeout(0.5)
        buf = bytearray()
        try:
            while not STOP_EVENT.is_set():
                try:
                    chunk = conn.recv(4096)
                    if not chunk:
                        break
                    buf.extend(chunk)
                    while len(buf) >= 7:
                        tx_id, proto_id, mbap_len = struct.unpack(">HHH", buf[:6])
                        if proto_id != 0 or mbap_len < 2 or mbap_len > 260:
                            buf.pop(0)
                            continue
                        if len(buf) < 6 + mbap_len:
                            break
                        pdu = bytes(buf[6:6 + mbap_len])
                        del buf[:6 + mbap_len]
                        resp_pdu = state.handle_pdu(pdu)
                        if resp_pdu:
                            mbap = struct.pack(">HHH", tx_id, 0, len(resp_pdu))
                            conn.sendall(mbap + resp_pdu)
                except socket.timeout:
                    continue
        except OSError:
            pass
        finally:
            conn.close()

    try:
        while not STOP_EVENT.is_set():
            try:
                c, _ = srv.accept()
                threading.Thread(target=handle_client, args=(c,), daemon=True).start()
            except socket.timeout:
                continue
    finally:
        srv.close()


def run_modbus_rtu(state: ModbusSlaveState) -> None:
    master_fd, slave_fd, link_path = create_raw_pty("modbus-rtu")
    buf = bytearray()
    reply_count = 0
    try:
        while not STOP_EVENT.is_set():
            r, _, _ = select.select([master_fd], [], [], 0.1)
            if not r:
                continue
            try:
                chunk = os.read(master_fd, 4096)
                if not chunk:
                    continue
                buf.extend(chunk)
            except OSError:
                continue

            while len(buf) >= 8:
                fn = buf[1]
                req_len = 8
                if fn == 0x10:
                    qty = struct.unpack(">H", buf[4:6])[0]
                    byte_count = buf[6]
                    if qty == 0 or qty > 123 or byte_count != qty * 2:
                        buf.pop(0)
                        continue
                    req_len = 7 + byte_count + 2
                if len(buf) < req_len:
                    break
                frame = bytes(buf[:req_len])
                expected_crc = crc16_modbus(frame[:-2])
                actual_crc = frame[-2] | (frame[-1] << 8)
                if expected_crc != actual_crc:
                    buf.pop(0)
                    continue
                del buf[:req_len]
                resp_pdu = state.handle_pdu(frame[:-2])
                if resp_pdu:
                    rcrc = crc16_modbus(resp_pdu)
                    wire = resp_pdu + bytes([rcrc & 0xFF, (rcrc >> 8) & 0xFF])
                    reply_count += 1
                    # Fragment every 3rd reply into 2 chunks to stress-test ModbusResponseAccumulator
                    if reply_count % 3 == 0 and len(wire) > 4:
                        safe_write_fd(master_fd, wire[:3])
                        time.sleep(0.004)
                        safe_write_fd(master_fd, wire[3:])
                    else:
                        safe_write_fd(master_fd, wire)
    finally:
        close_pty(master_fd, slave_fd, link_path)


# MARK: - VOFA+ JustFloat & FireWater streamers

def run_vofa_justfloat(udp_port: int = 9000) -> None:
    master_fd, slave_fd, link_path = create_raw_pty("vofa-justfloat")
    udp_sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    t0 = time.monotonic()
    dt = 1.0 / 120.0
    next_tick = t0
    tail = b"\x00\x00\x80\x7f"
    try:
        while not STOP_EVENT.is_set():
            now = time.monotonic()
            # Catch up bounded ticks if the host OS/VM oversleeps timer intervals so effective rate stays ~120 Hz
            if now - next_tick > dt * 8.0:
                next_tick = now
            steps = 0
            while next_tick <= now and steps < 6:
                t = next_tick - t0
                # Multi-harmonic signal (15 Hz fundamental + 45 Hz 3rd harmonic) for FFT verification
                ch1 = 100.0 + 40.0 * math.sin(2.0 * math.pi * 15.0 * t) + 14.0 * math.sin(2.0 * math.pi * 45.0 * t)
                ch2 = 24.2 + 0.6 * math.sin(2.0 * math.pi * 2.0 * t)
                ch3 = 820.0 + 210.0 * math.cos(2.0 * math.pi * 15.0 * t)
                ch4 = 42.0 + 3.0 * math.sin(2.0 * math.pi * 0.25 * t)
                pkt = struct.pack("<ffff", ch1, ch2, ch3, ch4) + tail
                stream_write(master_fd, slave_fd, pkt)
                try:
                    udp_sock.sendto(pkt, ("127.0.0.1", udp_port))
                except OSError:
                    pass
                next_tick += dt
                steps += 1
            remaining = next_tick - time.monotonic()
            if remaining > 0.0005:
                time.sleep(min(remaining, dt))
    finally:
        udp_sock.close()
        close_pty(master_fd, slave_fd, link_path)


def run_vofa_firewater() -> None:
    master_fd, slave_fd, link_path = create_raw_pty("vofa-firewater")
    t0 = time.monotonic()
    try:
        while not STOP_EVENT.is_set():
            t = time.monotonic() - t0
            rpm = 1850.0 + 120.0 * math.sin(2.0 * math.pi * 1.2 * t)
            iq = 750.0 + 200.0 * math.sin(2.0 * math.pi * 2.4 * t)
            vbus = 24.1 + 0.3 * math.cos(t)
            line = f"foc:{rpm:.2f},{iq:.2f},{vbus:.2f}\n".encode()
            stream_write(master_fd, slave_fd, line)
            time.sleep(1.0 / 60.0)
    finally:
        close_pty(master_fd, slave_fd, link_path)


# MARK: - Teleplot + 6-DoF drone IMU streamer (PTY + TCP :9001 with coalesced/split TCP frames)

def run_teleplot_and_tcp(tcp_port: int = 9001) -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", tcp_port))
    srv.listen(4)
    srv.settimeout(0.01)
    master_fd, slave_fd, link_path = create_raw_pty("teleplot")
    clients: Dict[socket.socket, bytearray] = {}
    deferred_tails: Dict[socket.socket, bytes] = {}
    max_client_buf = 65536
    ticker = Ticker(50.0)
    t0 = time.monotonic()
    tick = 0

    def flush_client(sock: socket.socket) -> bool:
        pending = clients[sock]
        while pending:
            try:
                sent = sock.send(pending)
                if sent <= 0:
                    return False
                del pending[:sent]
            except BlockingIOError:
                break
            except OSError:
                return False
        return len(pending) <= max_client_buf

    try:
        while not STOP_EVENT.is_set():
            try:
                c, _ = srv.accept()
                c.setblocking(False)
                clients[c] = bytearray()
            except (socket.timeout, OSError):
                pass

            # Flush any split-frame remainders and pending non-blocking TCP bytes
            dead = []
            for c in list(clients.keys()):
                tail = deferred_tails.pop(c, None)
                if tail:
                    clients[c].extend(tail)
                if not flush_client(c):
                    dead.append(c)
            for c in dead:
                clients.pop(c, None)
                deferred_tails.pop(c, None)
                c.close()

            steps = ticker.due_steps()
            if steps == 0:
                time.sleep(min(0.01, ticker.wait_time()))
                continue

            for _ in range(steps):
                t = time.monotonic() - t0
                ts_ms = int(time.time() * 1000)
                roll = 18.0 * math.sin(2.0 * math.pi * 0.4 * t)
                pitch = 12.0 * math.cos(2.0 * math.pi * 0.3 * t)
                yaw = (t * 25.0) % 360.0 - 180.0
                vbat = 24.3 + 0.4 * math.sin(0.5 * t)
                alt = 10.0 + 2.5 * math.sin(0.2 * t)

                batch = (
                    f">roll:{roll:.2f}\n"
                    f">pitch:{pitch:.2f}\n"
                    f">yaw:{yaw:.2f}\n"
                    f">vbat:{ts_ms}:{vbat:.2f}|g\n"
                    f">alt:{alt:.2f}§m\n"
                ).encode()
                stream_write(master_fd, slave_fd, batch)

                # Stress-test TCP stream framing by splitting mid-line across consecutive loop ticks without blocking sleeps
                dead = []
                for c in list(clients.keys()):
                    buf = clients[c]
                    if tick % 5 == 0 and len(batch) > 12:
                        buf.extend(batch[:12])
                        if not flush_client(c):
                            dead.append(c)
                            continue
                        deferred_tails[c] = deferred_tails.get(c, b"") + batch[12:]
                    else:
                        buf.extend(batch)
                        if not flush_client(c):
                            dead.append(c)
                for c in dead:
                    clients.pop(c, None)
                    deferred_tails.pop(c, None)
                    c.close()

                tick += 1
    finally:
        for c in list(clients.keys()):
            c.close()
        srv.close()
        close_pty(master_fd, slave_fd, link_path)


# MARK: - CAN & CAN-FD SLCAN adapter (DBC actuator ECU)

def slcan_classic(can_id: int, payload: bytes) -> bytes:
    return f"t{can_id:03X}{len(payload)}{payload.hex().upper()}\r".encode()


def run_can_fd_ecu() -> None:
    """SLCAN (Lawicel) adapter on a CAN bus with an actuator ECU. Frames are CR-terminated.
    0x141 ActuatorFeedback (rpm u16, iq_ma i16, vbus_deci_v u16, temp_deci_c i16) @ 40 Hz,
    0x142 AttitudeIMU (roll/pitch/yaw deci-deg i16) @ 20 Hz — both per Examples/can-dbc-actuator.board.json DBC,
    plus a 16-byte CAN-FD BRS frame 0x201 (4 x float32 LE). Frames sent by the host are echoed back."""
    master_fd, slave_fd, link_path = create_raw_pty("can-fd")
    plant = FOCPlant(40.0)
    ticker = Ticker(40.0)
    rx_buf = bytearray()
    bus_open = True
    try:
        while not STOP_EVENT.is_set():
            r, _, _ = select.select([master_fd], [], [], min(0.05, ticker.wait_time()))
            if r:
                try:
                    data = os.read(master_fd, 2048)
                except OSError:
                    data = b""
                rx_buf.extend(data)
                while b"\r" in rx_buf or b"\n" in rx_buf:
                    idx = min(i for i in (rx_buf.find(b"\r"), rx_buf.find(b"\n")) if i >= 0)
                    line = bytes(rx_buf[:idx]).decode("ascii", errors="ignore").strip()
                    del rx_buf[:idx + 1]
                    if not line:
                        continue
                    head = line[0]
                    if head in "tTdDbBrR":
                        # TX loopback: the bus echoes the frame so MuxBench sees its own transmission
                        stream_write(master_fd, slave_fd, (line + "\r").encode())
                    elif head in "OL":
                        bus_open = True
                        stream_write(master_fd, slave_fd, b"\r")
                    elif head == "C":
                        bus_open = False
                        stream_write(master_fd, slave_fd, b"\r")
                    elif head == "V":
                        stream_write(master_fd, slave_fd, b"V1013\r")
                    elif head == "N":
                        stream_write(master_fd, slave_fd, b"NMXB1\r")
                    elif head == "F":
                        stream_write(master_fd, slave_fd, b"F00\r")
                    elif head in "SsZMmXWQ":
                        stream_write(master_fd, slave_fd, b"\r")
                    else:
                        stream_write(master_fd, slave_fd, b"\x07")

            for _ in range(ticker.due_steps()):
                plant.step()
                if not bus_open:
                    continue
                s = plant.snapshot()
                p141 = struct.pack("<HhHh", s["rpm"], s["iq_ma"], s["vbus_deci_v"], s["temp_deci_c"])
                out = slcan_classic(0x141, p141)
                if plant.tick % 2 == 0:
                    p142 = struct.pack("<hhhH", s["roll_deci_deg"], s["pitch_deci_deg"], s["yaw_deci_deg"], 0)
                    out += slcan_classic(0x142, p142)
                fd_payload = struct.pack("<4f", float(s["rpm"]), float(s["iq_ma"]), s["vbus_deci_v"] * 0.1, s["temp_deci_c"] * 0.1)
                out += f"b201A{fd_payload.hex().upper()}\r".encode()
                stream_write(master_fd, slave_fd, out)
    finally:
        close_pty(master_fd, slave_fd, link_path)


# MARK: - XMODEM-CRC / XMODEM-1K / YMODEM bootloader receiver

def run_ymodem_receiver() -> None:
    master_fd, slave_fd, link_path = create_raw_pty("ymodem-rx")
    SOH, STX, EOT, ACK, NAK, CAN, CRC_REQ = 0x01, 0x02, 0x04, 0x06, 0x15, 0x18, 0x43
    rx = bytearray()
    collected = bytearray()
    file_name = "xmodem-upload.bin"
    expected_size: Optional[int] = None
    expected_seq = 1
    has_data_block = False
    in_ymodem = False
    in_session = False
    nak_injected = False
    can_count = 0
    last_c_time = 0.0

    def reset_session() -> None:
        nonlocal file_name, expected_size, expected_seq, has_data_block, in_ymodem, in_session, nak_injected, can_count
        collected.clear()
        file_name = "xmodem-upload.bin"
        expected_size = None
        expected_seq = 1
        has_data_block = False
        in_ymodem = False
        in_session = False
        nak_injected = False
        can_count = 0

    try:
        while not STOP_EVENT.is_set():
            now = time.monotonic()
            if not in_session and now - last_c_time >= 1.0:
                stream_write(master_fd, slave_fd, bytes([CRC_REQ]))
                last_c_time = now

            r, _, _ = select.select([master_fd], [], [], 0.05)
            if not r:
                continue
            try:
                chunk = os.read(master_fd, 4096)
                if chunk:
                    rx.extend(chunk)
            except OSError:
                continue

            while len(rx) > 0:
                head = rx[0]
                if head == CAN:
                    rx.pop(0)
                    can_count += 1
                    if can_count >= 2:
                        rx.clear()
                        reset_session()
                        break
                    continue
                can_count = 0

                if head == EOT:
                    rx.pop(0)
                    safe_write_fd(master_fd, bytes([ACK]))
                    if in_ymodem:
                        # YMODEM: wait for final empty block 0 even when header omitted file size
                        safe_write_fd(master_fd, bytes([CRC_REQ]))
                    else:
                        final_bytes = bytes(collected)
                        out_path = SIM_DIR / f"received-{file_name}"
                        out_path.write_bytes(final_bytes)
                        digest = hashlib.sha256(final_bytes).hexdigest()[:16]
                        safe_write_fd(master_fd, f"\r\n[BOOTLOADER] XMODEM OK: {len(final_bytes)} B sha256={digest}\r\n".encode())
                        reset_session()
                    continue

                if head in (SOH, STX):
                    block_len = 128 if head == SOH else 1024
                    frame_len = 3 + block_len + 2
                    if len(rx) < frame_len:
                        break
                    frame = bytes(rx[:frame_len])
                    del rx[:frame_len]
                    seq, inv_seq = frame[1], frame[2]
                    payload = frame[3:3 + block_len]
                    recv_crc = (frame[-2] << 8) | frame[-1]
                    calc_crc = crc16_xmodem(payload)

                    if ((seq + inv_seq) & 0xFF) != 0xFF or recv_crc != calc_crc:
                        safe_write_fd(master_fd, bytes([NAK]))
                        continue

                    if seq == 0 and (in_ymodem or not has_data_block):
                        # YMODEM header block 0 or end-of-batch empty block 0
                        if payload[0] == 0:
                            safe_write_fd(master_fd, bytes([ACK]))
                            final_bytes = bytes(collected[:expected_size] if expected_size is not None else collected)
                            out_path = SIM_DIR / f"received-{file_name}"
                            out_path.write_bytes(final_bytes)
                            digest = hashlib.sha256(final_bytes).hexdigest()[:16]
                            safe_write_fd(master_fd, f"\r\n[BOOTLOADER] YMODEM OK: {file_name} ({len(final_bytes)} B) sha256={digest}\r\n".encode())
                            reset_session()
                        else:
                            parts = payload.split(b"\x00")
                            file_name = Path(parts[0].decode("utf-8", errors="replace")).name or "upload.bin"
                            try:
                                expected_size = int(parts[1].decode("ascii").split()[0])
                            except Exception:
                                expected_size = None
                            collected.clear()
                            expected_seq = 1
                            has_data_block = False
                            in_ymodem = True
                            in_session = True
                            nak_injected = False
                            safe_write_fd(master_fd, bytes([ACK, CRC_REQ]))
                        continue

                    # Deliberately inject 1 NAK on the very first data block to exercise retry recovery
                    if seq == 1 and not nak_injected and expected_seq == 1:
                        nak_injected = True
                        in_session = True
                        safe_write_fd(master_fd, bytes([NAK]))
                        continue

                    # Deduplicate retransmitted previous block
                    if has_data_block and seq == ((expected_seq - 1) & 0xFF):
                        safe_write_fd(master_fd, bytes([ACK]))
                        continue

                    if seq != expected_seq:
                        safe_write_fd(master_fd, bytes([NAK]))
                        continue

                    in_session = True
                    has_data_block = True
                    expected_seq = (expected_seq + 1) & 0xFF
                    collected.extend(payload)
                    safe_write_fd(master_fd, bytes([ACK]))
                else:
                    rx.pop(0)
    finally:
        close_pty(master_fd, slave_fd, link_path)


# MARK: - Interactive Zephyr-style RTOS console + SEGGER RTT TCP (:19021)

ESC = "\x1b"
SHELL_PROMPT = f"{ESC}[1;32muart:~${ESC}[0m "
SHELL_COMMANDS = ["help", "status", "motor rpm ", "motor stop", "gpio", "top", "clear", "reboot", "panic"]


def zephyr_ts(seconds: float) -> str:
    ms_total = int(seconds * 1000.0)
    us = int((seconds * 1_000_000.0) % 1000)
    h, rem = divmod(ms_total // 1000, 3600)
    m, s = divmod(rem, 60)
    return f"{ESC}[90m[{h:02d}:{m:02d}:{s:02d}.{ms_total % 1000:03d},{us:03d}]{ESC}[0m"


def run_rtos_and_rtt(rtt_port: int = 19021) -> None:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", rtt_port))
    srv.listen(4)
    srv.settimeout(0.0)
    master_fd, slave_fd, link_path = create_raw_pty("rtos-shell")
    rtt_clients: List[socket.socket] = []

    plant = FOCPlant(120.0)
    ticker = Ticker(120.0)
    boot_time = time.monotonic()
    line_buf = ""
    last_was_cr = False
    top_streaming = False
    reboot_at: Optional[float] = None
    last_log = time.monotonic()
    log_seq = 0

    def emit(msg: str) -> None:
        raw = msg.encode()
        stream_write(master_fd, slave_fd, raw)
        dead = []
        for c in rtt_clients:
            try:
                c.sendall(raw)
            except OSError:
                dead.append(c)
        for c in dead:
            rtt_clients.remove(c)
            c.close()

    def boot_banner() -> None:
        nonlocal boot_time
        boot_time = time.monotonic()
        emit(
            f"\r\n{ESC}[1;33m*** Booting Zephyr OS build v3.7.0-muxbench (ESP32-S3-DevKitC) ***{ESC}[0m\r\n"
            f"{zephyr_ts(0.012)} {ESC}[32m<inf>{ESC}[0m hal_uart: Console UART0 ready (115200 8N1)\r\n"
            f"{zephyr_ts(0.0284)} {ESC}[32m<inf>{ESC}[0m foc_drv:  3-phase inverter calibrated, Vbus=24.2V\r\n"
            f"{zephyr_ts(0.0411)} {ESC}[36m<inf>{ESC}[0m shell:    Type {ESC}[1mhelp{ESC}[0m for commands, "
            f"{ESC}[1mTab{ESC}[0m to autocomplete, {ESC}[1mCtrl+C{ESC}[0m to interrupt.\r\n"
            f"\r\n{SHELL_PROMPT}"
        )

    def status_line() -> str:
        return (
            f"rpm={plant.rpm():.0f} iq_ma={plant.iq():.0f} vbus={plant.vbus_deci_v() * 0.1:.1f} "
            f"temp={plant.temp_deci_c() * 0.1:.1f} mode={'CLOSED_LOOP' if plant.closed_loop else 'COAST'} "
            f"fault=0x{plant.fault_bits:02X}\r\n"
        )

    def execute(raw: str) -> None:
        nonlocal top_streaming, reboot_at
        if not raw:
            emit(SHELL_PROMPT)
            return
        parts = raw.split()
        head = parts[0].lower()
        if head in ("help", "?"):
            emit(
                f"{ESC}[1;36mAvailable RTOS Shell Commands:{ESC}[0m\r\n"
                f"  {ESC}[1mhelp{ESC}[0m                 Show this command reference\r\n"
                f"  {ESC}[1mstatus{ESC}[0m               Print live FOC drive, bus voltage & thermal telemetry\r\n"
                f"  {ESC}[1mmotor rpm <value>{ESC}[0m    Set closed-loop target RPM (0..3200)\r\n"
                f"  {ESC}[1mmotor stop{ESC}[0m           Coast inverter & disable closed-loop\r\n"
                f"  {ESC}[1mgpio{ESC}[0m                 Inspect GPIO pin mux & logic levels\r\n"
                f"  {ESC}[1mtop{ESC}[0m                  Stream live ANSI telemetry monitor (Ctrl+C to stop)\r\n"
                f"  {ESC}[1mclear{ESC}[0m                Clear terminal viewport\r\n"
                f"  {ESC}[1mreboot{ESC}[0m               Trigger warm MCU reboot banner\r\n"
                f"  {ESC}[1mpanic{ESC}[0m                Simulate a firmware crash report\r\n"
                f"  {ESC}[1mSP <rpm> <token>{ESC}[0m     Acknowledged setpoint (replies ACK/NAK <token> <code>)\r\n"
                + SHELL_PROMPT
            )
        elif head == "status":
            emit(status_line() + SHELL_PROMPT)
        elif head == "motor":
            if len(parts) >= 2 and parts[1].lower() == "stop":
                plant.closed_loop = False
                emit(f"{ESC}[33m[FOC]{ESC}[0m Inverter coasted (closed-loop disabled)\r\n")
            elif len(parts) >= 3 and parts[1].lower() == "rpm" and parts[2].isdigit() and int(parts[2]) <= 0xFFFF:
                rpm = int(parts[2])
                if rpm > FOCPlant.MAX_SAFE_RPM:
                    emit(f"{ESC}[1;31m[ERR]{ESC}[0m Refused {rpm} RPM (exceeds safe limit {FOCPlant.MAX_SAFE_RPM} RPM)\r\n")
                else:
                    plant.target_rpm = float(rpm)
                    plant.closed_loop = rpm > 0
                    plant.fault_bits = 0
                    emit(f"{ESC}[32m[OK]{ESC}[0m Target speed set to {rpm} RPM (Kp={plant.kp_centi / 100.0:.2f})\r\n")
            else:
                emit("Usage: motor rpm <0..3200> | motor stop\r\n")
            emit(SHELL_PROMPT)
        elif head == "gpio":
            emit(
                "PIN    FUNC         DIR   LEVEL\r\n"
                f"GPIO4  PWM_UH       OUT   {ESC}[32mHIGH (20 kHz){ESC}[0m\r\n"
                f"GPIO5  PWM_VH       OUT   {ESC}[32mHIGH (20 kHz){ESC}[0m\r\n"
                f"GPIO12 FAULT_N      IN    {ESC}[32mHIGH (OK){ESC}[0m\r\n"
                f"GPIO18 CAN_TX       ALT   {ESC}[36mACTIVE{ESC}[0m\r\n"
                f"GPIO43 UART0_TX     ALT   {ESC}[36mACTIVE{ESC}[0m\r\n"
                + SHELL_PROMPT
            )
        elif head == "top":
            top_streaming = True
            emit(f"{ESC}[36mStarting live RTOS telemetry stream... Press Ctrl+C to exit.{ESC}[0m\r\n")
        elif head == "clear" and len(parts) == 1:
            emit(f"{ESC}[2J{ESC}[H" + SHELL_PROMPT)
        elif head == "reboot":
            emit(f"{ESC}[33mRebooting ESP32-S3...{ESC}[0m\r\n")
            reboot_at = time.monotonic() + 0.25
        elif head == "panic":
            # Prints a crash report only; drive state is untouched so `status` keeps reporting the live mode.
            emit(
                f"{ESC}[1;31m[ERROR] Guru Meditation Error: Core 1 panic'ed (LoadProhibited). "
                f"Exception was unhandled.{ESC}[0m\r\n"
                "PC      : 0x400d1a2f  PS      : 0x00060630  A0      : 0x800d3b44\r\n"
                "Backtrace: 0x400d1a2f:0x3ffb2d40 0x400d3b41:0x3ffb2d60 0x40089f2e:0x3ffb2d80\r\n"
                + SHELL_PROMPT
            )
        elif head in ("set_rpm", "sp") and len(parts) >= 3:
            ack = plant.handle_text("SP " + " ".join(parts[1:]))
            if ack is not None:
                tok, code, reason = ack
                verb = "ACK" if code == 0 else "NAK"
                note = f"RPM set to {int(plant.target_rpm)}" if code == 0 else "above 3200 RPM safe limit"
                emit(f"{verb} {tok} {code} {note}\r\n")
            emit(SHELL_PROMPT)
        elif head == "clear" and len(parts) >= 2:
            ack = plant.handle_text("CLEAR " + parts[-1])
            if ack is not None:
                emit(f"ACK {ack[0]} 0 faults cleared\r\n")
            emit(SHELL_PROMPT)
        else:
            emit(f"{ESC}[31m{head}: command not found{ESC}[0m (type 'help')\r\n" + SHELL_PROMPT)

    def handle_input(data: bytes) -> None:
        nonlocal line_buf, last_was_cr, top_streaming
        for b in data:
            if b == 0x0A and last_was_cr:
                last_was_cr = False
                continue  # CRLF counts as one Enter
            last_was_cr = b == 0x0D
            if b == 0x03:  # Ctrl+C
                top_streaming = False
                line_buf = ""
                emit("^C\r\n" + SHELL_PROMPT)
            elif b == 0x0C:  # Ctrl+L
                top_streaming = False
                emit(f"{ESC}[2J{ESC}[H" + SHELL_PROMPT + line_buf)
            elif b == 0x09:  # Tab completion
                match = next((c for c in SHELL_COMMANDS if c.startswith(line_buf) and c != line_buf), None)
                if match is not None:
                    suffix = match[len(line_buf):]
                    line_buf += suffix
                    emit(suffix)
            elif b in (0x7F, 0x08):  # Backspace / DEL
                if line_buf:
                    line_buf = line_buf[:-1]
                    emit("\x08 \x08")
            elif b in (0x0D, 0x0A):
                if top_streaming:
                    top_streaming = False
                    line_buf = ""
                    emit("\r\n" + SHELL_PROMPT)
                    continue
                cmd = line_buf.strip()
                line_buf = ""
                emit("\r\n")
                execute(cmd)
            elif 0x20 <= b <= 0x7E:
                if top_streaming:
                    top_streaming = False
                    emit("\r\n")
                line_buf += chr(b)
                emit(chr(b))

    def periodic_log() -> None:
        nonlocal log_seq
        log_seq += 1
        ts = zephyr_ts(time.monotonic() - boot_time)
        if log_seq % 7 == 0:
            msg = f"{ts} {ESC}[31m<err>{ESC}[0m imu_spi: sensor timeout on bus1 (retry={log_seq})"
        elif log_seq % 4 == 0:
            msg = f"{ts} {ESC}[33m<wrn>{ESC}[0m foc_drv: bus voltage dip vbus=21.4 temp=69.2"
        else:
            msg = (f"{ts} {ESC}[32m<inf>{ESC}[0m foc_drv: heartbeat rpm={plant.rpm():.0f} "
                   f"iq_ma={plant.iq():.0f} vbus={plant.vbus_deci_v() * 0.1:.1f}")
        # Redraw like Zephyr's shell: clear the prompt line, print the log, restore prompt + partial input
        emit(f"\r{ESC}[2K{msg}\r\n{SHELL_PROMPT}{line_buf}")

    boot_banner()
    try:
        while not STOP_EVENT.is_set():
            try:
                c, _ = srv.accept()
                c.setblocking(True)
                c.settimeout(0.2)
                c.sendall(b"[INFO] SEGGER RTT Channel 0 attached (MuxBench Sim Lab)\r\n")
                rtt_clients.append(c)
            except (BlockingIOError, socket.timeout):
                pass
            except OSError:
                pass

            r, _, _ = select.select([master_fd], [], [], min(0.05, ticker.wait_time()))
            if r:
                try:
                    data = os.read(master_fd, 1024)
                except OSError:
                    data = b""
                if data:
                    handle_input(data)

            for _ in range(ticker.due_steps()):
                plant.step()
                if top_streaming and plant.tick % 30 == 0:
                    emit(
                        f"{ESC}[2K\r{ESC}[36m[TOP]{ESC}[0m rpm={ESC}[1;32m{plant.rpm():.0f}{ESC}[0m  "
                        f"iq={ESC}[33m{plant.iq():.0f} mA{ESC}[0m  vbus={ESC}[36m{plant.vbus_deci_v() * 0.1:.1f} V{ESC}[0m  "
                        f"temp={ESC}[35m{plant.temp_deci_c() * 0.1:.1f} C{ESC}[0m  cpu=18.4%  (Ctrl+C to stop)"
                    )

            now = time.monotonic()
            if reboot_at is not None and now >= reboot_at:
                reboot_at = None
                plant = FOCPlant(120.0)
                line_buf = ""
                top_streaming = False
                boot_banner()
                last_log = now
            if now - last_log >= 2.0 and not top_streaming and reboot_at is None:
                last_log = now
                periodic_log()
    finally:
        for c in rtt_clients:
            c.close()
        srv.close()
        close_pty(master_fd, slave_fd, link_path)


# MARK: - Service orchestration

def guarded(name: str, target: Callable, *args) -> None:
    try:
        target(*args)
    except Exception as exc:  # report and keep the other profiles running
        SERVICE_ERRORS[name] = f"{type(exc).__name__}: {exc}"
        print(f"[{name}] failed to start: {exc}", file=sys.stderr, flush=True)


def start_services(selected: set) -> List[threading.Thread]:
    ensure_sim_dir()
    modbus_state = ModbusSlaveState()
    targets: Dict[str, Tuple[Callable, tuple]] = {
        "foc-motor": (run_foc_motor, ()),
        "imu-batched": (run_imu_batched, ()),
        "uav-vibration": (run_uav_vibration, ()),
        "can-fd": (run_can_fd_ecu, ()),
        "modbus-rtu": (run_modbus_rtu, (modbus_state,)),
        "modbus-tcp": (run_modbus_tcp, (modbus_state, 5020)),
        "rtos-shell": (run_rtos_and_rtt, (19021,)),
        "vofa-justfloat": (run_vofa_justfloat, (9000,)),
        "vofa-firewater": (run_vofa_firewater, ()),
        "teleplot": (run_teleplot_and_tcp, (9001,)),
        "ymodem-rx": (run_ymodem_receiver, ()),
    }
    threads = []
    for name in PROFILE_NAMES:
        if name in selected:
            fn, args = targets[name]
            t = threading.Thread(target=guarded, args=(name, fn) + args, name=name, daemon=True)
            t.start()
            threads.append(t)
    return threads


def stop_services(threads: List[threading.Thread]) -> None:
    STOP_EVENT.set()
    deadline = time.monotonic() + 2.0
    for t in threads:
        t.join(timeout=max(0.0, deadline - time.monotonic()))
    with CREATED_LINKS_LOCK:
        leftovers = list(CREATED_LINKS)
        CREATED_LINKS.clear()
    for link in leftovers:
        try:
            if link.is_symlink():
                link.unlink()
        except OSError:
            pass
    try:
        SIM_DIR.rmdir()  # only succeeds when empty (received YMODEM files are kept)
    except OSError:
        pass


# MARK: - Self-test (connects to the PTYs/ports like MuxBench would and validates the wire format)

class PTYClient:
    def __init__(self, path: str, flush: bool = True) -> None:
        self.fd = os.open(path, os.O_RDWR | os.O_NOCTTY | os.O_NONBLOCK)
        if flush:
            termios.tcflush(self.fd, termios.TCIFLUSH)

    def read_for(self, seconds: float) -> bytes:
        out = bytearray()
        deadline = time.monotonic() + seconds
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            r, _, _ = select.select([self.fd], [], [], remaining)
            if r:
                try:
                    out.extend(os.read(self.fd, 65536))
                except BlockingIOError:
                    pass
        return bytes(out)

    def read_until(self, needle: bytes, seconds: float) -> bytes:
        out = bytearray()
        deadline = time.monotonic() + seconds
        while needle not in out:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            r, _, _ = select.select([self.fd], [], [], remaining)
            if r:
                try:
                    out.extend(os.read(self.fd, 65536))
                except BlockingIOError:
                    pass
        return bytes(out)

    def write(self, data: bytes) -> None:
        os.write(self.fd, data)

    def close(self) -> None:
        os.close(self.fd)


class CheckFailed(Exception):
    pass


def expect(cond: bool, msg: str) -> None:
    if not cond:
        raise CheckFailed(msg)


def parse_aa55_frames(data: bytes) -> Tuple[List[bytes], int]:
    """Header+length+CRC-16/MODBUS framing as configured in foc-motor-ack.board.json."""
    frames, bad, i = [], 0, 0
    while i + 3 <= len(data):
        if data[i] != 0xAA or data[i + 1] != 0x55:
            i += 1
            continue
        total = 3 + data[i + 2] + 2
        if i + total > len(data):
            break
        frame = data[i:i + total]
        if crc16_modbus(frame[:-2]) == (frame[-2] | (frame[-1] << 8)):
            frames.append(frame)
            i += total
        else:
            bad += 1
            i += 1
    return frames, bad


def check_foc_motor() -> str:
    c = PTYClient("/tmp/muxbench-sim/foc-motor")
    try:
        frames, bad = parse_aa55_frames(c.read_for(1.0))
        telem = [f for f in frames if f[2] == 0x0F]
        expect(len(telem) >= 80, f"expected ~120 telemetry frames/s, got {len(telem)}")
        expect(bad == 0, f"{bad} CRC failures")
        rpm0 = struct.unpack_from("<H", telem[-1], 3)[0]
        expect(1500 < rpm0 < 2200, f"idle rpm {rpm0} not near 1850")

        def command(wire: bytes, token: int) -> Tuple[int, int]:
            c.write(wire)
            deadline = time.monotonic() + 1.0
            buf = b""
            while time.monotonic() < deadline:
                buf += c.read_for(0.05)
                for f in parse_aa55_frames(buf)[0]:
                    if f[2] == 0x05 and f[3] == 0xA5 and (f[4] | (f[5] << 8)) == token:
                        return f[6], f[7]
            raise CheckFailed(f"no 0xA5 ACK for token {token}")

        def hexcmd(cmd: int, args: bytes, token: int) -> bytes:
            body = bytes([cmd]) + args + struct.pack("<H", token)
            return bytes([0xAA, 0x55, len(body)]) + body

        expect(command(hexcmd(0x03, struct.pack("<H", 2400), 101), 101) == (0, 0), "SP 2400 not acknowledged")
        expect(command(hexcmd(0x03, struct.pack("<H", 3500), 102), 102) == (2, 2), "SP 3500 not refused with reason 2")
        expect(command(b"SP 3500 103\n", 103) == (2, 2), "text SP 3500 not refused")
        expect(command(hexcmd(0x04, bytes([250]), 104), 104) == (4, 4), "Kp 2.50 not refused with reason 4")
        expect(command(b"KP 1.10 105\n", 105) == (0, 0), "text KP 1.10 not acknowledged")
        frames, _ = parse_aa55_frames(c.read_for(0.6))
        rpms = [struct.unpack_from("<H", f, 3)[0] for f in frames if f[2] == 0x0F]
        avg = sum(rpms) / max(1, len(rpms))
        expect(abs(avg - 2400) < 250, f"rpm did not track 2400 (avg {avg:.0f})")
        expect(command(hexcmd(0xFF, bytes([1]), 106), 106) == (0, 0), "fault injection not acknowledged")
        expect(command(hexcmd(0x03, struct.pack("<H", 1000), 107), 107) == (1, 1), "setpoint during fault not refused (reason 1)")
        frames, _ = parse_aa55_frames(c.read_for(0.2))
        last = [f for f in frames if f[2] == 0x0F][-1]
        expect(struct.unpack_from("<H", last, 3)[0] == 0 and (last[17] >> 4) == 0x02, "fault frame should report rpm=0 fault=2")
        expect(command(hexcmd(0x00, b"", 108), 108) == (0, 0), "clear faults not acknowledged")
        return f"{len(telem)} frames/s CRC ok; ACK 2400, refused 3500 (2), Kp 2.50 (4), fault/clear ok, avg rpm {avg:.0f}"
    finally:
        c.close()


def check_imu_batched() -> str:
    c = PTYClient("/tmp/muxbench-sim/imu-batched")
    try:
        lines = [ln for ln in c.read_for(1.25).split(b"\n")[1:-1] if ln]
        expect(len(lines) >= 9, f"expected ~10 frames/s, got {len(lines)}")
        for ln in lines:
            obj = json.loads(ln)
            expect(obj["dt_ms"] == 8.333, "dt_ms != 8.333")
            expect(len(obj["samples"]) == 12, "expected 12 samples")
            expect(set(obj["samples"][0]) == {"rpm", "iq_ma", "roll_deci_deg", "pitch_deci_deg"}, "unexpected sample keys")
        c.write(b"SP 3500 7\n")
        reply = c.read_until(b"ACK 7", 1.0)
        expect(b"ACK 7 2 " in reply, "no text ACK refusal for SP 3500")
        return f"{len(lines)} JSON frames x 12 samples; ACK 7 2 refusal ok"
    finally:
        c.close()


def check_uav_vibration() -> str:
    c = PTYClient("/tmp/muxbench-sim/uav-vibration")
    try:
        lines = [ln for ln in c.read_for(2.2).split(b"\n")[1:-1] if ln]
        expect(len(lines) >= 200, f"expected ~120 lines/s, got {len(lines)}")
        values = []
        for ln in lines:
            s = ln.decode()
            expect(s.startswith("/*") and s.endswith("*/"), f"bad delimiters: {s[:30]}")
            cols = s[2:-2].split(",")
            expect(len(cols) == 10, f"expected 7 data + 3 ACK columns, got {len(cols)}")
            values.append(float(cols[0]))
            [float(x) for x in cols[1:7]]
        # 1 Hz-resolution DFT over 120 samples; the airframe resonance should dominate 20..60 Hz
        win = values[-120:]
        mean = sum(win) / len(win)
        mags = {}
        for k in range(20, 60):
            re = sum((v - mean) * math.cos(2 * math.pi * k * n / 120) for n, v in enumerate(win))
            im = sum((v - mean) * math.sin(2 * math.pi * k * n / 120) for n, v in enumerate(win))
            mags[k] = math.hypot(re, im)
        peak = max(mags, key=mags.get)
        expect(peak in (28, 29), f"resonance peak at {peak} Hz, expected ~28.5 Hz")
        return f"{len(lines)} CSV lines (10 cols), resonance peak {peak} Hz"
    finally:
        c.close()


def check_can_fd() -> str:
    c = PTYClient("/tmp/muxbench-sim/can-fd")
    try:
        lines = c.read_for(1.0).split(b"\r")[1:-1]
        ids: Dict[str, int] = {}
        for ln in lines:
            s = ln.decode()
            if s.startswith("t141"):
                expect(s[4] == "8" and len(s) == 5 + 16, f"bad 0x141 frame {s}")
                rpm, iq, vbus, temp = struct.unpack("<HhHh", bytes.fromhex(s[5:]))
                expect(0 <= rpm <= 6000 and -5000 <= iq <= 5000 and 0 <= vbus * 0.1 <= 60 and -40 <= temp * 0.1 <= 125,
                       f"0x141 out of DBC range {rpm},{iq},{vbus},{temp}")
            elif s.startswith("t142"):
                roll, pitch, yaw, _ = struct.unpack("<hhhH", bytes.fromhex(s[5:]))
                expect(abs(roll) <= 1800 and abs(pitch) <= 900 and abs(yaw) <= 1800, "0x142 out of DBC range")
            elif s.startswith("b201"):
                expect(s[4] == "A" and len(s) == 5 + 32, f"bad CAN-FD frame {s}")
            ids[s[:4]] = ids.get(s[:4], 0) + 1
        expect(ids.get("t141", 0) >= 30 and ids.get("t142", 0) >= 15 and ids.get("b201", 0) >= 30, f"frame counts {ids}")
        tx = slcan_classic(0x141, struct.pack("<HhHh", 2777, -333, 251, 410))
        c.write(tx)
        expect(tx in c.read_until(tx, 1.0), "TX frame not echoed")
        return f"frames/s {ids}; TX echo ok"
    finally:
        c.close()


def modbus_rtu_request(c: PTYClient, pdu: bytes) -> bytes:
    crc = crc16_modbus(pdu)
    c.write(pdu + bytes([crc & 0xFF, crc >> 8]))
    buf = b""
    deadline = time.monotonic() + 1.0
    while time.monotonic() < deadline:
        buf += c.read_for(0.03)
        if len(buf) >= 5:
            need = 5 + buf[2] if buf[1] in (0x03, 0x04) else 8 if buf[1] in (0x06, 0x10) else 5
            if len(buf) >= need:
                frame = buf[:need]
                expect(crc16_modbus(frame[:-2]) == (frame[-2] | (frame[-1] << 8)), "bad RTU reply CRC")
                return frame
    raise CheckFailed("no Modbus RTU reply")


def check_modbus_rtu() -> str:
    c = PTYClient("/tmp/muxbench-sim/modbus-rtu")
    try:
        regs = []
        for _ in range(3):  # 3rd reply is deliberately fragmented
            frame = modbus_rtu_request(c, bytes([1, 3, 0, 0, 0, 8]))
            expect(frame[1] == 3 and frame[2] == 16, "expected 8 holding registers")
            regs = list(struct.unpack(">8H", frame[3:19]))
        expect(regs[0] == 1850 and abs(regs[1] - 1850) < 200 and regs[3] in range(200, 280) and regs[7] == 85,
               f"unexpected motor map {regs}")
        modbus_rtu_request(c, bytes([1, 6, 0, 0]) + struct.pack(">H", 4000))
        frame = modbus_rtu_request(c, bytes([1, 3, 0, 0, 0, 1]))
        expect(struct.unpack(">H", frame[3:5])[0] == 3200, "target speed not clamped to 3200")
        modbus_rtu_request(c, bytes([1, 6, 0, 0]) + struct.pack(">H", 1850))
        return f"8 regs {regs}; FC06 clamp 4000->3200 ok"
    finally:
        c.close()


def check_modbus_tcp() -> str:
    with socket.create_connection(("127.0.0.1", 5020), timeout=1.0) as s:
        s.sendall(struct.pack(">HHHBBHH", 1, 0, 6, 1, 3, 0, 12))
        data = s.recv(256)
        expect(len(data) == 9 + 24 and data[7] == 3, "bad Modbus TCP reply")
        regs = struct.unpack(">12H", data[9:])
        f_abcd = struct.unpack(">f", struct.pack(">HH", regs[8], regs[9]))[0]
        expect(20.0 < f_abcd < 28.0, "float32 ABCD out of range")
        return f"12 regs, float32 {f_abcd:.2f}"


def check_rtos_shell() -> str:
    c = PTYClient("/tmp/muxbench-sim/rtos-shell", flush=False)
    try:
        banner = c.read_until(b"uart:~$", 1.5)
        expect(b"Zephyr" in banner, "boot banner missing")
        c.write(b"status\r\n")
        expect(b"CLOSED_LOOP" in c.read_until(b"CLOSED_LOOP", 1.0), "status reply missing CLOSED_LOOP")
        c.write(b"he\t")
        expect(b"lp" in c.read_until(b"lp", 1.0), "tab completion failed")
        c.write(b"\r")
        expect(b"motor rpm" in c.read_until(b"reboot", 1.0), "help output missing")
        c.write(b"motor rpm 3500\r")
        expect(b"Refused 3500" in c.read_until(b"Refused", 1.0), "3500 RPM not refused")
        c.write(b"panic\r\n")
        expect(b"Guru Meditation" in c.read_until(b"Guru Meditation", 1.0), "panic output missing")
        with socket.create_connection(("127.0.0.1", 19021), timeout=1.0) as s:
            expect(b"SEGGER RTT" in s.recv(256), "RTT banner missing")
        return "banner, status, Tab, help, refusal, panic, RTT ok"
    finally:
        c.close()


def check_vofa_justfloat() -> str:
    c = PTYClient("/tmp/muxbench-sim/vofa-justfloat")
    try:
        n = c.read_for(1.0).count(b"\x00\x00\x80\x7f")
        expect(n >= 80, f"expected ~120 frames/s, got {n}")
        return f"{n} frames/s"
    finally:
        c.close()


def check_vofa_firewater() -> str:
    c = PTYClient("/tmp/muxbench-sim/vofa-firewater")
    try:
        lines = [ln for ln in c.read_for(1.0).split(b"\n")[1:-1] if ln.startswith(b"foc:")]
        expect(len(lines) >= 30 and all(len(ln[4:].split(b",")) == 3 for ln in lines), "bad FireWater stream")
        return f"{len(lines)} lines/s"
    finally:
        c.close()


def check_teleplot() -> str:
    c = PTYClient("/tmp/muxbench-sim/teleplot")
    try:
        text = c.read_for(0.6)
        expect(all(k in text for k in (b">roll:", b">pitch:", b">yaw:", b">vbat:", b">alt:")), "missing Teleplot channels")
        with socket.create_connection(("127.0.0.1", 9001), timeout=1.0) as s:
            expect(b">roll:" in s.recv(4096) + s.recv(4096), "TCP stream missing")
        return "5 channels on PTY + TCP"
    finally:
        c.close()


def check_ymodem_rx() -> str:
    c = PTYClient("/tmp/muxbench-sim/ymodem-rx")
    try:
        expect(b"C" in c.read_for(1.2), "receiver did not request CRC mode ('C')")
        return "receiver polling 'C'"
    finally:
        c.close()


SELF_TESTS: Dict[str, Callable[[], str]] = {
    "foc-motor": check_foc_motor,
    "imu-batched": check_imu_batched,
    "uav-vibration": check_uav_vibration,
    "can-fd": check_can_fd,
    "modbus-rtu": check_modbus_rtu,
    "modbus-tcp": check_modbus_tcp,
    "rtos-shell": check_rtos_shell,
    "vofa-justfloat": check_vofa_justfloat,
    "vofa-firewater": check_vofa_firewater,
    "teleplot": check_teleplot,
    "ymodem-rx": check_ymodem_rx,
}


def run_self_test(selected: set) -> int:
    threads = start_services(selected)
    time.sleep(0.4)
    failures = 0
    try:
        for name in PROFILE_NAMES:
            if name not in selected:
                continue
            if name in SERVICE_ERRORS:
                print(f"  FAIL  {name:15s} {SERVICE_ERRORS[name]}")
                failures += 1
                continue
            try:
                detail = SELF_TESTS[name]()
                print(f"  PASS  {name:15s} {detail}", flush=True)
            except (CheckFailed, OSError, ValueError, KeyError, IndexError) as exc:
                print(f"  FAIL  {name:15s} {type(exc).__name__}: {exc}", flush=True)
                failures += 1
    finally:
        stop_services(threads)
    print(f"Self-test: {len(selected) - failures}/{len(selected)} profiles passed.")
    return 1 if failures else 0


def main() -> None:
    parser = argparse.ArgumentParser(
        description="MuxBench Simulator Lab: real kernel PTYs and local TCP servers that stand in for dev boards.",
    )
    parser.add_argument("modes", nargs="*", metavar="PROFILE",
                        help="profiles to run: all (default), " + ", ".join(PROFILE_NAMES))
    parser.add_argument("--list", action="store_true", help="print the profile / PTY / example workspace table and exit")
    parser.add_argument("--self-test", action="store_true",
                        help="start the selected profiles, validate their wire output like a host would, then exit")
    parser.add_argument("--drop-commands", action="store_true",
                        help="foc-motor / imu-batched / uav-vibration ignore every host command and send no ACK, "
                             "like a broken TX line (exercises MuxBench's UNANSWERED timeout)")
    parser.add_argument("--usb-wire", action="store_true",
                        help="deliver PTY output in USB-sized bursts (1-62 bytes, split anywhere, with small gaps), "
                             "like a real USB-serial adapter")
    parser.add_argument("--noise-ppm", type=int, default=0, metavar="N",
                        help="flip one random bit in about N of every million PTY bytes (line noise); default 0")
    parser.add_argument("--seed", type=int, default=0, help="random seed for --usb-wire / --noise-ppm (default 0)")
    args = parser.parse_args()
    if args.drop_commands:
        DROP_COMMANDS.set()
    if args.noise_ppm < 0:
        parser.error("--noise-ppm must be >= 0")
    WIRE.usb_packets = args.usb_wire
    WIRE.noise_ppm = args.noise_ppm
    WIRE.rng.seed(args.seed)

    unknown = [m for m in args.modes if m != "all" and m not in PROFILE_NAMES]
    if unknown:
        parser.error(f"unknown profile(s): {', '.join(unknown)} (choose from all, {', '.join(PROFILE_NAMES)})")
    selected = set(args.modes or ["all"])
    if "all" in selected:
        selected = set(PROFILE_NAMES)

    if args.list:
        print_profile_table(selected)
        return

    def handle_sig(_sig, _frame):
        STOP_EVENT.set()

    signal.signal(signal.SIGINT, handle_sig)
    signal.signal(signal.SIGTERM, handle_sig)

    if args.self_test:
        sys.exit(run_self_test(selected))

    threads = start_services(selected)
    time.sleep(0.25)
    print("MuxBench Simulator Lab running (Ctrl+C to stop)")
    if DROP_COMMANDS.is_set():
        print("--drop-commands: host commands are ignored and never acknowledged.")
    if WIRE.usb_packets:
        print("--usb-wire: PTY output arrives in 1-62 byte USB-sized bursts.")
    if WIRE.noise_ppm:
        print(f"--noise-ppm: about {WIRE.noise_ppm} of every million PTY bytes get a flipped bit.")
    print_profile_table(selected)
    sys.stdout.flush()
    try:
        while not STOP_EVENT.is_set():
            time.sleep(0.2)
    finally:
        stop_services(threads)
        print("\nSimulator Lab stopped; PTY links removed.")


if __name__ == "__main__":
    main()
