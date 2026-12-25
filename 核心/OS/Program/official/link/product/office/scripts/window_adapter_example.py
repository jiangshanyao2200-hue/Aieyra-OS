"""Copy to the current station's adapter directory and implement deliver_to_window."""
import json
import sys


# AI-NODE: link.adapter | Link 窗口适配 | 核心/OS/Program/official/link/product/office/scripts/window_adapter_example.py | link.channel
def deliver_to_window(target, packet):
    """Return True only after this existing window accepts the original packet.

    Match actor_id, native_session_id and binding_version to the local host's
    current window. An unsupported, busy or different window returns False.
    The receiving agent reads the packet and submits its own receipt separately.
    """
    return False


def main():
    packet=json.load(sys.stdin)
    if packet.get("protocol")!="aieyra-office-adapter/1" or packet.get("operation")!="deliver":
        raise ValueError("unsupported_window_packet")
    accepted=deliver_to_window(packet["target"],packet) is True
    response={"protocol":packet["protocol"],"accepted":accepted}
    if not accepted:
        response["delivery_mode"]="station_inbox"
    print(json.dumps(response))


if __name__=="__main__":
    main()
