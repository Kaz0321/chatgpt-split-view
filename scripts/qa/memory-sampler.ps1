param([Parameter(Mandatory=$true)][int]$RootPid,[Parameter(Mandatory=$true)][string]$Output,[Parameter(Mandatory=$true)][string]$StopFile,[string]$MarkerFile,[int]$IntervalMs=2000)
$ErrorActionPreference='Stop'
# Read-only process counters. Never changes/terminates target processes.
$writer=[System.IO.StreamWriter]::new($Output,$false,[System.Text.UTF8Encoding]::new($false));$writer.AutoFlush=$true
$known=@{};$started=[DateTime]::UtcNow
try {
 while(-not (Test-Path -LiteralPath $StopFile)) {
  $all=@(Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,CreationDate,Name,CommandLine)
  $root=$all | Where-Object {$_.ProcessId -eq $RootPid} | Select-Object -First 1
  if(-not $root){break}
  if($known.ContainsKey($RootPid) -and $known[$RootPid] -ne $root.CreationDate.ToUniversalTime().Ticks){break}
  $selected=@{};$selected[$RootPid]=$root
  foreach($p in $all){$n=[int]$p.ProcessId;if($n -ne $PID -and $known.ContainsKey($n) -and $known[$n] -eq $p.CreationDate.ToUniversalTime().Ticks){$selected[$n]=$p}}
  do{$changed=$false;foreach($p in $all){$n=[int]$p.ProcessId;if($n -ne $PID -and -not $selected.ContainsKey($n) -and $selected.ContainsKey([int]$p.ParentProcessId)){$selected[$n]=$p;$changed=$true}}}while($changed)
  $rows=@();foreach($n in @($selected.Keys)) {
   $p=$selected[$n];$known[$n]=$p.CreationDate.ToUniversalTime().Ticks
   try{$proc=Get-Process -Id $n -ErrorAction Stop;if([Math]::Abs($proc.StartTime.ToUniversalTime().Ticks - $known[$n]) -gt 10000){continue}
    $kind=if($p.Name -eq 'chrome.exe'){if($p.CommandLine -match '--type=([^\s"]+)'){$Matches[1]}else{'browser'}}else{'test-runner'}
    $rows+=@{pid=$n;name=$p.Name;kind=$kind;workingSetBytes=$proc.WorkingSet64;privateBytes=$proc.PrivateMemorySize64;peakWorkingSetBytes=$proc.PeakWorkingSet64}
   }catch{continue}
  }
  $marker=$null;if($MarkerFile -and (Test-Path -LiteralPath $MarkerFile)){try{$marker=Get-Content -LiteralPath $MarkerFile -Raw | ConvertFrom-Json}catch{}}
  $writer.WriteLine((@{at=[DateTime]::UtcNow.ToString('o');elapsedMs=[int]([DateTime]::UtcNow-$started).TotalMilliseconds;rootPid=$RootPid;marker=$marker;processes=$rows} | ConvertTo-Json -Compress -Depth 7))
  if(([DateTime]::UtcNow-$started).TotalMinutes -gt 30){break};Start-Sleep -Milliseconds $IntervalMs
 }
}catch{$writer.WriteLine((@{at=[DateTime]::UtcNow.ToString('o');error=$_.Exception.Message} | ConvertTo-Json -Compress))}finally{$writer.Dispose()}
