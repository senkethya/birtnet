"""Run the CLI with a checked Python socket guard, including during imports."""
import runpy
import socket
import sys
from pathlib import Path

attempts = []


def block_network(event, args):
    if event in {"socket.connect", "socket.getaddrinfo", "socket.sendto", "socket.sendmsg"}:
        attempts.append(event)
        raise PermissionError(f"Offline verification blocked {event}")


if __name__ == "__main__":
    sys.addaudithook(block_network)
    try:
        socket.getaddrinfo("localhost", 80)
    except PermissionError:
        if attempts != ["socket.getaddrinfo"]:
            raise
        attempts.clear()
    else:
        sys.exit("Offline guard self-test failed.")
    runpy.run_path(str(Path(__file__).with_name("identify.py")), run_name="__main__")
    if attempts:
        sys.exit(f"Network operations attempted: {attempts}")
    print("Offline guard passed. No audited network attempts.", file=sys.stderr)
