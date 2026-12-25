// Native implementation of the desktop Computer tool. Change with computer-use.ps1.
// Windows input for an already attached, visible, foreground window.
// Bind is per request. The caller keeps the request identity and observation
// out of the model's arguments. Never use the clipboard to enter text.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

public static class AgentInput {
    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)]
    struct POINT { public int X, Y; }
    [StructLayout(LayoutKind.Sequential)]
    struct Mouse { public int x, y; public uint data, flags, time; public UIntPtr extra; }
    [StructLayout(LayoutKind.Sequential)]
    struct Keyboard { public ushort key, scan; public uint flags, time; public UIntPtr extra; }
    [StructLayout(LayoutKind.Explicit)]
    struct Payload {
        [FieldOffset(0)] public Mouse mouse;
        [FieldOffset(0)] public Keyboard keyboard;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Input { public uint type; public Payload payload; }

    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT bounds);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h, int command);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out int pid);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint flags);
    [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(POINT point);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT point);
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] static extern uint SendInput(uint count, Input[] input, int size);

    static IntPtr owner;
    static int processId;
    static long created;
    static bool located;
    static RECT expected;
    static readonly int inputSize = Marshal.SizeOf(typeof(Input));
    static readonly int[] held = {1,2,4,5,6,16,17,18,91,92};

    public static void Bind(IntPtr h, int pid, string ticks) {
        owner = h; processId = pid; created = long.Parse(ticks);
        located = false;
        Verify(h);
    }
    static void Verify(IntPtr h) {
        int pid;
        if (h == IntPtr.Zero || h != owner || GetWindowThreadProcessId(h, out pid) == 0 ||
            pid != processId || !IsWindowVisible(h))
            throw new InvalidOperationException("Window changed or hidden, attach again");
        using (Process p = Process.GetProcessById(pid)) {
            if (p.StartTime.ToUniversalTime().Ticks != created)
                throw new InvalidOperationException("Window process changed, attach again");
        }
        if (located) {
            RECT r;
            if (!GetWindowRect(h, out r) || r.Left != expected.Left || r.Top != expected.Top ||
                r.Right != expected.Right || r.Bottom != expected.Bottom)
                throw new InvalidOperationException("stale_snapshot: window moved or resized");
        }
    }
    public static void Geometry(IntPtr h, int x, int y, int width, int height) {
        if (width <= 0 || height <= 0) throw new InvalidOperationException("Invalid observation");
        expected = new RECT { Left=x, Top=y, Right=checked(x+width), Bottom=checked(y+height) };
        located = true;
        Verify(h);
    }
    static void HandsFree(bool dragging) {
        foreach (int key in held) {
            if (dragging && key == 1) continue;
            if (GetAsyncKeyState(key) < 0)
                throw new InvalidOperationException("Release held modifiers and mouse buttons first");
        }
    }
    static void CheckReady(IntPtr h, bool dragging) {
        Verify(h);
        if (GetForegroundWindow()!=h || IsIconic(h))
            throw new InvalidOperationException("Target is not the foreground window");
        HandsFree(dragging);
    }
    public static void Ready(IntPtr h) { CheckReady(h, false); }

    // This is the only action allowed to request foreground, and Windows
    // may decline. Other actions require foreground before the first event.
    public static bool Focus(IntPtr h) {
        Verify(h);
        HandsFree(false);
        if (IsIconic(h)) {
            ShowWindowAsync(h,9);
            for (int i=0; i<15 && IsIconic(h); ++i) Thread.Sleep(20);
        }
        Verify(h);
        if (IsIconic(h)) return false;
        if (h!=GetForegroundWindow() && !SetForegroundWindow(h)) return false;
        return GetForegroundWindow()==h;
    }

    static void Send(Input[] batch) {
        if (batch.Length==0) return;
        uint sent = SendInput((uint)batch.Length,batch,inputSize);
        if (sent==batch.Length) return;
        // A short write can leave a modifier or button down. Our batches are
        // nested chords or balanced clicks. Release just their accepted prefix,
        // never repeat the original action or release an unrelated key.
        if (sent>0 && sent<batch.Length) {
            var heldByUs=new Stack<Input>();
            for(int i=0; i<sent; i++) {
                Input key=batch[i];
                if (key.type==1) {
                    if ((key.payload.keyboard.flags&2)==0) {
                        key.payload.keyboard.flags|=2;
                        heldByUs.Push(key);
                    } else if (heldByUs.Count>0) heldByUs.Pop();
                } else {
                    uint flags=key.payload.mouse.flags;
                    if (flags==2 || flags==8) heldByUs.Push(MouseAction(flags<<1,0));
                    if ((flags==4 || flags==16) && heldByUs.Count>0) heldByUs.Pop();
                }
            }
            if (heldByUs.Count>0) SendInput((uint)heldByUs.Count,heldByUs.ToArray(),inputSize);
        }
        throw new InvalidOperationException("Windows rejected part or all of the action, observe before retry");
    }
    static Input MouseAction(uint flags, int data) {
        Input value = new Input();
        value.payload.mouse.flags = flags;
        value.payload.mouse.data = unchecked((uint)data);
        return value;
    }
    static void Target(IntPtr h, int x, int y, bool drag) {
        CheckReady(h,drag);
        if (!located || x<expected.Left || x>=expected.Right || y<expected.Top || y>=expected.Bottom ||
            GetAncestor(WindowFromPoint(new POINT {X=x, Y=y}),2)!=h)
            throw new InvalidOperationException("Observed point is obscured or outside the target");
    }
    static void Move(IntPtr h, int x, int y, bool drag) {
        Target(h,x,y,drag);
        int left=GetSystemMetrics(76), top=GetSystemMetrics(77);
        int width=GetSystemMetrics(78), height=GetSystemMetrics(79);
        if (x<left || y<top || x>=left+width || y>=top+height)
            throw new InvalidOperationException("Not on a monitor");
        Input move=MouseAction(0xC001,0);  // absolute, virtual desktop, move
        move.payload.mouse.x=(int)(((x-left)*65536L+32768L)/width);
        move.payload.mouse.y=(int)(((y-top)*65536L+32768L)/height);
        Send(new Input[]{move});
        POINT cursor;
        if (!GetCursorPos(out cursor) || cursor.X!=x || cursor.Y!=y)
            throw new InvalidOperationException("Pointer moved, observe again");
        Target(h,x,y,drag);
    }
    public static void Click(IntPtr h, int x, int y, bool right, int times) {
        if (times<1 || times>2) throw new ArgumentException("Invalid click count");
        Move(h,x,y,false);
        Input down=MouseAction(right?8u:2u,0), up=MouseAction(right?16u:4u,0);
        Send(times==1 ? new Input[]{down,up} : new Input[]{down,up,down,up});
    }
    public static void Scroll(IntPtr h, int x, int y, int dx, int dy) {
        if (Math.Abs(dx)>2400 || Math.Abs(dy)>2400 || (dx==0 && dy==0))
            throw new ArgumentException("Invalid scroll distance");
        Move(h,x,y,false);
        var actions=new List<Input>();
        if (dy!=0) actions.Add(MouseAction(0x800,-dy));
        if (dx!=0) actions.Add(MouseAction(0x1000,dx));
        Send(actions.ToArray());
    }
    static void CheckCancelled(string signal) {
        if (String.IsNullOrEmpty(signal) || File.Exists(signal))
            throw new OperationCanceledException("Operation cancelled, verify any partial effect");
    }
    public static void Drag(IntPtr h, int x, int y, int toX, int toY, string signal) {
        CheckCancelled(signal);
        Target(h,toX,toY,false);
        Move(h,x,y,false);
        CheckCancelled(signal);
        Send(new Input[]{MouseAction(2,0)});
        try {
            for(int i=1; i<=12; ++i) {
                Thread.Sleep(12);
                CheckCancelled(signal);
                Move(h,x+(toX-x)*i/12,y+(toY-y)*i/12,true);
            }
        } finally {
            Send(new Input[]{MouseAction(4,0)});
        }
    }
    static Input Key(ushort key, bool up, bool unicode) {
        Input e=new Input();
        e.type=1;
        if (unicode) {
            e.payload.keyboard.scan=key;
            e.payload.keyboard.flags=4;
        } else {
            e.payload.keyboard.key=key;
            if ((key>=33 && key<=40) || key==45 || key==46)
                e.payload.keyboard.flags=1;
        }
        if (up) e.payload.keyboard.flags|=2;
        return e;
    }
    static readonly Dictionary<string,ushort> keys=new Dictionary<string,ushort>(StringComparer.OrdinalIgnoreCase){
        {"Enter",13},{"Tab",9},{"Escape",27},{"Backspace",8},{"Delete",46},{"Space",32},
        {"ArrowLeft",37},{"ArrowUp",38},{"ArrowRight",39},{"ArrowDown",40},
        {"Home",36},{"End",35},{"PageUp",33},{"PageDown",34}
    };
    static ushort KeyCode(string name) {
        if (name.Length==1) {
            char c=Char.ToUpperInvariant(name[0]);
            if ((c>='A' && c<='Z') || (c>='0' && c<='9')) return c;
        }
        ushort code;
        if (keys.TryGetValue(name,out code)) return code;
        int n;
        if (name.StartsWith("F",StringComparison.OrdinalIgnoreCase) &&
            int.TryParse(name.Substring(1),out n) && n>=1 && n<=12)
            return (ushort)(111+n);
        throw new ArgumentException("Unknown key");
    }
    static Input[] Chord(string text) {
        if (String.IsNullOrWhiteSpace(text) || text.Length>48) throw new ArgumentException("Key required");
        string[] parts=text.Split('+');
        var modifiers=new List<ushort>();
        var batch=new List<Input>();
        for(int i=0; i<parts.Length-1; ++i) {
            ushort m;
            switch(parts[i].Trim().ToUpperInvariant()) {
                case "CTRL": m=17; break;
                case "SHIFT": m=16; break;
                case "ALT": m=18; break;
                default: throw new ArgumentException("Unknown modifier");
            }
            if (modifiers.Contains(m)) throw new ArgumentException("Repeated modifier");
            modifiers.Add(m);
            batch.Add(Key(m,false,false));
        }
        ushort k=KeyCode(parts[parts.Length-1].Trim());
        batch.Add(Key(k,false,false));
        batch.Add(Key(k,true,false));
        modifiers.Reverse();
        foreach(ushort m in modifiers) batch.Add(Key(m,true,false));
        return batch.ToArray();
    }
    public static void Press(IntPtr h, string text) {
        Input[] batch=Chord(text);
        Ready(h);
        Send(batch);
    }
    public static void Type(IntPtr h, string text, string signal) {
        if (String.IsNullOrEmpty(text) || text.Length>6000) throw new ArgumentException("Invalid text length");
        // Reject unpaired surrogates before sending any partial input.
        for (int i=0; i<text.Length; ++i) {
            if (!Char.IsSurrogate(text[i])) continue;
            if (!Char.IsSurrogatePair(text,i)) throw new ArgumentException("Invalid Unicode");
            ++i;
        }
        int offset=0;
        while (offset<text.Length) {
            var batch=new List<Input>();
            int end=Math.Min(text.Length,offset+32);
            if (end<text.Length && Char.IsHighSurrogate(text[end-1])) end++;
            for(;offset<end;offset++) {
                batch.Add(Key(text[offset],false,true));
                batch.Add(Key(text[offset],true,true));
            }
            Ready(h);
            CheckCancelled(signal);
            Send(batch.ToArray());
        }
    }
}
