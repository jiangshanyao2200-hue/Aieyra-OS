# In-memory input planning tests. No real desktop handles, cursor or keyboard.
# Replace EVERY native import before compiling, fail closed if the source changes.
$ErrorActionPreference='Stop'
$source = [IO.File]::ReadAllText((Join-Path $PSScriptRoot '../../Client/Desktop/src/computer-input.cs'))
$declarations = [regex]'(?m)^\s*\[DllImport\("user32\.dll"\)\][^\n]+;\s*$'
if ($declarations.Matches($source).Count -ne 13) {throw 'Review native contract before running the simulated input check'}
$subject = $declarations.Replace($source, '')
if ($subject -match 'DllImport|LibraryImport|\bextern\b|\bunsafe\b|\.dll\b') {throw 'Unexpected external code in simulation'}
$at = $subject.IndexOf('    static IntPtr owner;')
if ($at -lt 1) {throw 'Review input fixture insertion point'}
$fixture = @'
    static IntPtr view = new IntPtr(92001);
    static IntPtr top = view;
    static RECT area = new RECT {Left=-580,Top=-250,Right=580,Bottom=400};
    static POINT pointer;
    static bool minimized, hidden, blocked, misplaced;
    static int modifier;
    static int cut = -1;
    static bool cutMouse, interruptDrag;
    static string stopFile;
    static readonly List<Input> events = new List<Input>();
    static readonly List<int> batches = new List<int>();
    static readonly List<string> results = new List<string>();
    static bool GetWindowRect(IntPtr h,out RECT r) {r=area;return true;}
    static bool IsIconic(IntPtr h) {return minimized;}
    static bool IsWindowVisible(IntPtr h) {return !hidden;}
    static IntPtr GetForegroundWindow(){return top;}
    static bool SetForegroundWindow(IntPtr h){return false;}
    static bool ShowWindowAsync(IntPtr h,int command){return false;}
    static uint GetWindowThreadProcessId(IntPtr h,out int pid){pid=Process.GetCurrentProcess().Id;return 1;}
    static short GetAsyncKeyState(int q){return (short)(modifier==q?-1:0);}
    static IntPtr GetAncestor(IntPtr h,uint flags){return h;}
    static IntPtr WindowFromPoint(POINT p){return blocked?IntPtr.Zero:view;}
    static bool GetCursorPos(out POINT p){p=pointer;if(misplaced)p.X++;return true;}
    static int GetSystemMetrics(int code){
        switch(code){case 76:return -2048;case 77:return -1024;case 78:return 4096;case 79:return 2048;}
        throw new Exception("unexpected metrics");
    }
    static uint SendInput(uint count,Input[] steps,int size){
        if (size!=(IntPtr.Size==8?40:28)) throw new Exception("bad INPUT size");
        int n=(int)count;
        if(cut>=0 && (!cutMouse || steps[0].payload.mouse.flags==2)) {
            n=Math.Min(cut,n);
            cut=-1;
        }
        batches.Add(n);
        for(int i=0;i<n;i++) {
            Input e=steps[i];
            events.Add(e);
            if(e.type!=0) continue;
            if(e.payload.mouse.flags==0xC001){
                pointer.X=-2048+(e.payload.mouse.x*4096/65536);
                pointer.Y=-1024+(e.payload.mouse.y*2048/65536);
            } else if(e.payload.mouse.flags==2 && interruptDrag){
                File.WriteAllText(stopFile,"cancel");
            }
        }
        return (uint)n;
    }
    static void Check(string label,bool ok){
        if (!ok) throw new Exception(label+" events="+events.Count);
        results.Add(label);
        events.Clear();
        batches.Clear();
    }
    static void Reject(string label,Action fn){
        try{fn();}catch(InvalidOperationException){Check(label,events.Count==0);return;}
        catch(ArgumentException){Check(label,events.Count==0);return;}
        catch(OperationCanceledException){Check(label,events.Count==0);return;}
        throw new Exception("expected rejection: "+label);
    }
    static Keyboard KeyAt(int i){return events[i].payload.keyboard;}
    static uint Flags(int i){return events[i].payload.mouse.flags;}
    public static string[] RunFixture(string cancelPath){
        stopFile=cancelPath;
        Process p=Process.GetCurrentProcess();
        string started=p.StartTime.ToUniversalTime().Ticks.ToString();
        Reject("different-pid",delegate{Bind(view,p.Id+1,started);});
        Reject("different-start",delegate{Bind(view,p.Id,"1");});
        Bind(view,p.Id,started);
        Geometry(view,-580,-250,1160,650);
        Reject("other-handle",delegate{Ready(new IntPtr(1));});
        minimized=true;
        Reject("minimized",delegate{Press(view,"Enter");});
        minimized=false;
        hidden=true;
        Reject("hidden",delegate{Ready(view);});
        hidden=false;
        top=IntPtr.Zero;
        Reject("foreign-foreground",delegate{Press(view,"Ctrl+S");});
        Check("refused-focus",!Focus(view));
        top=view;
        modifier=16;
        Reject("held-shift",delegate{Click(view,0,1,false,1);});
        modifier=1;
        Reject("held-button",delegate{Scroll(view,0,1,0,120);});
        modifier=0;
        area.Top++;
        Reject("moved",delegate{Click(view,0,1,true,1);});
        area.Top--;
        blocked=true;
        Reject("occluded",delegate{Click(view,0,1,true,1);});
        blocked=false;
        Reject("outside",delegate{Click(view,580,0,false,1);});
        Reject("duplicate-modifier",delegate{Press(view,"Ctrl+CTRL+A");});
        Reject("invalid-fn",delegate{Press(view,"F13");});
        Reject("unpaired",delegate{Type(view,"A"+(char)0xdfff,stopFile);});
        Reject("too-long",delegate{Type(view,new string('a',6001),stopFile);});
        Reject("zero-scroll",delegate{Scroll(view,0,0,0,0);});
        Reject("large-scroll",delegate{Scroll(view,0,0,2401,0);});
        Reject("empty-cancel-path",delegate{Type(view,"X","");});
        misplaced=true;
        bool refused=false;
        try{Click(view,3,4,false,1);}catch(InvalidOperationException){refused=true;}
        Check("moved-pointer",refused && events.Count==1 && Flags(0)==0xc001);
        misplaced=false;
        Click(view,-578,-230,false,2);
        Check("negative-origin-double",events.Count==5 && pointer.X==-578 && pointer.Y==-230 && Flags(1)==2 && Flags(2)==4 && Flags(3)==2 && Flags(4)==4);
        Click(view,579,399,true,1);
        Check("right-bottom",events.Count==3 && Flags(1)==8 && Flags(2)==16);
        Scroll(view,-360,233,-120,240);
        Check("two-axes",events.Count==3 && Flags(1)==0x800 && (int)events[1].payload.mouse.data==-240 && Flags(2)==0x1000 && (int)events[2].payload.mouse.data==-120);
        Press(view,"Ctrl+Shift+Home");
        Check("chord",events.Count==6 && KeyAt(0).key==17 && KeyAt(1).key==16 && KeyAt(2).key==36 && KeyAt(2).flags==1 && KeyAt(3).flags==3 && KeyAt(4).key==16 && KeyAt(5).key==17 && KeyAt(5).flags==2);
        string literal=new string('A',31)+Char.ConvertFromUtf32(0x1f30e)+"\u753b\u5e03";
        Type(view,literal,stopFile);
        Check("surrogate-at-boundary",events.Count==70 && batches.Count==2 && batches[0]==66 && KeyAt(62).scan==literal[31] && KeyAt(64).scan==literal[32] && KeyAt(68).scan==0x5e03 && KeyAt(69).flags==6);
        cut=2;refused=false;
        try{Press(view,"Ctrl+Shift+S");}catch(InvalidOperationException){refused=true;}
        Check("short-chord-unwind",refused && events.Count==4 && KeyAt(2).key==16 && KeyAt(3).key==17 && KeyAt(3).flags==2);
        cut=1;cutMouse=true;refused=false;
        try{Click(view,0,0,false,1);}catch(InvalidOperationException){refused=true;}
        Check("short-click-unwind",refused && events.Count==3 && Flags(2)==4);
        Drag(view,-100,100,200,-120,stopFile);
        Check("drag-release",events.Count==15 && pointer.X==200 && pointer.Y==-120 && Flags(14)==4);
        interruptDrag=true;refused=false;
        try{Drag(view,-100,100,200,-120,stopFile);}catch(OperationCanceledException){refused=true;}
        Check("cancel-drag-release",refused && events.Count==3 && Flags(2)==4);
        Reject("cancel-before-type",delegate{Type(view,"X",stopFile);});
        return results.ToArray();
    }
'@
if ($fixture -match 'DllImport|LibraryImport|\bextern\b|\bunsafe\b|\.dll\b') {throw 'Unexpected external code in fixture'}
$code = $subject.Insert($at,$fixture).Replace('class AgentInput ', 'class AieyraSimulatedInput ')
$lab = Join-Path ([IO.Path]::GetTempPath()) ('aieyra-sim-input-'+[Guid]::NewGuid().ToString('N'))
try {
    Add-Type -TypeDefinition $code -Language CSharp
    $checks = [AieyraSimulatedInput]::RunFixture($lab)
    [ordered]@{input='in-memory'; native_dispatch=$false; total=$checks.Count; passed=$checks} | ConvertTo-Json -Depth 3 -Compress
} finally {
    if (Test-Path -LiteralPath $lab -PathType Leaf) {Remove-Item -LiteralPath $lab}
}
