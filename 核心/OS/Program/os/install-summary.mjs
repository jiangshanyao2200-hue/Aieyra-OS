// AI-CHAIN: os.matrix -> core.rpc | Present measured host facts separately from install and project state. | workspace | workspace.computer
const size=value=>Number.isSafeInteger(value)&&value>0;
const bytes=v=>v>=1073741824?(v/1073741824).toFixed(1)+' GiB':Number((v/1048576).toFixed(1))+' MiB';
const steps={importing:'导入中断',registered:'实例已导入',imported:'待装配引擎',engine:'待自检',ready:'已就绪'};
// Bundle failures can wrap a private local path and an OS error. Only present known causes.
function bundleNotice(message){
 const cause=typeof message==='string'?message:'';
 if(cause.includes('此离线环境仅支持 x64'))return '仅支持 x64，仍可用 Windows 终端';
 const name=cause.match(/^(Debian 13|Docker) 离线包不可用。/)?.[1];
 if(!name)return '离线包未通过校验，请重新检查';
 return name+(cause.includes('安装包校验失败')?' 校验失败，请修复安装包':' 离线包不可用，请修复安装包');
}
export function installSummary(stage,info){
 const host=info?.installation||{};
 const verified=info?.verified===true&&size(info.size);
 const known=stage===''||Object.hasOwn(steps,stage);
 const resume=!!stage&&stage!=='ready';
 const measured=host.measured===true&&Number.isSafeInteger(host.available)&&host.available>=0;
 const storage=measured?bytes(host.available):'未测得';
 // The full install estimate is not charged a second time to a resumed VM.
 const blocked=host.destination_blocked===true;
 const fresh=stage===''||stage==='importing'&&host.registered!==true;
 const minimum=fresh?host.payload:['importing','registered','imported'].includes(stage)?host.engine_archive:0;
 const short=measured&&size(minimum)&&host.available<minimum;
 const ready=!blocked&&stage==='ready'&&host.registered===true&&host.wsl===true;
 const registered=host.registered===true;
 let label=!known?'待核验':steps[stage]||'未启用';
 if(blocked||stage==='ready'&&!ready)label='登记位置待核实';
 let note=verified?'离线包 '+bytes(info.size)+' 校验正常':bundleNotice(info?.message);
 if(short)note='安装盘仅剩 '+storage+'，请释放空间后重试';
 if(blocked)note='专用目录与登记信息不一致，请核对原位置。已保留安装进度';
 if(host.wsl===false)note='未找到 WSL 2，请先启用 Windows 组件';
 return {label,note,verified,ready,
   available:verified&&known&&!blocked&&stage!=='ready'&&host.wsl===true&&!short,
   directory:host.directory||'待核验',storage,
   packed:verified?bytes(info.size):'待核验',
   disk:size(host.virtual_disk)?bytes(host.virtual_disk):'尚未测得',
   estimate:size(host.payload)?'约 '+bytes(host.payload):'待核验',
   status:blocked?'安装目录待核实':registered?'WSL 2 登记位置相符':host.wsl===true?'启用时检查 WSL 2 与虚拟化':host.wsl===false?'未发现 WSL':'待核验',
   next:!known?'请检查环境':stage==='engine'?'继续自检':resume?'继续安装':'启用 Debian'};
}
