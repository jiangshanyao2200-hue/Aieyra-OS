# Private Eyra test receiver. Only the parent observer may execute tools.
# One request at a time. No logs, application profile, or network client.
param(
 [Parameter(Mandatory)][string]$Directory,
 [string]$Turn,[string]$Text,[string]$ToolJson,[switch]$Next
)
$ErrorActionPreference='Stop'
$folder=[System.IO.Path]::GetFullPath($Directory)
$ticket=Join-Path $folder 'ready.json'
if($Turn){
 if($Turn -cnotmatch '^turn_[0-9]+_[a-z0-9]+$' -or $Text.Length -gt 500){throw '答复格式不符'}
 if((Get-Content -Raw -LiteralPath $ticket | ConvertFrom-Json).turn -cne $Turn){throw '已过期'}
 $body=[ordered]@{turn=$Turn;text=$Text}
 if($ToolJson){$body.tool=$ToolJson|ConvertFrom-Json}
 $dest=Join-Path $folder "reply-$Turn.json"
 $tmp=$dest+'.tmp'
 $json=$body|ConvertTo-Json -Depth 10 -Compress
 $bytes=[System.Text.Encoding]::UTF8.GetBytes($json)
 if($bytes.Length -gt 16384){throw '交接正文过长'}
 $stream=[System.IO.File]::Open($tmp,[System.IO.FileMode]::CreateNew,[System.IO.FileAccess]::Write)
 try{$stream.Write($bytes,0,$bytes.Length)}finally{$stream.Dispose()}
 [System.IO.File]::Move($tmp,$dest)
 if(!$ToolJson){
   $waiting=[System.Diagnostics.Stopwatch]::StartNew()
   $acknowledged=$false
   while($waiting.Elapsed.TotalSeconds -lt 15){
     try{
       $report=Get-Content -LiteralPath (Join-Path $folder 'observation.json') -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
       # Each tool or answer consumes exactly one published model request.
       $decision=@($report.events | Where-Object { $_.type -in 'tool','answer' })[[int]$Turn.Split('_')[1]-1]
       if($decision.type -eq 'answer' -and $decision.sameSession -and $decision.visible){
         $acknowledged=$true
         # The isolated observer has no way to attest the user's desktop.
         [ordered]@{
           type='answer'
           sameSession=$true
           visible=$true
           visibleMs=$decision.visibleMs
           visibilityScope='isolated-dom'
           dailyConfirmed=$false
         }|ConvertTo-Json -Compress
         break
       }
     }catch{}
     Start-Sleep -Milliseconds 100
   }
   if(!$acknowledged){throw '本次回复未能确认，先核对外侧记录'}
 }
 if(!$Next){return}
}
$timer=[System.Diagnostics.Stopwatch]::StartNew()
while($timer.Elapsed.TotalSeconds -lt 85){
 if(Test-Path -LiteralPath $ticket){
   try{$id=(Get-Content -LiteralPath $ticket -Raw -ErrorAction Stop |ConvertFrom-Json).turn}catch{$id=$null}
   if($id -and $id -cne $Turn -and $id -cmatch '^turn_[0-9]+_[a-z0-9]+$'){
     $step=Get-Content -LiteralPath (Join-Path $folder 'step.json') -Raw
     if(($step|ConvertFrom-Json).turn -cne $id){throw '交接编号不符'}
     [System.IO.File]::WriteAllText((Join-Path $folder "seen-$id"),'')
     $step
     return
   }
 }
 Start-Sleep -Milliseconds 115
}
throw '未收到下一轮'
